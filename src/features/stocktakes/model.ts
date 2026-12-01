import { addDecimal, isNegativeDecimal, isZeroDecimal } from './decimal';
import type { Count, LineStatus, Plan, Stocktake, StocktakeLine } from './api';
import type { Labels } from './labels';

/**
 * Status of a stocktake slip (phiếu kiểm kho). `PLANNED` is the slip waiting for activation, not a plan;
 * the recurring plan is a separate entity (see ./plans). The last three statuses only exist on slips created
 * before 22/11/2026 (resolution-plan workflow, removed).
 */
export const stocktakeStatusLabels: Record<string, string> = {
  PLANNED: 'Chờ kích hoạt',
  COUNTING: 'Đang đếm (đóng băng)',
  RECONCILING: 'Chờ duyệt chênh lệch',
  PENDING_APPROVAL: 'Quy trình cũ, chờ duyệt phương án',
  APPROVED: 'Quy trình cũ, đã duyệt phương án',
  IN_PROGRESS: 'Quy trình cũ, đang thực hiện phương án',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã hủy',
};

/** Slips created under the retired resolution-plan workflow; the Owner can only send them back to counting. */
export const LEGACY_STATUSES = ['PENDING_APPROVAL', 'APPROVED', 'IN_PROGRESS'];
export const isLegacyStatus = (status: string) => LEGACY_STATUSES.includes(status);

export const lineStatusLabels: Record<LineStatus, string> = {
  NOT_COUNTED: 'Chưa đếm',
  MATCHED: 'Khớp',
  DIFFERENCE: 'Chênh lệch',
  RECOUNT_REQUESTED: 'Chờ đếm lại',
  SETTLED: 'Đã duyệt',
};

export const planStatusLabels: Record<string, string> = {
  PENDING_APPROVAL: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Đã từ chối',
  EXECUTED: 'Đã ghi thực hiện',
  CLOSED: 'Đã chốt',
  CANCELLED: 'Đã hủy',
};

export const qualityLabels: Record<string, string> = {
  GOOD: 'Đạt',
  DAMAGED: 'Hư hỏng',
  PENDING: 'Chờ kiểm',
  BLOCKED: 'Bị chặn',
};

export const ownerLabels: Record<string, string> = { STORE: 'Cửa hàng', SUPPLIER: 'Nhà cung cấp', CUSTOMER: 'Khách hàng' };

export const actionLabels: Record<string, string> = { DELTA: 'Điều chỉnh tăng/giảm', RECLASS: 'Đổi chất lượng', RELOCATE: 'Đổi vị trí' };

/** Why a counted quantity differs from the book; every plan line carries one (decision 18/11/2026). */
export const reasonLabels: Record<string, string> = {
  DAMAGED: 'Vỡ/hỏng',
  LOST: 'Mất/thất lạc',
  MISPLACED: 'Để nhầm vị trí',
  FOUND: 'Thừa/tìm thấy',
  RECORD_ERROR: 'Sai sót ghi sổ',
  OTHER: 'Khác',
};

export const REASON_CODES = ['DAMAGED', 'LOST', 'MISPLACED', 'FOUND', 'RECORD_ERROR', 'OTHER'] as const;
export const reasonOptions = REASON_CODES.map(value => ({ value, label: reasonLabels[value] }));

/** "Vỡ/hỏng" or, for OTHER, the typed reason. */
export function reasonText(reason?: { reasonCode?: string | null; reasonNote?: string | null } | null): string {
  if (!reason?.reasonCode) return '';
  const label = reasonLabels[reason.reasonCode] ?? reason.reasonCode;
  return reason.reasonNote ? `${label}: ${reason.reasonNote}` : label;
}

/** A counted, unsettled line whose newest attempt differs from the book and still lacks the counter's reason. */
export const missingReason = (line: StocktakeLine) =>
  !line.settlement && !!line.latestCountId && line.differenceBase !== null && !isZeroDecimal(line.differenceBase) && !line.countReason;

/** Latest zero-confirmation of a scoped location without book snapshots. */
export function latestEmptyCount(counts: Count[], locationId: string): Count | undefined {
  let latest: Count | undefined;
  for (const count of counts) {
    if (count.targetType === 'EMPTY_LOCATION' && count.locationId === locationId && (!latest || count.attemptNo > latest.attemptNo)) latest = count;
  }
  return latest;
}

/** Scoped locations that carry no snapshot (book or discovered) and need an explicit zero count. */
export function emptyLocationIds(doc: Stocktake): string[] {
  const covered = new Set(doc.snapshots.map(s => s.locationId));
  return doc.header.scopeLocationIds.filter(id => !covered.has(id));
}

