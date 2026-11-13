import { useState } from 'react';
import { useDebounce } from './useDebounce';
export type MovementQuery = { page: number; limit: number; q?: string; status?: string; warehouseId?: string; sourceWarehouseId?: string; destinationWarehouseId?: string; from?: string; to?: string; sortBy?: string; sortOrder?: 'asc' | 'desc' };
export type MovementSummary = { total: number; incomplete: number; completed: number; cancelled: number };
export type MovementListData<T> = { items: T[]; total: number; page: number; limit: number; summary?: MovementSummary; warehouses?: { id: string; code: string; name: string }[] };
export function useMovementFilters() {
  const [filters, setFilters] = useState({ q: '', status: '', warehouseId: '', sourceWarehouseId: '', destinationWarehouseId: '', from: '', to: '', sort: 'createdAt:desc', page: 1 });
  const debouncedQ = useDebounce(filters.q.trim(), 300);
  const effectiveQ = filters.q.trim() ? debouncedQ : '';
  const update = (values: Partial<typeof filters>) => setFilters(old => ({ ...old, ...values, page: values.page ?? 1 }));
  const reset = () => setFilters({ q: '', status: '', warehouseId: '', sourceWarehouseId: '', destinationWarehouseId: '', from: '', to: '', sort: 'createdAt:desc', page: 1 });
  const query: MovementQuery = { page: filters.page, limit: 20, sortBy: filters.sort.split(':')[0], sortOrder: filters.sort.endsWith(':asc') ? 'asc' : 'desc' };
  if (effectiveQ) query.q = effectiveQ;
  for (const key of ['status', 'warehouseId', 'sourceWarehouseId', 'destinationWarehouseId'] as const) if (filters[key]) query[key] = filters[key];
  // Whole calendar days in the store's timezone, including the final day.
  if (filters.from) query.from = new Date(filters.from + 'T00:00:00+07:00').toISOString();
  if (filters.to) query.to = new Date(filters.to + 'T23:59:59.999+07:00').toISOString();
  return { filters, update, reset, query, invalidDates: !!filters.from && !!filters.to && filters.from > filters.to };
}
