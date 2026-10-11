import { useCallback, useMemo, useState } from 'react';
import { getCurrentUser, useCurrentRole } from '@shared/hooks';
import { ownerStore } from '@features/owner/ownerStore';
import type {
  StocktakeAdjustmentFilterParams,
  StocktakeAdjustmentMetrics,
  StocktakeReportRow,
} from './types';

const STORAGE_KEY = 'tile_erp_report_stocktake_adjustment_filters';

export const DEFAULT_STOCKTAKE_FILTERS: StocktakeAdjustmentFilterParams = {
  dateFrom: '2026-01-01',
  dateTo: '2026-12-31',
  warehouseId: 'all',
  stocktakeId: 'all',
  reason: 'all',
};

function getSavedFilters(): Partial<StocktakeAdjustmentFilterParams> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Ignore parse error
  }
  return {};
}

function saveFilters(filters: StocktakeAdjustmentFilterParams): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filters));
  } catch {
    // Ignore storage quota error
  }
}

export function useStocktakeAdjustmentReport() {
  const role = useCurrentRole();
  const currentUser = getCurrentUser();
  const isWarehouse = role === 'warehouse';

  const warehouses = useMemo(() => ownerStore.getWarehouses(), []);
  const assignedWarehouseId = useMemo(() => {
    if (!isWarehouse) return undefined;
    return currentUser?.warehouseId || 'wh-01';
  }, [isWarehouse, currentUser]);

  const assignedWarehouseName = useMemo(() => {
    if (!assignedWarehouseId) return undefined;
    return warehouses.find((w) => w.id === assignedWarehouseId)?.name || 'Kho Hà Nội (Kho Tổng)';
  }, [assignedWarehouseId, warehouses]);

  // Initial filter state merging saved preferences and role constraints
  const [filters, setFiltersState] = useState<StocktakeAdjustmentFilterParams>(() => {
    const saved = getSavedFilters();
    return {
      ...DEFAULT_STOCKTAKE_FILTERS,
      ...saved,
      warehouseId: isWarehouse && assignedWarehouseId ? assignedWarehouseId : saved.warehouseId || 'all',
    };
  });

  const setFilters = useCallback(
    (updates: Partial<StocktakeAdjustmentFilterParams> | ((prev: StocktakeAdjustmentFilterParams) => StocktakeAdjustmentFilterParams)) => {
      setFiltersState((prev) => {
        const next = typeof updates === 'function' ? updates(prev) : { ...prev, ...updates };
        saveFilters(next);
        return next;
      });
    },
    [],
  );

  const handleResetFilters = useCallback(() => {
    const resetValues: StocktakeAdjustmentFilterParams = {
      ...DEFAULT_STOCKTAKE_FILTERS,
      warehouseId: isWarehouse && assignedWarehouseId ? assignedWarehouseId : 'all',
    };
    setFiltersState(resetValues);
    saveFilters(resetValues);
  }, [isWarehouse, assignedWarehouseId]);

  // All stocktake audits
  const allStocktakes = useMemo(() => {
    return ownerStore.getStocktakes();
  }, []);

  // Available stocktake audit options for dropdown
  const availableStocktakes = useMemo(() => {
    return allStocktakes.map((st) => ({
      id: st.id,
      code: st.code,
      title: st.title,
    }));
  }, [allStocktakes]);

  // Available reason options from discrepancy items
  const availableReasons = useMemo(() => {
    const reasonSet = new Set<string>();
    for (const st of allStocktakes) {
      if (st.items) {
        for (const item of st.items) {
          if (item.defectReason) {
            reasonSet.add(item.defectReason.trim());
          }
        }
      }
    }
    return Array.from(reasonSet);
  }, [allStocktakes]);

  // Transform and filter stocktakes into table rows
  const reportRows = useMemo<StocktakeReportRow[]>(() => {
    return allStocktakes
      .map((st) => {
        const items = st.items || [];
        let increaseBoxes = 0;
        let increaseSqm = 0;
        let decreaseBoxes = 0;
        let decreaseSqm = 0;

        const reasonCounts = new Map<string, number>();

        for (const item of items) {
          if (item.diffBoxes > 0) {
            increaseBoxes += item.diffBoxes;
            increaseSqm += item.diffSqm || 0;
          } else if (item.diffBoxes < 0) {
            decreaseBoxes += Math.abs(item.diffBoxes);
            decreaseSqm += Math.abs(item.diffSqm || 0);
          }

          if (item.defectReason) {
            const r = item.defectReason.trim();
            reasonCounts.set(r, (reasonCounts.get(r) || 0) + 1);
          }
        }

        let primaryReason = 'Khớp hoàn toàn';
        let maxCount = 0;
        reasonCounts.forEach((count, reason) => {
          if (count > maxCount) {
            maxCount = count;
            primaryReason = reason;
          }
        });

        // Normalize date from cutOffTime or countStartDate (format DD/MM/YYYY)
        const dateRaw = (st.countStartDate || st.cutOffTime || '').split(' ')[0] || '';
        // Convert DD/MM/YYYY to YYYY-MM-DD for date comparison
        const parts = dateRaw.split('/');
        const isoDate =
          parts.length === 3
            ? `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`
            : dateRaw;

        return {
          id: st.id,
          code: st.code,
          title: st.title,
          warehouseName: st.warehouseName,
          date: dateRaw,
          isoDate,
          totalLines: st.totalLines || items.length,
          discrepancyLinesCount: st.discrepancyLinesCount ?? items.filter((i) => i.diffBoxes !== 0).length,
          accuracyRatePercent: st.accuracyRatePercent ?? 100,
          increaseBoxes,
          increaseSqm: Number(increaseSqm.toFixed(2)),
          decreaseBoxes,
          decreaseSqm: Number(decreaseSqm.toFixed(2)),
          totalDiffValue: st.totalDiffValue ?? 0,
          primaryReason,
          adjustmentCode: st.adjustmentCode,
          items,
        };
      })
      .filter((row) => {
        // Warehouse scoping
        if (isWarehouse && assignedWarehouseName) {
          if (!row.warehouseName.includes(assignedWarehouseName) && !assignedWarehouseName.includes(row.warehouseName)) {
            return false;
          }
        } else if (filters.warehouseId !== 'all') {
          const wh = warehouses.find((w) => w.id === filters.warehouseId);
          if (wh && !row.warehouseName.includes(wh.name) && !wh.name.includes(row.warehouseName)) {
            return false;
          }
        }

        // Specific stocktake
        if (filters.stocktakeId !== 'all' && row.id !== filters.stocktakeId && row.code !== filters.stocktakeId) {
          return false;
        }

        // Date range
        if (filters.dateFrom && row.isoDate < filters.dateFrom) {
          return false;
        }
        if (filters.dateTo && row.isoDate > filters.dateTo) {
          return false;
        }

        // Reason filter
        if (filters.reason !== 'all') {
          const matchReason =
            row.primaryReason.toLowerCase().includes(filters.reason.toLowerCase()) ||
            row.items.some((i) => (i.defectReason || '').toLowerCase().includes(filters.reason.toLowerCase()));
          if (!matchReason) return false;
        }

        return true;
      });
  }, [allStocktakes, filters, isWarehouse, assignedWarehouseName, warehouses]);

  // Aggregate metrics
  const metrics = useMemo<StocktakeAdjustmentMetrics>(() => {
    let totalLinesCount = 0;
    let totalDiscrepancyLinesCount = 0;
    let totalIncreaseBoxes = 0;
    let totalDecreaseBoxes = 0;
    let totalNetDiffValue = 0;
    let sumAccuracy = 0;

    for (const r of reportRows) {
      totalLinesCount += r.totalLines;
      totalDiscrepancyLinesCount += r.discrepancyLinesCount;
      totalIncreaseBoxes += r.increaseBoxes;
      totalDecreaseBoxes += r.decreaseBoxes;
      totalNetDiffValue += r.totalDiffValue;
      sumAccuracy += r.accuracyRatePercent;
    }

    const avgAccuracyPercent =
      reportRows.length > 0 ? Number((sumAccuracy / reportRows.length).toFixed(1)) : 100;

    return {
      totalStocktakes: reportRows.length,
      avgAccuracyPercent,
      totalLinesCount,
      totalDiscrepancyLinesCount,
      totalIncreaseBoxes,
      totalDecreaseBoxes,
      totalNetDiffValue,
    };
  }, [reportRows]);

  return {
    isWarehouse,
    assignedWarehouseName,
    warehouses,
    availableStocktakes,
    availableReasons,
    filters,
    setFilters,
    handleResetFilters,
    reportRows,
    metrics,
  };
}
