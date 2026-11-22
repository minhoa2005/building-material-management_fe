import type { TransferDetail, TransferOptions } from './api';

export type LineInputs = Record<string, { sourceBalanceId?: string; stagingLocationId?: string; qtyBase?: string }>;

function locationForBalance(options: TransferOptions | undefined, balanceId: string) {
  const balance = options?.balances.find((row) => row.id === balanceId);
  const point = options?.holdingPoints.find((row) => row.id === balance?.holdingPointId);
  return options?.locations.find((row) => row.id === point?.locationId);
}

export function sourceBalances(options: TransferOptions | undefined, productId: string) {
  return (options?.balances ?? []).flatMap((balance) => {
    const batch = options?.batches.find((row) => row.id === balance.batchId);
    const product = options?.products.find((row) => row.id === batch?.productId);
    const location = locationForBalance(options, balance.id);
    if (
      !batch ||
      !product ||
      !location ||
      location.locationType !== 'STORAGE' ||
      batch.productId !== productId ||
      balance.qualityStatus !== 'GOOD' ||
      balance.ownerType !== 'STORE'
    ) {
      return [];
    }
    return [{ ...balance, batch, product, location }];
  });
}

export function allocateSourceLines(options: TransferOptions | undefined, transfer: TransferDetail, inputs: LineInputs) {
  const staging = options?.locations.find((row) => row.locationType === 'STAGING' && row.isActive && !row.lockedByStocktake);
  if (!staging) {
    return {
      error: 'Kho nguồn chưa có ô tập kết đang hoạt động.',
      lines: [] as { requestLineId: string; sourceBalanceId: string; stagingLocationId: string; qtyBase: string }[],
    };
  }
  const lines: { requestLineId: string; sourceBalanceId: string; stagingLocationId: string; qtyBase: string }[] = [];
  for (const requestLine of transfer.lines) {
    const requested = inputs[requestLine.id]?.qtyBase?.trim();
    if (!requested) continue;
    let remaining = Number(requested);
    if (!Number.isFinite(remaining) || remaining <= 0) {
      return { error: `Số lượng của ${requestLine.productName} không hợp lệ.`, lines: [] };
    }
    const progress = transfer.lineProgress?.find((row) => row.lineId === requestLine.id);
    const approved = Number(requestLine.approvedQtyBase ?? requestLine.qtyBase);
    const alreadyDispatched = Number(progress?.dispatchedQtyBase ?? 0);
    const remainingApproved = approved - alreadyDispatched;
    if (remaining > remainingApproved + 1e-9) {
      return {
        error: `${requestLine.productName} chỉ còn ${Math.max(0, remainingApproved)} đơn vị được phép xuất.`,
        lines: [],
      };
    }
    const candidates = sourceBalances(options, requestLine.productId).filter(
      (row) => !requestLine.lotId || row.batch.id === requestLine.lotId,
    );
    for (const candidate of candidates) {
      if (remaining <= 0) break;
      const available = Number(candidate.availableQtyBase ?? candidate.quantityBase);
      if (!Number.isFinite(available) || available <= 0) continue;
      const quantity = Math.min(remaining, available);
      lines.push({
        requestLineId: requestLine.id,
        sourceBalanceId: candidate.id,
        stagingLocationId: staging.id,
        qtyBase: String(quantity),
      });
      remaining -= quantity;
    }
    if (remaining > 1e-9) {
      return { error: `Không đủ tồn khả dụng cho ${requestLine.productName}.`, lines: [] };
    }
  }
  return { error: '', lines };
}
