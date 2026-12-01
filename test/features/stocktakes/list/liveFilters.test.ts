import { describe, expect, it } from 'vitest';
import { buildListParams, cutoffRangeError, emptyFilters, filterTags, hasFilters, isFrozen, mapStocktakeListExportRows, removeFilter } from '@features/stocktakes/list/liveFilters';

const names = { warehouse: (id: string) => `WH ${id}`, location: (id: string) => `LOC ${id}` };

describe('stocktake list filters', () => {
  it('sends only the filters that are set and keeps the page', () => {
    expect(buildListParams(3, '', emptyFilters)).toEqual({ page: 3 });
    expect(buildListParams(1, 'KK-01', { ...emptyFilters, warehouseId: 'w1', locationId: 'l1', status: 'COUNTING' }))
      .toEqual({ page: 1, q: 'KK-01', warehouseId: 'w1', locationId: 'l1', status: 'COUNTING' });
  });

  it('turns cutoff dates into an inclusive local-day ISO window', () => {
    const { from, to } = buildListParams(1, '', { ...emptyFilters, cutoffFrom: '2026-11-05', cutoffTo: '2026-11-05' });
    const start = new Date(from!), end = new Date(to!);
    expect([start.getFullYear(), start.getMonth(), start.getDate(), start.getHours(), start.getMinutes()]).toEqual([2026, 10, 5, 0, 0]);
    expect([end.getFullYear(), end.getMonth(), end.getDate(), end.getHours(), end.getMinutes(), end.getSeconds()]).toEqual([2026, 10, 5, 23, 59, 59]);
    expect(buildListParams(1, '', { ...emptyFilters, cutoffFrom: '2026-11-05' }).to).toBeUndefined();
  });

  it('flags a reversed cutoff range only', () => {
    expect(cutoffRangeError({ cutoffFrom: '2026-11-06', cutoffTo: '2026-11-05' })).not.toBe('');
    expect(cutoffRangeError({ cutoffFrom: '2026-11-05', cutoffTo: '2026-11-05' })).toBe('');
    expect(cutoffRangeError({ cutoffFrom: '2026-11-05', cutoffTo: '' })).toBe('');
  });

  it('builds removable tags with readable labels and removes by key', () => {
    const f = { warehouseId: 'w1', locationId: 'l1', status: 'PLANNED', cutoffFrom: '2026-11-01', cutoffTo: '2026-11-05' };
    expect(filterTags(f, names).map(t => t.label)).toEqual(['Kho: WH w1', 'Phạm vi: LOC l1', 'Trạng thái: Chờ kích hoạt', 'Cutoff: 01/11/2026 – 05/11/2026']);
    expect(removeFilter(f, 'cutoff')).toMatchObject({ cutoffFrom: '', cutoffTo: '', status: 'PLANNED' });
    expect(removeFilter(f, 'status').status).toBe('');
    expect(filterTags({ ...emptyFilters, cutoffTo: '2026-11-05' }, names)[0].label).toBe('Cutoff: đến 05/11/2026');
    expect(hasFilters(emptyFilters)).toBe(false);
    expect(hasFilters(f)).toBe(true);
  });

  it('treats only activated, unfinished sessions as frozen', () => {
    expect(['COUNTING', 'RECONCILING', 'PENDING_APPROVAL', 'APPROVED', 'IN_PROGRESS'].every(isFrozen)).toBe(true);
    expect(['PLANNED', 'COMPLETED', 'CANCELLED'].some(isFrozen)).toBe(false);
  });

  it('maps stocktake list rows for Excel export with warehouse names and Vietnamese status', () => {
    const mapped = mapStocktakeListExportRows(
      [{ id: 's1', documentNo: 'KK-1', workflowStatus: 'COUNTING', header: { warehouseId: 'w1', scopeLocationIds: ['l1', 'l2'] } }],
      id => `Kho ${id}`,
    );
    expect(mapped[0]).toMatchObject({
      documentNo: 'KK-1',
      warehouse: 'Kho w1',
      workflowStatus: 'Đang đếm (đóng băng)',
      locationCount: 2,
      frozen: true,
    });
  });
});
