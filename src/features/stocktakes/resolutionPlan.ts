import { absDecimal, addDecimal, compareDecimal, isNegativeDecimal, isZeroDecimal, subDecimal } from './decimal';
import type { ReconRow } from './model';

export type ActionKind = 'DELTA' | 'RECLASS' | 'RELOCATE';
export type ReasonCode = 'DAMAGED' | 'LOST' | 'MISPLACED' | 'FOUND' | 'RECORD_ERROR' | 'OTHER';

/**
 * One editable line of the plan: part of a discrepancy row explained by one reason (e.g. −30 = 27 broken
 * + 3 lost is two lines). For a move, `otherSnapshotId` is the opposite discrepancy it is paired with; the
 * direction (from the short group to the surplus group) is derived from the signs.
 */
export type PlanLine = { snapshotId?: string; reasonCode?: ReasonCode; reasonNote?: string; otherSnapshotId?: string; qtyBase?: string };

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

/** Quality change between a good and a damaged group at one location: broken tiles found or moved. */
const damagePair = (row: ReconRow, other: ReconRow) =>
  (isNegativeDecimal(row.diff ?? '0') ? other : row).snapshot.qualityStatus === 'DAMAGED';

/** Groups a line of `reason` on `row` must be paired with; empty when the reason needs no partner. */
export function partners(row: ReconRow, reason: ReasonCode | undefined, rows: ReconRow[]): ReconRow[] {
  if (reason === 'DAMAGED') return counterparts(row, 'RECLASS', rows).filter(other => damagePair(row, other));
  if (reason === 'MISPLACED') return [...counterparts(row, 'RECLASS', rows).filter(other => !damagePair(row, other)), ...counterparts(row, 'RELOCATE', rows)];
  return [];
}

/**
 * Whether broken tiles of a short good group can go to a new damaged group at the same location. The server
 * refuses it when the session already has a damaged row for that lot there: the tiles belong in that row's count.
 */
export function canCreateDamaged(row: ReconRow, allRows: ReconRow[]): boolean {
  return isNegativeDecimal(row.diff ?? '0') && row.snapshot.qualityStatus !== 'DAMAGED' && !!row.snapshot.sourceBalanceId
    && !allRows.some(other => other.snapshot.qualityStatus === 'DAMAGED' && other.snapshot.locationId === row.snapshot.locationId && sameGroup(row, other));
}

export type ReasonOption = { value: ReasonCode; disabledReason?: string };

/** Reasons offered for a discrepancy row, in the order a storekeeper usually reaches for them. */
export function reasonOptions(row: ReconRow | undefined, rows: ReconRow[], allRows: ReconRow[]): ReasonOption[] {
  if (!row?.diff) return [];
  const short = isNegativeDecimal(row.diff);
  const damaged: ReasonOption | null = short
    ? row.snapshot.qualityStatus === 'DAMAGED' ? null
      : partners(row, 'DAMAGED', rows).length || canCreateDamaged(row, allRows) ? { value: 'DAMAGED' }
        : { value: 'DAMAGED', disabledReason: 'vị trí đã có dòng hàng hư hỏng: cần đếm viên vỡ vào dòng đó' }
    : partners(row, 'DAMAGED', rows).length ? { value: 'DAMAGED' } : null;
  const misplaced: ReasonOption = partners(row, 'MISPLACED', rows).length ? { value: 'MISPLACED' } : { value: 'MISPLACED', disabledReason: 'không có nhóm lệch ngược chiều phù hợp' };
  return [
    ...(damaged ? [damaged] : []),
    { value: short ? 'LOST' : 'FOUND' },
    misplaced,
    { value: 'RECORD_ERROR' },
    { value: 'OTHER' },
  ];
}

/** Stock action a line turns into: broken tiles and misplaced stock move, every other reason adjusts. */
export function actionOf(line: PlanLine, row: ReconRow | undefined, rows: ReconRow[]): ActionKind {
  if (line.reasonCode !== 'DAMAGED' && line.reasonCode !== 'MISPLACED') return 'DELTA';
  if (line.reasonCode === 'DAMAGED' && !line.otherSnapshotId) return 'RECLASS';
  const other = rows.find(r => r.snapshot.id === line.otherSnapshotId);
  return other && row && other.snapshot.locationId !== row.snapshot.locationId ? 'RELOCATE' : 'RECLASS';
}

const minDecimal = (a: string, b: string) => (compareDecimal(a, b) <= 0 ? a : b);

/**
 * Suggested starting plan: opposite discrepancies of the same lot and owner are paired — a good group short
 * and a damaged group over at one location are broken tiles, any other pair is misplaced stock — and the rest
 * is left as one line per group whose reason the storekeeper must choose.
 */
export function suggestLines(rows: ReconRow[]): PlanLine[] {
  const left = new Map(rows.map(row => [row.snapshot.id, absDecimal(row.diff ?? '0')]));
  const lines: PlanLine[] = [];
  for (const row of rows.filter(r => r.diff && isNegativeDecimal(r.diff))) {
    for (const reason of ['DAMAGED', 'MISPLACED'] as const) {
      for (const other of partners(row, reason, rows)) {
        const qty = minDecimal(left.get(row.snapshot.id) ?? '0', left.get(other.snapshot.id) ?? '0');
        if (isZeroDecimal(qty)) continue;
        lines.push({ reasonCode: reason, snapshotId: row.snapshot.id, otherSnapshotId: other.snapshot.id, qtyBase: qty });
        left.set(row.snapshot.id, subDecimal(left.get(row.snapshot.id) ?? '0', qty));
        left.set(other.snapshot.id, subDecimal(left.get(other.snapshot.id) ?? '0', qty));
      }
    }
  }
  for (const row of rows) {
    const qty = left.get(row.snapshot.id) ?? '0';
    if (!isZeroDecimal(qty)) lines.push({ snapshotId: row.snapshot.id, qtyBase: qty });
  }
  return lines;
}

/** Quantity of each discrepancy row explained by a reason so far (a paired move covers both of its rows). */
export function coverage(lines: PlanLine[]): Map<string, string> {
  const handled = new Map<string, string>();
  const add = (id: string | undefined, qty: string) => { if (id) handled.set(id, addDecimal(handled.get(id) ?? '0', qty)); };
  for (const line of lines) {
    const qty = line?.qtyBase?.trim();
    if (!line?.reasonCode || !qty || !/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(qty)) continue;
    add(line.snapshotId, qty);
    if (line.reasonCode === 'DAMAGED' || line.reasonCode === 'MISPLACED') add(line.otherSnapshotId, qty);
  }
  return handled;
}
