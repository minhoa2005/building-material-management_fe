import { formatCartons } from '@shared/components';
import type { MeasuredLoad } from '@shared/components/MeasuredLoadFields';
import { quantityUnits } from '@features/return-workflows/quantity';
import type { PutawayPriorityCode, PutawaySuggestions, ReservationReleaseReason, SuggestionLoad, TransferPutawayTask, UnavailableReason } from './api';

type TaskLine = TransferPutawayTask['lines'][number];
/**
 * 30/11/2026: receipt lines of the same product, lot and receiving bin are put away as one row.
 * 09/12/2026: `total` is what still waits (remaining); `requested` and `confirmed` come from the server ledger.
 */
export type PutawayGroup = { key: string; productName: string; lotLabel: string | null; fromLocationLabel: string | null; baseUnit: string;
  piecesPerCarton?: string | null; lines: TaskLine[]; total: string; requested: string; confirmed: string };
/** `priorityCode` marks a row filled from a recommendation; it is dropped once the user picks another bin. */
/**
 * 10/12/2026: `unit` is the unit the row is entered in (cartons by default, or the base unit); `qtyText` is what the
 * user typed in that unit. `qtyBase` always holds the base quantity sent to the server ('' while the text is invalid).
 */
export type PutawayUnit = 'CARTON' | 'BASE';
export type Allocation = { measuredLoad?: MeasuredLoad; key: string; locationId?: string; qtyBase: string; priorityCode?: PutawayPriorityCode; unit?: PutawayUnit; qtyText?: string };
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

/** 10/12/2026: putaway is done in whole cartons; a quantity rounded down to whole cartons (unchanged without a carton size). */
export function wholeCartonUnits(qty: bigint, perCarton?: string | null): bigint {
  const per = units(perCarton);
  return per > 0n ? qty - qty % per : qty;
}

/** Unit of a row: its own choice, else cartons when the product has a carton size and the quantity is whole cartons. */
export function rowUnit(row: Allocation, perCarton?: string | null): PutawayUnit {
  const per = units(perCarton);
  if (per <= 0n) return 'BASE';
  if (row.unit) return row.unit;
  const qty = quantityUnits(row.qtyBase.trim());
  return qty === undefined || qty % per === 0n ? 'CARTON' : 'BASE';
}

/** Text of the quantity field: what was typed, else the base quantity expressed in the row unit. */
export function rowQtyText(row: Allocation, perCarton?: string | null): string {
  if (row.qtyText !== undefined) return row.qtyText;
  const qty = quantityUnits(row.qtyBase.trim());
  if (qty === undefined) return '';
  return rowUnit(row, perCarton) === 'CARTON' ? String(qty / units(perCarton)) : fromUnits(qty);
}

/** Row after typing `text` in its unit: cartons must be whole numbers; anything invalid leaves no base quantity. */
export function withQtyText(row: Allocation, text: string, perCarton?: string | null): Allocation {
  const unit = rowUnit(row, perCarton), value = text.trim();
  const qty = unit === 'CARTON' ? (/^[0-9]+$/.test(value) ? BigInt(value) * units(perCarton) : undefined) : quantityUnits(value);
  return { ...row, unit, qtyText: text, qtyBase: qty === undefined ? '' : fromUnits(qty) };
}

/** Row after switching unit: the quantity is kept, rounded down to whole cartons when switching to cartons. */
export function withUnit(row: Allocation, unit: PutawayUnit, perCarton?: string | null): Allocation {
  const typed = quantityUnits(row.qtyBase.trim());
  const qtyBase = typed === undefined ? row.qtyBase : fromUnits(unit === 'CARTON' ? wholeCartonUnits(typed, perCarton) : typed);
  return { ...row, unit, qtyText: undefined, qtyBase };
}

/** Room or quantity shown to the user in whole cartons only ("8 Hộp"), never "8 Hộp + 5 Viên". */
export function wholeCartonsText(qtyBase: string, perCarton: string | null | undefined, baseUnit: string, packagingName: string): string {
  const per = units(perCarton);
  if (per <= 0n) return formatCartons(qtyBase, perCarton ?? undefined, baseUnit, packagingName);
  return `${units(qtyBase) / per} ${packagingName}`;
}

export const PRIORITY_LABELS: Record<PutawayPriorityCode, string> = {
  SAME_PRODUCT_SAME_LOT: 'P1 · Cùng mã hàng, cùng lô', SAME_PRODUCT_OTHER_LOT: 'P2 · Cùng mã hàng, lô khác',
  OTHER_PRODUCTS: 'P3 · Ô đang có mã hàng khác', EMPTY: 'P4 · Ô trống',
};

