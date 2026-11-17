import { describe, expect, it } from 'vitest';
import { redactBookQuantities, type Plan, type Stocktake } from './api';
import { coverage, hasDiscrepancy, isFullyExecuted, reconRows, remainingQuantity, selectedCountsOf } from './model';

const base = (overrides: Partial<Stocktake> = {}): Stocktake => ({
  id: 'KK - T - 261113 - 000001',
  _id: 'KK - T - 261113 - 000001',
  documentNo: 'KK - T - 261113 - 000001',
  workflowStatus: 'COUNTING',
  version: 3,
  createdAt: '2026-11-13T00:00:00Z',
  header: { warehouseId: 'w', scopeVersion: 1, scopeLocationIds: ['l1', 'l2', 'l3'], assignedCounterIds: ['u'] },
  resolutionPlans: [],
  snapshots: [
    { id: 's1', locationId: 'l1', batchId: 'b1', ownerType: 'STORE', qualityStatus: 'GOOD', bookQtyBase: '12', origin: 'BOOK' },
    { id: 's2', locationId: 'l2', batchId: 'b2', ownerType: 'STORE', qualityStatus: 'DAMAGED', bookQtyBase: '0', origin: 'DISCOVERED' },
  ],
  counts: [],
  locks: [],
  ...overrides,
});

const count = (id: string, snapshotId: string | null, qty: string, attemptNo = 1, locationId = 'l1') =>
  ({ id, snapshotId, countedQtyBase: qty, attemptNo, locationId, targetType: snapshotId ? 'STOCK' : 'EMPTY_LOCATION' }) as Stocktake['counts'][number];

describe('stocktake model', () => {
  it('requires every snapshot and every location without a snapshot to be counted', () => {
    expect(coverage(base())).toEqual({ total: 3, counted: 0, missing: 3 });
    const partial = base({ counts: [count('c1', 's1', '8'), count('c2', 's2', '4', 1, 'l2')] });
    expect(coverage(partial)).toEqual({ total: 3, counted: 2, missing: 1 });
    const full = base({ counts: [...partial.counts, count('c3', null, '0', 1, 'l3')] });
    expect(coverage(full).missing).toBe(0);
  });

  it('compares the selected counts with frozen book quantities, discovered stock having book 0', () => {
    const doc = base({
      workflowStatus: 'RECONCILING',
      counts: [count('c1', 's1', '6'), count('c1b', 's1', '8', 2), count('c2', 's2', '4', 1, 'l2')],
      header: { warehouseId: 'w', scopeVersion: 1, scopeLocationIds: ['l1', 'l2'], assignedCounterIds: ['u'], selectedCounts: [{ snapshotId: 's1', countId: 'c1b' }, { snapshotId: 's2', countId: 'c2' }] },
    });
    const rows = reconRows(doc);
    expect(rows.map(r => r.diff)).toEqual(['-4', '4']);
    expect(hasDiscrepancy(rows)).toBe(true);
    expect(selectedCountsOf(doc, rows)).toEqual([{ snapshotId: 's1', countId: 'c1b' }, { snapshotId: 's2', countId: 'c2' }]);
  });

  it('reports no discrepancy when the latest counts match the book', () => {
    const doc = base({ snapshots: [base().snapshots[0]], counts: [count('c1', 's1', '12')] });
    expect(hasDiscrepancy(reconRows(doc))).toBe(false);
  });

  it('removes book quantities from the cache only while counting (blind count)', () => {
    expect(redactBookQuantities(base()).snapshots.every(s => s.bookQtyBase === undefined)).toBe(true);
    const reconciling = base({ workflowStatus: 'RECONCILING' });
    expect(redactBookQuantities(reconciling).snapshots[0].bookQtyBase).toBe('12');
  });

  it('does not replace a missing frozen quantity with zero', () => {
    const doc = base({ counts: [count('c1', 's1', '8')] });
    delete doc.snapshots[0].bookQtyBase;
    expect(reconRows(doc)[0]).toMatchObject({ bookQtyBase: undefined, diff: undefined, countedQtyBase: '8' });
  });

  it('does not replace an explicit invalid selected attempt with a different count', () => {
    const doc = base({ counts: [count('c1', 's1', '12'), count('foreign', 's2', '0')] });
    for (const countId of ['missing', 'foreign', '']) {
      doc.header.selectedCounts = [{ snapshotId: 's1', countId }];
      expect(reconRows(doc)[0].count).toBeUndefined();
    }
  });

  it('retains selected-versus-latest attempts and exact large fractional variance', () => {
    const doc = base({ counts: [count('c1', 's1', '9007199254740993.5'), count('c2', 's1', '0', 2)] });
    doc.snapshots[0].bookQtyBase = '9007199254740993.25';
    doc.header.selectedCounts = [{ snapshotId: 's1', countId: 'c1' }];
    expect(reconRows(doc)[0]).toMatchObject({ count: { id: 'c1' }, diff: '0.25' });
  });

  it('tracks plan execution by exact decimal quantity', () => {
    const plan = {
      items: [{ _id: 'i1', qtyBase: '4', productNameSnapshot: 'x', details: { actionKind: 'DELTA' } }],
      executionRecords: [{ itemId: 'i1', quantityBase: '1.5' }],
    } as unknown as Plan;
    expect(remainingQuantity(plan, 'i1', '4')).toBe('2.5');
    expect(isFullyExecuted(plan)).toBe(false);
    plan.executionRecords.push({ itemId: 'i1', quantityBase: '2.5' });
    expect(isFullyExecuted(plan)).toBe(true);
  });
});
