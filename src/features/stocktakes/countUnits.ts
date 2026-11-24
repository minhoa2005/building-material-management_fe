import type { Lookups, StocktakeLine } from './api';
import { compareDecimal, isNonNegativeDecimal, isZeroDecimal, mulDecimal } from './decimal';
import { unitOf } from './model';

export type UnitChoice = { code: string; name: string; factor: string };
/** Entry of `POST /stocktakes/:id/counts` `quantityEntries`: `enteredQty × baseUnitsPerUnit = quantityBase`. */
export type QuantityEntry = { enteredQty: string; enteredUnit: string; baseUnitsPerUnit: string; quantityBase: string };

// The count API accepts conversion factors with at most 6 decimals.
const FACTOR = /^(?:0|[1-9]\d*)(?:\.\d{1,6})?$/;
// Stored decimals keep trailing zeros ("1.440000000000"); compare and send the normalized value.
const normalize = (value: string) => (value.includes('.') ? value.replace(/0+$/, '').replace(/\.$/, '') : value);

/**
 * Units a counter may enter for one line: the base unit first (the default), then the current conversions of its
 * product (a lot-specific factor takes precedence), larger units first. A line with a single choice needs no switch.
 */
export function unitChoicesOf(line: StocktakeLine, conversions: NonNullable<Lookups['conversions']>): UnitChoice[] {
  const base = line.uomCode ?? '';
  const choices: UnitChoice[] = [{ code: base, name: unitOf(line) ?? 'Đơn vị gốc', factor: '1' }];
  if (!base) return choices;
  const rows = conversions.filter(c => c.productId === line.productId && (!c.productBatchId || c.productBatchId === line.batchId));
  const others: UnitChoice[] = [];
  for (const row of [...rows.filter(c => c.productBatchId), ...rows.filter(c => !c.productBatchId)]) {
    const factor = normalize(row.basePerUnit);
    if (!FACTOR.test(factor) || row.unit.code === base || others.some(c => c.code === row.unit.code)) continue;
    others.push({ code: row.unit.code, name: row.unit.name || row.unit.code, factor });
  }
  return [choices[0], ...others.sort((a, b) => compareDecimal(b.factor, a.factor))];
}

export type CountedValue = { total: string; entries?: QuantityEntry[] };

// The count API stores quantities as decimals with at most 6 fraction digits and 20 digits in total.
const MAX_SCALE = 6;
const MAX_DIGITS = 20;
const exceedsPrecision = (value: string) => {
  const [whole, fraction = ''] = value.split('.');
  return fraction.length > MAX_SCALE || whole.replace(/^0+(?=\d)/, '').length + fraction.length > MAX_DIGITS;
};

/** Why a counted value would be rejected by the server (typed number or converted total), so the box can say so before sending. */
export function countPrecisionProblem(text: string, counted: CountedValue): string | undefined {
  if (exceedsPrecision(text.trim()) || exceedsPrecision(counted.total))
    return `Số lượng quy đổi chỉ được tối đa ${MAX_SCALE} chữ số thập phân (${counted.total}). Hãy làm tròn số đếm hoặc đổi đơn vị đếm.`;
  return undefined;
}

/**
 * Exact base-unit quantity of what was typed in `choice`; `null` for an invalid number. The base unit sends the plain
 * quantity only (the server derives its own entry); another unit also sends the entered unit and factor.
 */
export function toCountedValue(text: string, choice: UnitChoice | undefined, base: UnitChoice): CountedValue | null {
  const value = text.trim();
  if (!isNonNegativeDecimal(value)) return null;
  if (!choice || choice.code === base.code) return { total: value };
  const total = mulDecimal(value, choice.factor);
  return { total, entries: isZeroDecimal(value) ? [] : [{ enteredQty: value, enteredUnit: choice.code, baseUnitsPerUnit: choice.factor, quantityBase: total }] };
}
