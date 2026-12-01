import { describe, expect, it } from 'vitest';
import { buildListParams, emptyFilters, filterTags, hasFilters, removeFilter } from '@features/adjustments/list/liveFilters';

const names = { warehouse: (id: string) => `W:${id}`, location: (id: string) => `L:${id}` };

describe('resolution request list filters', () => {
  it('sends only the supplied filters and trims the stocktake number', () => {
    expect(buildListParams(1, '', emptyFilters)).toEqual({ page: 1 });
    const f = { ...emptyFilters, stocktakeNo: ' KK-1 ', lotId: 'lot1', lotLabel: 'Lô A', status: 'PENDING_APPROVAL', locationId: 'loc1', warehouseId: 'wh1' };
    expect(buildListParams(2, 'YC', f)).toEqual({ page: 2, q: 'YC', warehouseId: 'wh1', stocktakeId: 'KK-1', lotId: 'lot1', locationId: 'loc1', status: 'PENDING_APPROVAL' });
    expect(hasFilters(f)).toBe(true);
    expect(hasFilters({ ...emptyFilters, lotLabel: 'orphan' })).toBe(false);
  });

  it('labels every active filter and removes one without touching the others', () => {
    const f = { ...emptyFilters, lotId: 'lot1', lotLabel: 'Lô A', status: 'APPROVED', warehouseId: 'wh1' };
    expect(filterTags(f, names).map(t => t.label)).toEqual(['Kho: W:wh1', 'Lô: Lô A', 'Trạng thái: Đã duyệt']);
    expect(removeFilter(f, 'lotId')).toEqual({ ...f, lotId: '', lotLabel: '' });
    expect(removeFilter(f, 'status').warehouseId).toBe('wh1');
  });
});
