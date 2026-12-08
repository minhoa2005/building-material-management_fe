import { formatCartons } from '@shared/components';
import type { MeasuredLoad } from '@shared/components/MeasuredLoadFields';
import { quantityUnits } from '@features/return-workflows/quantity';
import type { PutawayPriorityCode, PutawaySuggestions, TransferPutawayTask } from './api';

type TaskLine = TransferPutawayTask['lines'][number];
/**
 * 30/11/2026: receipt lines of the same product, lot and receiving bin are put away as one row.
 * 09/12/2026: `total` is what still waits (remaining); `requested` and `confirmed` come from the server ledger.
 */
export type PutawayGroup = { key: string; productName: string; lotLabel: string | null; fromLocationLabel: string | null; baseUnit: string;
  piecesPerCarton?: string | null; lines: TaskLine[]; total: string; requested: string; confirmed: string };
/** `priorityCode` marks a row filled from a recommendation; it is dropped once the user picks another bin. */
export type Allocation = { measuredLoad?: MeasuredLoad; key: string; locationId?: string; qtyBase: string; priorityCode?: PutawayPriorityCode };
export type Destination = { measuredLoad?: MeasuredLoad; receiptLineId: string; locationId: string; qtyBase: string };

const SCALE = 1_000_000n;
export const fromUnits = (units: bigint) => {
  const fraction = (units % SCALE).toString().padStart(6, '0').replace(/0+$/, '');
  return `${units / SCALE}${fraction ? `.${fraction}` : ''}`;
};
const units = (value?: string | null) => quantityUnits(value ?? '0') ?? 0n;
/** Remaining quantity of a line; older servers without progress fields mean nothing was put away yet. */
export const lineRemaining = (line: TaskLine) => line.remainingQtyBase ?? line.qtyBase;

export function putawayGroups(lines: TaskLine[]): PutawayGroup[] {
  const groups = new Map<string, PutawayGroup>();
  for (const line of lines) {
    const key = line.productId ? `${line.productId}:${line.lotId ?? ''}:${line.receivingLocationId ?? ''}` : line.receiptLineId;
    const group = groups.get(key) ?? { key, productName: line.productName, lotLabel: line.lotLabel, fromLocationLabel: line.fromLocationLabel,
      baseUnit: line.baseUnit, piecesPerCarton: line.piecesPerCarton, lines: [], total: '0', requested: '0', confirmed: '0' };
    group.lines.push(line);
    group.total = fromUnits(units(group.total) + units(lineRemaining(line)));
    group.requested = fromUnits(units(group.requested) + units(line.requestedQtyBase ?? line.qtyBase));
    group.confirmed = fromUnits(units(group.confirmed) + units(line.confirmedQtyBase));
    groups.set(key, group);
  }
  return [...groups.values()];
}

/**
 * Checks each row's bins and splits them over the receipt lines in order of what each still waits for, so the
 * server gets per-line destinations. 09/12/2026: rows without a bin are left for a later putaway; a group's
 * total may be lower than what remains (partial putaway), never higher. At least one bin must be chosen.
 */
export function putawayDestinations(groups: PutawayGroup[], allocations: Record<string, Allocation[]>, packagingName = 'Hộp'): { destinations: Destination[] } | { error: string } {
  const destinations: Destination[] = [];
  for (const group of groups) {
    if (units(group.total) <= 0n) continue;
    const rows = (allocations[group.key] ?? []).filter(row => row.locationId);
    if (!rows.length) continue;
    if (new Set(rows.map(row => row.locationId)).size !== rows.length) return { error: `${group.productName}, Mỗi vị trí chỉ chọn một lần.` };
    const parts = rows.map(row => quantityUnits(row.qtyBase.trim()));
    if (parts.some(value => !value || value <= 0n)) return { error: `${group.productName}, Nhập số lượng cho từng vị trí đã chọn.` };
    const total = parts.reduce<bigint>((sum, value) => sum + value!, 0n);
    if (total > units(group.total)) return { error: `${group.productName}, Tổng số lượng cất vượt lượng còn chờ cất ${formatCartons(group.total, group.piecesPerCarton ?? undefined, group.baseUnit, packagingName)}.` };
    const left = [...parts] as bigint[];
    for (const line of group.lines) {
      let need = units(lineRemaining(line));
      rows.forEach((row, index) => {
        const part = need < left[index] ? need : left[index];
        if (part <= 0n) return;
        left[index] -= part; need -= part;
        destinations.push({ receiptLineId: line.receiptLineId, locationId: row.locationId!, qtyBase: fromUnits(part), ...(row.measuredLoad && { measuredLoad: row.measuredLoad }) });
      });
    }
  }
  if (!destinations.length) return { error: 'Chọn vị trí cất cho ít nhất một dòng hàng.' };
  return { destinations };
}

/** Rows of each group from a server recommendation: the plan of every receipt line, merged per bin. */
export function suggestedAllocations(groups: PutawayGroup[], suggestions: PutawaySuggestions): Record<string, Allocation[]> {
  const result: Record<string, Allocation[]> = {};
  for (const group of groups) {
    if (units(group.total) <= 0n) continue;
    const byBin = new Map<string, bigint>();
    const priorityOf = new Map<string, PutawayPriorityCode>();
    for (const line of group.lines) {
      const plan = suggestions.lines.find(row => row.receiptLineId === line.receiptLineId)?.plan ?? [];
      for (const part of plan) {
        byBin.set(part.locationId, (byBin.get(part.locationId) ?? 0n) + units(part.qtyBase));
        if (!priorityOf.has(part.locationId)) priorityOf.set(part.locationId, part.priorityCode);
      }
    }
    result[group.key] = byBin.size
      ? [...byBin].map(([locationId, qty]) => ({ key: `${group.key}:${locationId}`, locationId, qtyBase: fromUnits(qty), priorityCode: priorityOf.get(locationId) }))
      : [{ key: group.key, qtyBase: group.total }];
  }
  return result;
}

export const PRIORITY_LABELS: Record<PutawayPriorityCode, string> = {
  SAME_PRODUCT_SAME_LOT: 'P1 · Cùng mã hàng, cùng lô', SAME_PRODUCT_OTHER_LOT: 'P2 · Cùng mã hàng, lô khác',
  OTHER_PRODUCTS: 'P3 · Ô đang có mã hàng khác', EMPTY: 'P4 · Ô trống',
};
