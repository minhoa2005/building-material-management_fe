import type { TransferDetail, TransferOptions } from './api';
import { addDecimal, compareDecimal, isNonNegativeDecimal, subDecimal } from '@shared/lib/decimal';

// bins: quantity typed per planned source location (sourceBalanceId → base qty), used instead of qtyBase when present (30/11/2026).
export type LineInputs = Record<string, { sourceBalanceId?: string; stagingLocationId?: string; lotId?: string; qtyBase?: string; bins?: Record<string, string> }>;

/** Total typed across the per-location inputs of a line, '' when nothing is typed. */
export const binTotal = (bins: Record<string, string> | undefined) => {
  const typed = Object.values(bins ?? {}).map(value => value.trim()).filter(Boolean);
  return typed.length && typed.every(isNonNegativeDecimal) ? typed.reduce(addDecimal, '0') : typed.length ? 'invalid' : '';
};
export type AllocationPreview = { requestLineId: string; productName: string; lotId: string; lotLabel: string; locationCode: string; qtyBase: string; baseUnit?: string };

// Oldest lot first: manufacture date when known, otherwise the lot code (which embeds the production date).
const lotOrder = (a: { manufacturedOn?: string | null; manufacturerLot: string }, b: { manufacturedOn?: string | null; manufacturerLot: string }) =>
  (a.manufacturedOn ?? '').localeCompare(b.manufacturedOn ?? '') || a.manufacturerLot.localeCompare(b.manufacturerLot);

const minimum = (a: string, b: string) => compareDecimal(a, b) <= 0 ? a : b;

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
      location.isActive === false ||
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

export function stagingLocations(options: TransferOptions | undefined) {
  return (options?.locations ?? []).filter((row) => row.locationType === 'STAGING' && row.isActive && !row.lockedByStocktake);
}

