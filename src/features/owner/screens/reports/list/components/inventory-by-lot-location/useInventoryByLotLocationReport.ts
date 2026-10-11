import { useCallback, useMemo, useState } from 'react';
import { getCurrentUser, useCurrentRole } from '@shared/hooks';
import { inventoryStore } from '@features/owner/inventoryStore';
import { ownerStore } from '@features/owner/ownerStore';
import type {
  InventoryByLotLocationFilterParams,
  InventoryByLotLocationMetrics,
  LocationGroup,
  LotGroup,
} from './types';

const STORAGE_KEY = 'tile_erp_report_inv_by_lot_location_filters';

export const DEFAULT_REPORT_FILTERS: InventoryByLotLocationFilterParams = {
  snapshotDate: new Date().toISOString().slice(0, 10),
  warehouseId: 'all',
  locationQuery: '',
  productId: 'all',
  colorTone: 'all',
  status: 'all',
  onlyOddLots: false,
  groupBy: 'location',
};

function getSavedFilters(): Partial<InventoryByLotLocationFilterParams> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // Ignore parse error
  }
  return {};
}

function saveFilters(filters: InventoryByLotLocationFilterParams): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filters));
  } catch {
    // Ignore storage quota error
  }
}

export function useInventoryByLotLocationReport() {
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
  const [filters, setFiltersState] = useState<InventoryByLotLocationFilterParams>(() => {
    const saved = getSavedFilters();
    return {
      ...DEFAULT_REPORT_FILTERS,
      ...saved,
      warehouseId: isWarehouse && assignedWarehouseId ? assignedWarehouseId : saved.warehouseId || 'all',
      snapshotDate: saved.snapshotDate || new Date().toISOString().slice(0, 10),
    };
  });

  const setFilters = useCallback((updates: Partial<InventoryByLotLocationFilterParams> | ((prev: InventoryByLotLocationFilterParams) => InventoryByLotLocationFilterParams)) => {
    setFiltersState((prev) => {
      const next = typeof updates === 'function' ? updates(prev) : { ...prev, ...updates };
      saveFilters(next);
      return next;
    });
  }, []);

  const handleResetFilters = useCallback(() => {
    const resetValues: InventoryByLotLocationFilterParams = {
      ...DEFAULT_REPORT_FILTERS,
      warehouseId: isWarehouse && assignedWarehouseId ? assignedWarehouseId : 'all',
      snapshotDate: new Date().toISOString().slice(0, 10),
    };
    setFiltersState(resetValues);
    saveFilters(resetValues);
  }, [isWarehouse, assignedWarehouseId]);

  // All inventory balances
  const allBalances = useMemo(() => {
    return inventoryStore.getBalances();
  }, []);

  // Distinct products and color tones for filter dropdowns
  const availableProducts = useMemo(() => {
    const map = new Map<string, { id: string; name: string; sku: string }>();
    for (const b of allBalances) {
      if (!map.has(b.productId)) {
        map.set(b.productId, { id: b.productId, name: b.productName, sku: b.productSku });
      }
    }
    return Array.from(map.values());
  }, [allBalances]);

  const availableColorTones = useMemo(() => {
    const set = new Set<string>();
    for (const b of allBalances) {
      if (b.colorTone) set.add(b.colorTone);
    }
    return Array.from(set).sort();
  }, [allBalances]);

  // Filtered inventory balances
  const filteredBalances = useMemo(() => {
    const locQ = filters.locationQuery.trim().toLowerCase();

    return allBalances.filter((b) => {
      // 1. Role / Warehouse scoping
      if (isWarehouse && assignedWarehouseId) {
        if (b.warehouseId !== assignedWarehouseId) return false;
      } else if (filters.warehouseId !== 'all') {
        if (b.warehouseId !== filters.warehouseId) return false;
      }

      // 2. Location / Zone search
      if (locQ) {
        const matchCode = b.locationCode.toLowerCase().includes(locQ);
        const matchName = b.locationName.toLowerCase().includes(locQ);
        if (!matchCode && !matchName) return false;
      }

      // 3. Product filter
      if (filters.productId !== 'all' && b.productId !== filters.productId) {
        return false;
      }

      // 4. Color tone filter
      if (filters.colorTone !== 'all' && b.colorTone !== filters.colorTone) {
        return false;
      }

      // 5. Stock status filter
      if (filters.status !== 'all' && b.status !== filters.status) {
        return false;
      }

      // 6. Only odd lots (lô lẻ: < 30 hộp hoặc có viên lẻ hoặc cờ isOddLot)
      if (filters.onlyOddLots) {
        const isOdd = b.isOddLot || b.boxes < 30 || (b.oddPieces && b.oddPieces > 0);
        if (!isOdd) return false;
      }

      return true;
    });
  }, [allBalances, filters, isWarehouse, assignedWarehouseId]);

  // Overall metrics
  const metrics = useMemo<InventoryByLotLocationMetrics>(() => {
    let totalBoxes = 0;
    let totalSqm = 0;
    let totalValue = 0;
    let oddLotsCount = 0;
    let agingOver90Count = 0;

    const uniqueLots = new Set<string>();
    const uniqueLocations = new Set<string>();

    const statusCounts = {
      available: { boxes: 0, sqm: 0, value: 0 },
      reserved: { boxes: 0, sqm: 0, value: 0 },
      pending: { boxes: 0, sqm: 0, value: 0 },
      damaged: { boxes: 0, sqm: 0, value: 0 },
    };

    for (const b of filteredBalances) {
      totalBoxes += b.boxes || 0;
      totalSqm += b.sqm || 0;
      totalValue += b.totalValue || 0;

      if (b.lotNumber) uniqueLots.add(b.lotNumber);
      if (b.locationCode) uniqueLocations.add(b.locationCode);

      if (b.isOddLot || (b.boxes < 30) || (b.oddPieces && b.oddPieces > 0)) {
        oddLotsCount += 1;
      }

      if ((b.agingDays || 0) > 90) {
        agingOver90Count += 1;
      }

      const st = b.status as keyof typeof statusCounts;
      if (statusCounts[st]) {
        statusCounts[st].boxes += b.boxes || 0;
        statusCounts[st].sqm += b.sqm || 0;
        statusCounts[st].value += b.totalValue || 0;
      }
    }

    return {
      totalBoxes,
      totalSqm: Number(totalSqm.toFixed(2)),
      totalValue,
      totalLotsCount: uniqueLots.size,
      totalLocationsCount: uniqueLocations.size,
      oddLotsCount,
      agingOver90Count,
      statusCounts,
    };
  }, [filteredBalances]);

  // Grouped by Location
  const locationGroups = useMemo<LocationGroup[]>(() => {
    if (filters.groupBy !== 'location') return [];

    const map = new Map<string, LocationGroup>();
    for (const b of filteredBalances) {
      const key = `${b.warehouseId}__${b.locationCode}`;
      let group = map.get(key);
      if (!group) {
        group = {
          locationKey: key,
          locationCode: b.locationCode,
          locationName: b.locationName,
          warehouseName: b.warehouseName,
          totalBoxes: 0,
          totalSqm: 0,
          totalValue: 0,
          itemCount: 0,
          items: [],
        };
        map.set(key, group);
      }
      group.totalBoxes += b.boxes || 0;
      group.totalSqm = Number((group.totalSqm + (b.sqm || 0)).toFixed(2));
      group.totalValue += b.totalValue || 0;
      group.itemCount += 1;
      group.items.push(b);
    }

    return Array.from(map.values()).sort((a, b) => a.locationCode.localeCompare(b.locationCode));
  }, [filteredBalances, filters.groupBy]);

  // Grouped by Lot
  const lotGroups = useMemo<LotGroup[]>(() => {
    if (filters.groupBy !== 'lot') return [];

    const map = new Map<string, LotGroup>();
    for (const b of filteredBalances) {
      const key = `${b.productId}__${b.lotNumber}`;
      let group = map.get(key);
      if (!group) {
        group = {
          lotKey: key,
          lotId: b.lotId,
          lotNumber: b.lotNumber,
          productName: b.productName,
          productSku: b.productSku,
          colorTone: b.colorTone,
          calibre: b.calibre,
          warehouseName: b.warehouseName,
          totalBoxes: 0,
          totalSqm: 0,
          totalValue: 0,
          locationsCount: 0,
          items: [],
        };
        map.set(key, group);
      }
      group.totalBoxes += b.boxes || 0;
      group.totalSqm = Number((group.totalSqm + (b.sqm || 0)).toFixed(2));
      group.totalValue += b.totalValue || 0;
      group.locationsCount += 1;
      group.items.push(b);
    }

    return Array.from(map.values()).sort((a, b) => a.lotNumber.localeCompare(b.lotNumber));
  }, [filteredBalances, filters.groupBy]);

  return {
    isWarehouse,
    assignedWarehouseName,
    warehouses,
    availableProducts,
    availableColorTones,
    filters,
    setFilters,
    handleResetFilters,
    filteredBalances,
    metrics,
    locationGroups,
    lotGroups,
  };
}
