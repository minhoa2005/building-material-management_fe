import type { ExportRow } from '@shared/lib/excel';
import type { StocktakeListParams } from '../api';
import { stocktakeStatusLabels } from '../model';

/** Drawer filters. Empty string means "not set"; dates are `YYYY-MM-DD` from native date inputs. */
export type StocktakeListFilters = {
  warehouseId: string;
  locationId: string;
  status: string;
  cutoffFrom: string;
  cutoffTo: string;
};

export const emptyFilters: StocktakeListFilters = { warehouseId: '', locationId: '', status: '', cutoffFrom: '', cutoffTo: '' };

export const statusOptions = Object.entries(stocktakeStatusLabels).map(([value, label]) => ({ value, label }));

/** Sessions whose scope locations are locked (activated and not yet completed or cancelled). */
const FROZEN_STATUSES = new Set(['COUNTING', 'RECONCILING', 'PENDING_APPROVAL', 'APPROVED', 'IN_PROGRESS']);
export const isFrozen = (status: string) => FROZEN_STATUSES.has(status);

/** Maps raw stocktake list rows from `GET /stocktakes` to readable Vietnamese labels for Excel export. */
export function mapStocktakeListExportRows(rows: ExportRow[], warehouseLabel: (id: string) => string): ExportRow[] {
  return rows.map(row => {
    const header = (row.header ?? {}) as { warehouseId?: string; scopeLocationIds?: string[]; plannedAt?: unknown; cutoffAt?: unknown; reason?: unknown };
    const status = String(row.workflowStatus ?? '');
    return {
      documentNo: row.documentNo,
      workflowStatus: stocktakeStatusLabels[status] ?? status,
      warehouse: header.warehouseId ? warehouseLabel(header.warehouseId) : '—',
      locationCount: header.scopeLocationIds?.length ?? 0,
      frozen: isFrozen(status),
      plannedAt: header.plannedAt,
      cutoffAt: header.cutoffAt,
      reason: header.reason,
      createdAt: row.createdAt,
      note: row.note,
    };
  });
}

export const cutoffRangeError = (f: Pick<StocktakeListFilters, 'cutoffFrom' | 'cutoffTo'>) =>
  f.cutoffFrom && f.cutoffTo && f.cutoffFrom > f.cutoffTo ? 'Ngày bắt đầu cutoff phải trước hoặc bằng ngày kết thúc.' : '';

export const hasFilters = (f: StocktakeListFilters) => Object.values(f).some(Boolean);

const startOfDayIso = (date: string) => new Date(`${date}T00:00:00`).toISOString();
const endOfDayIso = (date: string) => new Date(`${date}T23:59:59.999`).toISOString();

export function buildListParams(page: number, search: string, f: StocktakeListFilters): StocktakeListParams {
  return {
    page,
    ...(search && { q: search }),
    ...(f.warehouseId && { warehouseId: f.warehouseId }),
    ...(f.locationId && { locationId: f.locationId }),
    ...(f.status && { status: f.status }),
    ...(f.cutoffFrom && { from: startOfDayIso(f.cutoffFrom) }),
    ...(f.cutoffTo && { to: endOfDayIso(f.cutoffTo) }),
  };
}

export type FilterTagKey = 'warehouseId' | 'locationId' | 'status' | 'cutoff';
export type FilterTag = { key: FilterTagKey; label: string };

const vnDate = (date: string) => date.split('-').reverse().join('/');

export function filterTags(f: StocktakeListFilters, names: { warehouse: (id: string) => string; location: (id: string) => string }): FilterTag[] {
  const tags: FilterTag[] = [];
  if (f.warehouseId) tags.push({ key: 'warehouseId', label: `Kho: ${names.warehouse(f.warehouseId)}` });
  if (f.locationId) tags.push({ key: 'locationId', label: `Phạm vi: ${names.location(f.locationId)}` });
  if (f.status) tags.push({ key: 'status', label: `Trạng thái: ${stocktakeStatusLabels[f.status] ?? f.status}` });
  if (f.cutoffFrom || f.cutoffTo) {
    const range = f.cutoffFrom && f.cutoffTo ? `${vnDate(f.cutoffFrom)} – ${vnDate(f.cutoffTo)}` : f.cutoffFrom ? `từ ${vnDate(f.cutoffFrom)}` : `đến ${vnDate(f.cutoffTo)}`;
    tags.push({ key: 'cutoff', label: `Cutoff: ${range}` });
  }
  return tags;
}

export function removeFilter(f: StocktakeListFilters, key: FilterTagKey): StocktakeListFilters {
  if (key === 'cutoff') return { ...f, cutoffFrom: '', cutoffTo: '' };
  // The scope location belongs to the chosen warehouse, so dropping the warehouse keeps it valid anyway.
  return { ...f, [key]: '' };
}