export function allocateSourceLines(options: TransferOptions | undefined, transfer: TransferDetail, inputs: LineInputs, stagingId?: string) {
  const staging = stagingLocations(options).find((row) => !stagingId || row.id === stagingId);
  const preview: AllocationPreview[] = [];
  const mixedLines: string[] = [];
  if (!staging) {
    return {
      error: 'Kho nguồn chưa có ô tập kết đang hoạt động.',
      lines: [] as { requestLineId: string; sourceBalanceId: string; stagingLocationId: string; qtyBase: string }[],
      preview,
      mixedLines,
    };
  }
  const lines: { requestLineId: string; sourceBalanceId: string; stagingLocationId: string; qtyBase: string }[] = [];
  const otherDispatchLines = (transfer.dispatches ?? []).filter(doc => doc.status !== 'CANCELLED').flatMap(doc => doc.lines);
  for (const requestLine of transfer.lines) {
    const bins = Object.entries(inputs[requestLine.id]?.bins ?? {}).map(([id, value]) => [id, value.trim()] as const).filter(([, value]) => value);
    const requested = bins.length ? binTotal(inputs[requestLine.id]?.bins) : inputs[requestLine.id]?.qtyBase?.trim();
    if (!requested) continue;
    let remaining = requested;
    if (!isNonNegativeDecimal(remaining) || compareDecimal(remaining, '0') <= 0) {
      return { error: `Số lượng của ${requestLine.productName} không hợp lệ.`, lines: [], preview, mixedLines };
    }
    const progress = transfer.lineProgress?.find((row) => row.lineId === requestLine.id);
    const plan = requestLine.sourceLocations ?? [];
    const committed = new Map<string, string>();
    for (const line of otherDispatchLines) {
      if (line.requestLineId === requestLine.id && line.sourceBalanceId) {
        committed.set(line.sourceBalanceId, addDecimal(committed.get(line.sourceBalanceId) ?? '0', line.qtyBase));
      }
    }
    const approved = requestLine.approvedQtyBase ?? requestLine.qtyBase;
    const used = plan.length ? [...committed.values()].reduce(addDecimal, '0') : progress?.dispatchedQtyBase ?? '0';
    const remainingApproved = subDecimal(approved, used);
    if (compareDecimal(remaining, remainingApproved) > 0) {
      return {
        error: `${requestLine.productName} chỉ còn ${compareDecimal(remainingApproved, '0') > 0 ? remainingApproved : '0'} đơn vị được phép xuất.`,
        lines: [],
        preview,
        mixedLines,
      };
    }
    const lotIds = new Set<string>();
    if (bins.length) {
      // Quantities typed per location: take each bin exactly as entered, within what it still holds.
      for (const [sourceBalanceId, qtyBase] of bins) {
        const row = sourceBalances(options, requestLine.productId).find(item => item.id === sourceBalanceId);
        const location = plan.find(item => item.sourceBalanceId === sourceBalanceId);
        if (!row || row.lockedByStocktake || row.location.lockedByStocktake) {
          return { error: `Ô ${location?.locationCode ?? ''} của ${requestLine.productName} không còn lấy hàng được.`, lines: [], preview, mixedLines };
        }
        if (compareDecimal(qtyBase, '0') === 0) continue;
        if (compareDecimal(qtyBase, row.availableQtyBase ?? row.quantityBase) > 0) {
          return { error: `Ô ${row.location.code} chỉ còn ${row.availableQtyBase ?? row.quantityBase} ${requestLine.baseUnit ?? ''} khả dụng cho ${requestLine.productName}.`, lines: [], preview, mixedLines };
        }
        lines.push({ requestLineId: requestLine.id, sourceBalanceId, stagingLocationId: staging.id, qtyBase });
        lotIds.add(row.batch.id);
        preview.push({ requestLineId: requestLine.id, productName: requestLine.productName, lotId: row.batch.id, lotLabel: row.batch.manufacturerLot, locationCode: row.location.code, qtyBase, baseUnit: requestLine.baseUnit });
      }
      if (!requestLine.lotId && lotIds.size > 1) mixedLines.push(requestLine.productName);
      continue;
    }
    const chosenLot = requestLine.lotId || inputs[requestLine.id]?.lotId;
    let candidates = sourceBalances(options, requestLine.productId).filter(row =>
      (!chosenLot || row.batch.id === chosenLot) && !row.lockedByStocktake && !row.location.lockedByStocktake,
    ).sort((a, b) => lotOrder(a.batch, b.batch));
    if (!chosenLot && !plan.length) {
      // Prefer a single lot that covers the whole quantity so tone and size stay uniform.
      const byLot = new Map<string, string>();
      for (const row of candidates) byLot.set(row.batch.id, addDecimal(byLot.get(row.batch.id) ?? '0', row.availableQtyBase ?? row.quantityBase));
      const single = candidates.find(row => compareDecimal(byLot.get(row.batch.id) ?? '0', remaining) >= 0);
      if (single) candidates = candidates.filter(row => row.batch.id === single.batch.id);
    }
    const picked = new Map<string, string>();
    const pick = (candidate: (typeof candidates)[number], limit: string) => {
      const previous = picked.get(candidate.id) ?? '0';
      const free = subDecimal(candidate.availableQtyBase ?? candidate.quantityBase, previous);
      const quantity = minimum(remaining, minimum(free, limit));
      if (compareDecimal(quantity, '0') <= 0) return '0';
      picked.set(candidate.id, addDecimal(previous, quantity));
      remaining = subDecimal(remaining, quantity);
      return quantity;
    };

    let extraRemaining = remainingApproved;
    for (const location of plan) {
      const unfilled = subDecimal(location.qtyBase, committed.get(location.sourceBalanceId) ?? '0');
      if (compareDecimal(unfilled, '0') <= 0) continue;
      extraRemaining = subDecimal(extraRemaining, unfilled);
      const candidate = candidates.find(row => row.id === location.sourceBalanceId);
      if (candidate) pick(candidate, unfilled);
    }
    for (const candidate of candidates) {
      if (compareDecimal(remaining, '0') <= 0 || compareDecimal(extraRemaining, '0') <= 0) break;
      extraRemaining = subDecimal(extraRemaining, pick(candidate, extraRemaining));
    }
    if (compareDecimal(remaining, '0') > 0) {
      return { error: `Không đủ tồn khả dụng${plan.length ? ' theo phân bổ và phần còn lại của yêu cầu' : ''} cho ${requestLine.productName}.`, lines: [], preview, mixedLines };
    }
    for (const [sourceBalanceId, qtyBase] of picked) {
      lines.push({ requestLineId: requestLine.id, sourceBalanceId, stagingLocationId: staging.id, qtyBase });
      const row = candidates.find(item => item.id === sourceBalanceId);
      if (row) {
        lotIds.add(row.batch.id);
        preview.push({ requestLineId: requestLine.id, productName: requestLine.productName, lotId: row.batch.id, lotLabel: row.batch.manufacturerLot, locationCode: row.location.code, qtyBase, baseUnit: requestLine.baseUnit });
      }
    }
    if (!requestLine.lotId && lotIds.size > 1) mixedLines.push(requestLine.productName);
  }
  return { error: '', lines, preview, mixedLines };
}
