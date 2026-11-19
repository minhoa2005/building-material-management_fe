import { addDecimal, compareDecimal, isZeroDecimal, subDecimal } from './decimal';
import type { Count, Plan, SelectedCount, Snapshot, Stocktake } from './api';

export const stocktakeStatusLabels: Record<string, string> = {
  PLANNED: 'Kế hoạch',
  COUNTING: 'Đang đếm (đóng băng)',
  RECONCILING: 'Đã đối chiếu',
  PENDING_APPROVAL: 'Chờ duyệt phương án',
  APPROVED: 'Đã duyệt phương án',
  IN_PROGRESS: 'Đang thực hiện phương án',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã hủy',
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
  MISPLACED: 'Để nhầm vị trí/chất lượng',
  FOUND: 'Thừa/tìm thấy',
  RECORD_ERROR: 'Sai sót ghi sổ',
  OTHER: 'Khác',
};

export const OBJECT_ID = /^[a-f\d]{24}$/i;

/** Latest attempt of a stock snapshot. */
export function latestCount(counts: Count[], snapshotId: string): Count | undefined {
  let latest: Count | undefined;
  for (const count of counts) {
    if (count.snapshotId === snapshotId && (!latest || count.attemptNo > latest.attemptNo)) latest = count;
  }
  return latest;
}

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

export type Coverage = { total: number; counted: number; missing: number };

export function coverage(doc: Stocktake): Coverage {
  const empties = emptyLocationIds(doc);
  const counted = doc.snapshots.filter(s => latestCount(doc.counts, s.id)).length + empties.filter(l => latestEmptyCount(doc.counts, l)).length;
  const total = doc.snapshots.length + empties.length;
  return { total, counted, missing: total - counted };
}

export type ReconRow = { snapshot: Snapshot; count?: Count; countedQtyBase?: string; bookQtyBase?: string; diff?: string };

/** Compares each snapshot with the selected (or latest) count. Only meaningful once book quantities are visible. */
export function reconRows(doc: Stocktake): ReconRow[] {
  const selected = new Map((doc.header.selectedCounts ?? []).map(row => [row.snapshotId, row.countId]));
  return doc.snapshots.map(snapshot => {
    const chosen = selected.get(snapshot.id);
    const count = selected.has(snapshot.id)
      ? doc.counts.find(c => c.id === chosen && c.snapshotId === snapshot.id)
      : latestCount(doc.counts, snapshot.id);
    const bookQtyBase = snapshot.bookQtyBase;
    const diff = count && bookQtyBase !== undefined ? subDecimal(count.countedQtyBase, bookQtyBase) : undefined;
    return { snapshot, count, countedQtyBase: count?.countedQtyBase, bookQtyBase, diff: diff && !isZeroDecimal(diff) ? diff : undefined };
  });
}

export const hasDiscrepancy = (rows: ReconRow[]) => rows.some(row => row.diff);

export function selectedCountsOf(doc: Stocktake, rows: ReconRow[]): SelectedCount[] {
  if (doc.header.selectedCounts?.length) return doc.header.selectedCounts.map(({ snapshotId, countId }) => ({ snapshotId, countId }));
  return rows.flatMap(row => (row.count ? [{ snapshotId: row.snapshot.id, countId: row.count.id }] : []));
}

export const byPlanVersionDesc = (a: Plan, b: Plan) => b.header.planVersion - a.header.planVersion;

/** Quantity already recorded per plan item. */
export function executedQuantity(plan: Plan, itemId: string): string {
  return plan.executionRecords.filter(r => r.itemId === itemId).reduce((sum, r) => addDecimal(sum, r.quantityBase), '0');
}

export function remainingQuantity(plan: Plan, itemId: string, qtyBase: string): string {
  const left = subDecimal(qtyBase, executedQuantity(plan, itemId));
  return compareDecimal(left, '0') > 0 ? left : '0';
}

export const isFullyExecuted = (plan: Plan) => plan.items.every(item => isZeroDecimal(remainingQuantity(plan, item._id, item.qtyBase)));
