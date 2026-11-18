import { absDecimal, addDecimal, compareDecimal, isNegativeDecimal, isZeroDecimal, subDecimal } from './decimal';
import type { ReconRow } from './model';

export type ActionKind = 'DELTA' | 'RECLASS' | 'RELOCATE';

/**
 * One editable line of the plan. `snapshotId` is the discrepancy row the line belongs to; for a move,
 * `otherSnapshotId` is the opposite discrepancy it is paired with. The direction (from the short group to
 * the surplus group) is derived from the signs, so the user never has to pick it.
 */
export type PlanLine = { actionKind?: ActionKind; snapshotId?: string; otherSnapshotId?: string; qtyBase?: string };

const sameGroup = (a: ReconRow, b: ReconRow) =>
  a.snapshot.batchId === b.snapshot.batchId && a.snapshot.ownerType === b.snapshot.ownerType && (a.snapshot.ownerId ?? '') === (b.snapshot.ownerId ?? '');

/** Discrepancy rows a move of `kind` from/to `row` may pair with (the rules the close command enforces). */
export function counterparts(row: ReconRow, kind: ActionKind | undefined, rows: ReconRow[]): ReconRow[] {
  if (kind !== 'RECLASS' && kind !== 'RELOCATE') return [];
  if (!row.diff || !row.snapshot.sourceBalanceId) return [];
  const short = isNegativeDecimal(row.diff);
  return rows.filter(other => other.snapshot.id !== row.snapshot.id && other.diff && other.snapshot.sourceBalanceId
    && isNegativeDecimal(other.diff) !== short && sameGroup(row, other)
    && (kind === 'RECLASS'
      ? other.snapshot.locationId === row.snapshot.locationId && other.snapshot.qualityStatus !== row.snapshot.qualityStatus
      : other.snapshot.locationId !== row.snapshot.locationId && other.snapshot.qualityStatus === row.snapshot.qualityStatus));
}

const minDecimal = (a: string, b: string) => (compareDecimal(a, b) <= 0 ? a : b);

/**
 * Suggested starting plan: opposite discrepancies of the same lot and owner are paired as a quality change
 * (same location) or a relocation (same quality) — e.g. 2 good tiles missing and 2 damaged tiles found —
 * and whatever is left becomes a plain adjustment.
 */
export function suggestLines(rows: ReconRow[]): PlanLine[] {
  const left = new Map(rows.map(row => [row.snapshot.id, absDecimal(row.diff ?? '0')]));
  const lines: PlanLine[] = [];
  for (const row of rows.filter(r => r.diff && isNegativeDecimal(r.diff))) {
    for (const kind of ['RECLASS', 'RELOCATE'] as const) {
      for (const other of counterparts(row, kind, rows)) {
        const qty = minDecimal(left.get(row.snapshot.id) ?? '0', left.get(other.snapshot.id) ?? '0');
        if (isZeroDecimal(qty)) continue;
        lines.push({ actionKind: kind, snapshotId: row.snapshot.id, otherSnapshotId: other.snapshot.id, qtyBase: qty });
        left.set(row.snapshot.id, subDecimal(left.get(row.snapshot.id) ?? '0', qty));
        left.set(other.snapshot.id, subDecimal(left.get(other.snapshot.id) ?? '0', qty));
      }
    }
  }
  for (const row of rows) {
    const qty = left.get(row.snapshot.id) ?? '0';
    if (!isZeroDecimal(qty)) lines.push({ actionKind: 'DELTA', snapshotId: row.snapshot.id, qtyBase: qty });
  }
  return lines;
}

/** Quantity each discrepancy row receives from the current lines (a move covers both of its rows). */
export function coverage(lines: PlanLine[]): Map<string, string> {
  const handled = new Map<string, string>();
  const add = (id: string | undefined, qty: string) => { if (id) handled.set(id, addDecimal(handled.get(id) ?? '0', qty)); };
  for (const line of lines) {
    const qty = line.qtyBase?.trim();
    if (!qty || !/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(qty)) continue;
    add(line.snapshotId, qty);
    if (line.actionKind !== 'DELTA') add(line.otherSnapshotId, qty);
  }
  return handled;
}
