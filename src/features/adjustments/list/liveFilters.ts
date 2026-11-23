import { planStatusLabels } from '@features/stocktakes';
import type { ResolutionListParams } from '../resolutionApi';

/** Drawer filters. Empty string means "not set". `lotLabel` only labels the removable tag. */
export type AdjustmentFilters = {
  warehouseId: string;
  stocktakeNo: string;
  lotId: string;
  lotLabel: string;
  locationId: string;
  status: string;
};

export const emptyFilters: AdjustmentFilters = { warehouseId: '', stocktakeNo: '', lotId: '', lotLabel: '', locationId: '', status: '' };

export const statusOptions = Object.entries(planStatusLabels).map(([value, label]) => ({ value, label }));

export const hasFilters = (f: AdjustmentFilters) => Boolean(f.warehouseId || f.stocktakeNo || f.lotId || f.locationId || f.status);

export function buildListParams(page: number, search: string, f: AdjustmentFilters): ResolutionListParams {
  return {
    page,
    ...(search && { q: search }),
    ...(f.warehouseId && { warehouseId: f.warehouseId }),
    ...(f.stocktakeNo.trim() && { stocktakeId: f.stocktakeNo.trim() }),
    ...(f.lotId && { lotId: f.lotId }),
    ...(f.locationId && { locationId: f.locationId }),
    ...(f.status && { status: f.status }),
  };
}

export type FilterTagKey = 'warehouseId' | 'stocktakeNo' | 'lotId' | 'locationId' | 'status';
export type FilterTag = { key: FilterTagKey; label: string };

type Names = { warehouse: (id: string) => string; location: (id: string) => string };

export function filterTags(f: AdjustmentFilters, names: Names): FilterTag[] {
  const tags: FilterTag[] = [];
  if (f.warehouseId) tags.push({ key: 'warehouseId', label: `Kho: ${names.warehouse(f.warehouseId)}` });
  if (f.stocktakeNo.trim()) tags.push({ key: 'stocktakeNo', label: `Phiếu kiểm kê: ${f.stocktakeNo.trim()}` });
  if (f.lotId) tags.push({ key: 'lotId', label: `Lô: ${f.lotLabel || f.lotId}` });
  if (f.locationId) tags.push({ key: 'locationId', label: `Vị trí: ${names.location(f.locationId)}` });
  if (f.status) tags.push({ key: 'status', label: `Trạng thái: ${planStatusLabels[f.status] ?? f.status}` });
  return tags;
}

export function removeFilter(f: AdjustmentFilters, key: FilterTagKey): AdjustmentFilters {
  return key === 'lotId' ? { ...f, lotId: '', lotLabel: '' } : { ...f, [key]: '' };
}
