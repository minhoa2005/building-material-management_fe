import { describe, expect, it } from 'vitest';
import type { Stocktake, StocktakeLine } from '@features/stocktakes/api';
import { buildStocktakeExportDocument, coverage, deltaBreakdown, groupByLocation, isDifferent } from '@features/stocktakes/model';

const line = (snapshotId: string, locationId: string, changes: Partial<StocktakeLine> = {}): StocktakeLine => ({
  snapshotId, origin: 'BOOK', locationId, batchId: 'b', productId: 'p', sku: 'SKU', productName: 'Gạch', manufacturerLot: 'L', qualityStatus: 'GOOD', ownerType: 'STORE',
  uomCode: 'PIECE', uomName: 'Viên', bookQtyBase: '12', countedQtyBase: null, differenceBase: null, attemptCount: 0, status: 'NOT_COUNTED', attempts: [], settlement: null, recount: null, ...changes,
});
const counted = (snapshotId: string, locationId: string, qty: string, diff: string) =>
  line(snapshotId, locationId, { countedQtyBase: qty, differenceBase: diff, attemptCount: 1, status: diff === '0' ? 'MATCHED' : 'DIFFERENCE' });

const base = (overrides: Partial<Stocktake> = {}): Stocktake => ({
  id: 'KK - T - 261113 - 000001',
  _id: 'KK - T - 261113 - 000001',
  documentNo: 'KK - T - 261113 - 000001',
  workflowStatus: 'COUNTING',
  version: 3,
  createdAt: '2026-11-13T00:00:00Z',
  header: { warehouseId: 'w', scopeVersion: 1, scopeLocationIds: ['l1', 'l2', 'l3'], assignedCounterIds: ['u'] },
  resolutionPlans: [],
  lines: [line('s1', 'l1'), line('s2', 'l2', { origin: 'DISCOVERED', bookQtyBase: '0' })],
  snapshots: [
    { id: 's1', locationId: 'l1', batchId: 'b1', ownerType: 'STORE', qualityStatus: 'GOOD', bookQtyBase: '12', origin: 'BOOK' },
    { id: 's2', locationId: 'l2', batchId: 'b2', ownerType: 'STORE', qualityStatus: 'DAMAGED', bookQtyBase: '0', origin: 'DISCOVERED' },
  ],
  counts: [],
  locks: [],
  ...overrides,
});

const emptyCount = (id: string, locationId: string) =>
  ({ id, snapshotId: null, countedQtyBase: '0', attemptNo: 1, locationId, targetType: 'EMPTY_LOCATION' }) as Stocktake['counts'][number];

describe('stocktake model', () => {
  it('requires every line and every location without a snapshot to be counted', () => {
    expect(coverage(base())).toEqual({ total: 3, counted: 0, missing: 3 });
    const partial = base({ lines: [counted('s1', 'l1', '8', '-4'), line('s2', 'l2')] });
    expect(coverage(partial)).toEqual({ total: 3, counted: 1, missing: 2 });
    const full = base({ lines: [counted('s1', 'l1', '8', '-4'), counted('s2', 'l2', '4', '4')], counts: [emptyCount('c3', 'l3')] });
    expect(coverage(full).missing).toBe(0);
  });

  it('flags only lines whose newest count differs from the book', () => {
    expect(isDifferent(counted('s1', 'l1', '8', '-4'))).toBe(true);
    expect(isDifferent(counted('s1', 'l1', '12', '0'))).toBe(false);
    expect(isDifferent(line('s1', 'l1'))).toBe(false);
    expect(isDifferent({ ...counted('s1', 'l1', '8', '-4'), status: 'SETTLED' })).toBe(false);
  });

  it('adds increases and decreases exactly and never across different units', () => {
    const lines = [
      counted('s1', 'l1', '9007199254740993.5', '0.25'),
      counted('s2', 'l1', '1', '9007199254740993.5'),
      { ...counted('s3', 'l1', '4', '-2'), uomName: 'Thùng' },
    ];
    expect(deltaBreakdown(lines)).toEqual([
      { unit: 'Viên', increase: '9007199254740993.75', decrease: '0', net: '9007199254740993.75' },
      { unit: 'Thùng', increase: '0', decrease: '-2', net: '-2' },
    ]);
  });

  it('groups rows by location in the order of the slip scope', () => {
    const rows = [{ locationId: 'l2' }, { locationId: 'l1' }, { locationId: 'l2' }];
    expect(groupByLocation(rows, ['l1', 'l2', 'l3']).map(group => [group.locationId, group.rows.length])).toEqual([['l1', 1], ['l2', 2]]);
  });

  it('builds localized Excel export document including warehouse, reasons, and empty locations', () => {
    const doc = base({
      workflowStatus: 'RECONCILING',
      lines: [
        counted('s1', 'l1', '8', '-4'),
        line('s2', 'l2', {
          origin: 'DISCOVERED',
          bookQtyBase: '0',
          countedQtyBase: '4',
          differenceBase: '4',
          attemptCount: 1,
          status: 'DIFFERENCE',
          qualityStatus: 'DAMAGED',
          ownerType: 'SUPPLIER',
          countReason: { reasonCode: 'FOUND', setBy: 'u', setAt: '2026-11-13T01:00:00Z' },
        }),
      ],
      counts: [emptyCount('c3', 'l3')],
    });
    const exported = buildStocktakeExportDocument(doc, {
      warehouse: id => `Kho ${id}`,
      location: id => `Vị trí ${id}`,
    });
    expect(exported.warehouse).toBe('Kho w');
    expect(exported).not.toHaveProperty('workflowStatus');
    expect(exported).not.toHaveProperty('occurredAt');
    expect(exported).not.toHaveProperty('updatedAt');
    expect(exported.items).toHaveLength(3);
    expect(exported.items[0]).toMatchObject({
      origin: 'Theo sổ',
      location: 'Vị trí l1',
      ownerType: 'Cửa hàng',
      uomName: 'Viên',
      discrepancyReason: '—',
    });
    expect(exported.items[0]).not.toHaveProperty('qualityStatus');
    expect(exported.items[0]).not.toHaveProperty('uomCode');
    expect(exported.items[0]).not.toHaveProperty('lineStatus');
    expect(exported.items[1]).toMatchObject({
      origin: 'Phát hiện ngoài sổ',
      ownerType: 'Nhà cung cấp',
      discrepancyReason: 'Thừa/tìm thấy',
    });
    expect(exported.items[2]).toMatchObject({
      origin: 'Vị trí trống',
      location: 'Vị trí l3',
      bookQtyBase: '0',
      countedQtyBase: '0',
      differenceBase: '0',
      discrepancyReason: 'Đã xác nhận trống',
    });
  });
});
