import type { Snapshot, Stocktake } from './api';
import { addDecimal, compareDecimal, isNonNegativeDecimal, isZeroDecimal, mulDecimal } from './decimal';

export type UnitChoice = { code: string; name: string; factor: string };
export type QuantityEntry = { enteredQty: string; enteredUnit: string; baseUnitsPerUnit: string; quantityBase: string };

// The count API accepts conversion factors with at most 6 decimals.
const FACTOR = /^(?:0|[1-9]\d*)(?:\.\d{1,6})?$/;
// Stored decimals keep trailing zeros ("1.440000000000"); compare and send the normalized value.
const normalize = (value: string) => (value.includes('.') ? value.replace(/0+$/, '').replace(/\.$/, '') : value);

/**
 * Units a counter may enter for one frozen line: the snapshot base unit plus the current
 * conversions of its product, a lot-specific factor taking precedence; larger units first, base unit last.
 */
export function countUnitChoices(doc: Stocktake, snapshot: Snapshot): UnitChoice[] {
  const base = snapshot.baseUnitSnapshot ?? '';
  const choices: UnitChoice[] = [{ code: base, name: base || 'Đơn vị gốc', factor: '1' }];
  const productId = doc.lookups?.batches?.find(b => b.id === snapshot.batchId)?.productId;
  const rows = (doc.lookups?.conversions ?? []).filter(c => c.productId === productId && (!c.productBatchId || c.productBatchId === snapshot.batchId));
  for (const row of [...rows.filter(c => c.productBatchId), ...rows.filter(c => !c.productBatchId)]) {
    const factor = normalize(row.basePerUnit);
    if (!FACTOR.test(factor) || row.unit.code === base || choices.some(c => c.code === row.unit.code)) continue;
    choices.push({ code: row.unit.code, name: row.unit.name || row.unit.code, factor });
  }
  return [...choices.slice(1).sort((a, b) => compareDecimal(b.factor, a.factor)), choices[0]];
}

/** Exact conversion of the entered quantities; `null` when nothing valid was entered. */
export function toCountEntries(values: Record<string, string | undefined>, choices: UnitChoice[]): { total: string; entries: QuantityEntry[] } | null {
  let total = '0';
  let filled = false;
  const entries: QuantityEntry[] = [];
  for (const choice of choices) {
    const value = values[choice.code]?.trim();
    if (!value) continue;
    if (!isNonNegativeDecimal(value)) return null;
    filled = true;
    if (isZeroDecimal(value)) continue;
    const quantityBase = mulDecimal(value, choice.factor);
    entries.push({ enteredQty: value, enteredUnit: choice.code, baseUnitsPerUnit: choice.factor, quantityBase });
    total = addDecimal(total, quantityBase);
  }
  return filled ? { total, entries } : null;
}