/** Unit label of a quantity: the product base unit name, falling back to its code. */
export const unitOf = (row: { uomName?: string | null; uomCode?: string | null; baseUnitSnapshot?: string | null }): string | undefined =>
  row.uomName || row.uomCode || row.baseUnitSnapshot || undefined;

export type Coverage = { total: number; counted: number; missing: number };

/** How many lines and empty locations already carry a count attempt. */
export function coverage(doc: Stocktake): Coverage {
  const empties = emptyLocationIds(doc);
  const counted = doc.lines.filter(line => line.attemptCount > 0).length + empties.filter(l => latestEmptyCount(doc.counts, l)).length;
  const total = doc.lines.length + empties.length;
  return { total, counted, missing: total - counted };
}

/** Lines that still await an Owner decision with a non-zero difference. */
export const isDifferent = (line: StocktakeLine) => line.status === 'DIFFERENCE' && line.differenceBase !== null && !isZeroDecimal(line.differenceBase);

/** Lines the Owner can still approve or send back (everything not settled yet). */
export const isUnsettled = (line: StocktakeLine) => line.status !== 'SETTLED';

/** Increases and decreases per unit, so a net total of zero does not hide stock that will be added and removed. */
export function deltaBreakdown(lines: StocktakeLine[]): { unit: string; increase: string; decrease: string; net: string }[] {
  const totals = new Map<string, { increase: string; decrease: string }>();
  for (const line of lines) {
    if (line.differenceBase === null || isZeroDecimal(line.differenceBase)) continue;
    const unit = unitOf(line) ?? '(thiếu ĐVT)';
    const current = totals.get(unit) ?? { increase: '0', decrease: '0' };
    totals.set(unit, isNegativeDecimal(line.differenceBase)
      ? { ...current, decrease: addDecimal(current.decrease, line.differenceBase) }
      : { ...current, increase: addDecimal(current.increase, line.differenceBase) });
  }
  return [...totals.entries()].map(([unit, { increase, decrease }]) => ({ unit, increase, decrease, net: addDecimal(increase, decrease) }));
}

export type LocationGroup<T> = { locationId: string; rows: T[] };

/** Groups rows by location, following the order of the slip scope and appending unknown locations last. */
export function groupByLocation<T extends { locationId: string }>(rows: T[], scopeOrder: string[]): LocationGroup<T>[] {
  const groups = new Map<string, T[]>(scopeOrder.map(id => [id, []]));
  for (const row of rows) groups.set(row.locationId, [...(groups.get(row.locationId) ?? []), row]);
  return [...groups.entries()].filter(([, items]) => items.length).map(([locationId, items]) => ({ locationId, rows: items }));
}

export const byPlanVersionDesc = (a: Plan, b: Plan) => b.header.planVersion - a.header.planVersion;

/** Formats a stocktake slip with translated labels, line discrepancy reasons and empty-location confirmations for Excel export. */
export function buildStocktakeExportDocument(doc: Stocktake, labels: Pick<Labels, 'warehouse' | 'location'>) {
  const lineItems = doc.lines.map(line => ({
    origin: line.origin === 'DISCOVERED' ? 'Phát hiện ngoài sổ' : 'Theo sổ',
    location: labels.location(line.locationId),
    sku: line.sku ?? '',
    productName: line.productName ?? '',
    manufacturerLot: line.manufacturerLot ?? '',
    ownerType: ownerLabels[line.ownerType] ?? line.ownerType,
    uomName: unitOf(line) ?? '',
    bookQtyBase: line.bookQtyBase,
    countedQtyBase: line.countedQtyBase,
    differenceBase: line.differenceBase,
    attemptCount: line.attemptCount,
    discrepancyReason: (line.settlement ? reasonText(line.settlement) : reasonText(line.countReason)) || '—',
  }));
  const emptyItems = emptyLocationIds(doc).map(locationId => {
    const confirmed = latestEmptyCount(doc.counts, locationId);
    return {
      origin: 'Vị trí trống',
      location: labels.location(locationId),
      sku: '',
      productName: 'Không có hàng trong phạm vi',
      manufacturerLot: '',
      ownerType: '',
      uomName: '',
      bookQtyBase: '0',
      countedQtyBase: confirmed ? '0' : null,
      differenceBase: confirmed ? '0' : null,
      attemptCount: confirmed ? confirmed.attemptNo : 0,
      discrepancyReason: confirmed ? 'Đã xác nhận trống' : 'Chưa xác nhận trống',
    };
  });
  return {
    documentNo: doc.documentNo,
    warehouse: labels.warehouse(doc.header.warehouseId),
    createdAt: doc.createdAt,
    plannedAt: doc.header.plannedAt,
    cutoffAt: doc.header.cutoffAt,
    reason: doc.header.reason,
    note: doc.note,
    items: [...lineItems, ...emptyItems],
  };
}