type SuggestionLine = PutawaySuggestions['lines'][number];
/** 09/12/2026: what the location picker of one putaway row needs from the server recommendation. */
export type PickerAdvice = { candidates: SuggestionLine['candidates']; unavailable: NonNullable<SuggestionLine['unavailable']>;
  loads: Map<string, SuggestionLoad>; unitWeightKg: string | null; enforced: boolean };

/** Candidates (server order) and unsuitable locations of the group's receipt lines, each location once. */
export function pickerAdvice(group: PutawayGroup, suggestions?: PutawaySuggestions): PickerAdvice | undefined {
  const lines = (suggestions?.lines ?? []).filter(row => group.lines.some(line => line.receiptLineId === row.receiptLineId));
  if (!suggestions || !lines.length) return undefined;
  const candidates: PickerAdvice['candidates'] = [], unavailable: PickerAdvice['unavailable'] = [];
  for (const row of lines.flatMap(line => line.candidates)) if (!candidates.some(item => item.locationId === row.locationId)) candidates.push(row);
  for (const row of lines.flatMap(line => line.unavailable ?? []))
    if (!candidates.some(item => item.locationId === row.locationId) && !unavailable.some(item => item.locationId === row.locationId)) unavailable.push(row);
  const loads = new Map<string, SuggestionLoad>((suggestions.locationLoads ?? []).map(row => [row.locationId, row.load]));
  for (const row of [...candidates, ...unavailable]) if (row.load !== undefined && !loads.has(row.locationId)) loads.set(row.locationId, row.load ?? null);
  return { candidates, unavailable, loads, unitWeightKg: lines[0].unitWeightKg ?? null, enforced: suggestions.weightEnforcement === 'ENFORCED' };
}

export const UNAVAILABLE_REASONS: Record<UnavailableReason, string> = {
  DIMENSION_MISMATCH: 'Hàng lớn hơn kích thước ô', NO_ROOM: 'Hết chỗ theo thể tích', SIZE_UNKNOWN: 'Chưa rõ kích thước ô',
  STOCKTAKE_LOCKED: 'Đang khóa kiểm kê', LOCATION_MAX_LOAD_MISSING: 'Chưa khai báo tải trọng tối đa',
  PRODUCT_WEIGHT_MISSING: 'Có mã hàng chưa khai báo khối lượng', LOAD_EXCEEDED: 'Hết tải trọng',
};

/** Short load hint shown in an option label; '' when the load is fine or unknown. */
export function loadHint(load?: SuggestionLoad): string {
  if (!load) return '';
  if (load.status === 'EXCEEDED') return 'Vượt tải';
  if (load.reason === 'LOCATION_MAX_LOAD_MISSING') return 'Chưa khai báo tải trọng';
  if (load.reason === 'PRODUCT_WEIGHT_MISSING') return 'Thiếu khối lượng hàng';
  return '';
}

export type PickerNote = { tone: 'danger' | 'warning' | 'info'; text: string };
const kg = (value: number) => String(Math.round(value * 1000) / 1000).replace('.', ',');
/**
 * Load note under the chosen location for `qtyBase` units. Enforced warehouses refuse what this calls danger; in MONITOR
 * mode the same cases are warnings only. Unknown data is never shown as fine.
 */
export function loadNote(load: SuggestionLoad | undefined, qtyBase: string, unitWeightKg: string | null, enforced: boolean): PickerNote | undefined {
  if (!load) return undefined;
  const tone = enforced ? 'danger' : 'warning';
  if (load.reason === 'LOCATION_MAX_LOAD_MISSING') return { tone, text: enforced
    ? 'Ô chưa khai báo tải trọng tối đa — không cất được'
    : 'Ô chưa khai báo tải trọng tối đa — chưa kiểm tải trọng' };
  if (load.reason === 'PRODUCT_WEIGHT_MISSING' || unitWeightKg == null) return { tone, text: enforced
    ? 'Mã hàng chưa khai báo khối lượng — không cất được'
    : 'Mã hàng chưa khai báo khối lượng — chưa kiểm tải trọng' };
  const remaining = Number(load.remainingKg), requested = (Number(qtyBase) || 0) * Number(unitWeightKg);
  if (requested > remaining) return { tone, text: `Vượt tải: +${kg(requested)} kg, ô còn ${kg(Math.max(remaining, 0))}/${load.maxLoadKg} kg — `
    + (enforced ? 'hệ thống sẽ từ chối' : 'chỉ cảnh báo') };
  return { tone: 'info', text: `Tải +${kg(requested)} kg, còn ${kg(remaining - requested)}/${load.maxLoadKg} kg` };
}

export const RELEASE_REASONS: Record<ReservationReleaseReason, string> = {
  PLAN_CHANGED: 'Đổi kế hoạch cất', LOCATION_UNAVAILABLE: 'Ô đích không dùng được', GOODS_NOT_READY: 'Hàng chưa sẵn sàng cất', OTHER: 'Lý do khác',
};
