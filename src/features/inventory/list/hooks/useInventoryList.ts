import { useCallback, useMemo, useState } from 'react';
import { getCurrentUser, useCurrentRole } from '@shared/hooks';
import { message } from '@shared/ui';

import { inventoryStore } from '@features/inventory/inventoryStore';
import type {
  ChangeStockStatusInput,
  InventoryBalance,
  InventoryFilterOptions,
  InventoryViewMode,
} from '@features/inventory/inventoryTypes';
import { ownerStore } from '@shared/lib';

export interface InventoryDraftFilters extends InventoryFilterOptions {
  warehouseName: string;
  productSku: string;
  nominalSize: string;
  lotNumber: string;
  colorTone: string;
  locationCode: string;
  status: string;
  onlyPositiveQty: boolean;
  onlyOddLot: boolean;
  onlyBelowMinStock: boolean;
  onlyAgingLongerThanThreshold: boolean;
  minLotArea?: number;
  viewMode: InventoryViewMode;
}

export function useInventoryList() {
  const role = useCurrentRole();
  const currentUser = getCurrentUser();

  const isWarehouse = role === 'warehouse';
  const isAccountant = role === 'accountant';
  const isSales = role === 'sales';
  const isOwner = role === 'owner' || role === 'admin';

  const warehouses = useMemo(() => ownerStore.getWarehouses(), []);
  const salesPolicy = useMemo(() => ownerStore.getSalesPolicy(), []);

  const assignedWarehouse = useMemo(() => {
    if (!currentUser?.warehouseId) return undefined;
    return warehouses.find((w) => w.id === currentUser.warehouseId);
  }, [warehouses, currentUser]);

  const assignedWarehouseName = assignedWarehouse?.name || 'Kho Hà Nội (Kho Tổng)';

  const initialFilters: InventoryDraftFilters = useMemo(
    () => ({
      warehouseName: isWarehouse ? assignedWarehouseName : 'all',
      productSku: '',
      nominalSize: '',
      lotNumber: '',
      colorTone: '',
      locationCode: '',
      status: isSales ? 'available' : 'all',
      search: '',
      onlyPositiveQty: true,
      onlyOddLot: false,
      onlyBelowMinStock: false,
      onlyAgingLongerThanThreshold: false,
      minLotArea: undefined,
      viewMode: 'by_product',
    }),
    [isWarehouse, assignedWarehouseName, isSales],
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [activeStatusTab, setActiveStatusTab] = useState<string>(
    isSales ? 'available' : 'all',
  );
  const [viewMode, setViewMode] = useState<InventoryViewMode>('by_product');
  const [appliedFilters, setAppliedFilters] = useState<InventoryDraftFilters>(initialFilters);
  const [draftFilters, setDraftFilters] = useState<InventoryDraftFilters>(initialFilters);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  // Modals / Drawers state
  const [selectedBalanceForDetail, setSelectedBalanceForDetail] =
    useState<InventoryBalance | null>(null);
  const [selectedBalanceForStatusChange, setSelectedBalanceForStatusChange] =
    useState<InventoryBalance | null>(null);

  // Filter balances
  const filteredBalances = useMemo(() => {
    void reloadKey;

    const effectiveWarehouse = isWarehouse
      ? assignedWarehouseName
      : appliedFilters.warehouseName;

    const effectiveStatus =
      activeStatusTab !== 'all' ? activeStatusTab : appliedFilters.status;

    return inventoryStore.getBalances(
      {
        ...appliedFilters,
        warehouseName: effectiveWarehouse,
        status: effectiveStatus,
        search: searchQuery,
      },
      role,
    );
  }, [
    reloadKey,
    isWarehouse,
    assignedWarehouseName,
    appliedFilters,
    activeStatusTab,
    searchQuery,
    role,
  ]);

  // KPI Statistics
  const kpiStats = useMemo(() => {
    let totalBoxes = 0;
    let totalSqm = 0;
    let availableBoxes = 0;
    let availableSqm = 0;
    let reservedBoxes = 0;
    let reservedSqm = 0;
    let pendingBoxes = 0;
    let damagedBoxes = 0;
    let totalStockValue = 0;

    for (const b of filteredBalances) {
      totalBoxes += b.boxes;
      totalSqm += b.sqm;
      totalStockValue += b.totalValue;

      if (b.status === 'available') {
        availableBoxes += b.boxes;
        availableSqm += b.sqm;
      } else if (b.status === 'reserved') {
        reservedBoxes += b.boxes;
        reservedSqm += b.sqm;
      } else if (b.status === 'pending') {
        pendingBoxes += b.boxes;
      } else if (b.status === 'damaged') {
        damagedBoxes += b.boxes;
      }
    }

    return {
      totalCount: filteredBalances.length,
      totalBoxes,
      totalSqm: Number(totalSqm.toFixed(2)),
      availableBoxes,
      availableSqm: Number(availableSqm.toFixed(2)),
      reservedBoxes,
      reservedSqm: Number(reservedSqm.toFixed(2)),
      pendingBoxes,
      damagedBoxes,
      totalStockValue,
    };
  }, [filteredBalances]);

  // Handlers for Drawer
  const handleOpenDrawer = useCallback(() => {
    setDraftFilters(appliedFilters);
    setIsDrawerOpen(true);
  }, [appliedFilters]);

  const handleApplyDrawer = useCallback(() => {
    setAppliedFilters(draftFilters);
    setIsDrawerOpen(false);
  }, [draftFilters]);

  const handleResetDrawer = useCallback(() => {
    setDraftFilters(initialFilters);
    setAppliedFilters(initialFilters);
    setIsDrawerOpen(false);
  }, [initialFilters]);

  const handleClearAllFilters = useCallback(() => {
    setSearchQuery('');
    setActiveStatusTab(isSales ? 'available' : 'all');
    setAppliedFilters(initialFilters);
    setDraftFilters(initialFilters);
  }, [initialFilters, isSales]);

  const handleRefresh = useCallback(() => {
    setReloadKey((prev) => prev + 1);
  }, []);

  // Status change confirm (UC-49)
  const handleStatusChangeConfirm = useCallback(
    (input: ChangeStockStatusInput) => {
      try {
        inventoryStore.changeStatus(input);
        message.success(
          `Đã chuyển thành công ${input.quantityBoxes} hộp sang trạng thái "${
            input.targetStatus === 'available'
              ? 'Khả dụng'
              : input.targetStatus === 'pending'
                ? 'Chờ xử lý'
                : 'Hư hỏng'
          }".`,
        );
        setSelectedBalanceForStatusChange(null);
        setReloadKey((prev) => prev + 1);
      } catch (err) {
        message.error((err as Error).message || 'Không thể chuyển trạng thái tồn kho.');
      }
    },
    [],
  );

  // Active filter tags for display under search bar
  const activeFilterTags = useMemo(() => {
    const tags: Array<{ key: string; label: string; onRemove: () => void }> = [];

    if (!isWarehouse && appliedFilters.warehouseName && appliedFilters.warehouseName !== 'all') {
      tags.push({
        key: 'warehouse',
        label: `Kho: ${appliedFilters.warehouseName}`,
        onRemove: () =>
          setAppliedFilters((prev) => ({ ...prev, warehouseName: 'all' })),
      });
    }

    if (appliedFilters.productSku) {
      tags.push({
        key: 'productSku',
        label: `SKU/Sản phẩm: ${appliedFilters.productSku}`,
        onRemove: () =>
          setAppliedFilters((prev) => ({ ...prev, productSku: '' })),
      });
    }

    if (appliedFilters.nominalSize) {
      tags.push({
        key: 'nominalSize',
        label: `Kích thước: ${appliedFilters.nominalSize}`,
        onRemove: () =>
          setAppliedFilters((prev) => ({ ...prev, nominalSize: '' })),
      });
    }

    if (appliedFilters.lotNumber) {
      tags.push({
        key: 'lotNumber',
        label: `Lô: ${appliedFilters.lotNumber}`,
        onRemove: () =>
          setAppliedFilters((prev) => ({ ...prev, lotNumber: '' })),
      });
    }

    if (appliedFilters.colorTone) {
      tags.push({
        key: 'colorTone',
        label: `Tone: ${appliedFilters.colorTone}`,
        onRemove: () =>
          setAppliedFilters((prev) => ({ ...prev, colorTone: '' })),
      });
    }

    if (appliedFilters.locationCode) {
      tags.push({
        key: 'locationCode',
        label: `Vị trí: ${appliedFilters.locationCode}`,
        onRemove: () =>
          setAppliedFilters((prev) => ({ ...prev, locationCode: '' })),
      });
    }

    if (!appliedFilters.onlyPositiveQty) {
      tags.push({
        key: 'zeroQty',
        label: 'Bao gồm SL = 0',
        onRemove: () =>
          setAppliedFilters((prev) => ({ ...prev, onlyPositiveQty: true })),
      });
    }

    if (appliedFilters.onlyOddLot) {
      tags.push({
        key: 'onlyOddLot',
        label: 'Chỉ lô lẻ',
        onRemove: () =>
          setAppliedFilters((prev) => ({ ...prev, onlyOddLot: false })),
      });
    }

    if (appliedFilters.onlyBelowMinStock) {
      tags.push({
        key: 'onlyBelowMinStock',
        label: 'Dưới mức tồn tối thiểu',
        onRemove: () =>
          setAppliedFilters((prev) => ({ ...prev, onlyBelowMinStock: false })),
      });
    }

    if (appliedFilters.onlyAgingLongerThanThreshold) {
      tags.push({
        key: 'aging',
        label: `Tồn > ${salesPolicy.agingInventoryThresholdDays || 180} ngày`,
        onRemove: () =>
          setAppliedFilters((prev) => ({
            ...prev,
            onlyAgingLongerThanThreshold: false,
          })),
      });
    }

    if (appliedFilters.minLotArea && appliedFilters.minLotArea > 0) {
      tags.push({
        key: 'minLotArea',
        label: `Lô ≥ ${appliedFilters.minLotArea} m²`,
        onRemove: () =>
          setAppliedFilters((prev) => ({ ...prev, minLotArea: undefined })),
      });
    }

    return tags;
  }, [appliedFilters, isWarehouse, salesPolicy]);

  const hasActiveAdvancedFilters = activeFilterTags.length > 0;

  // Export CSV
  const handleExportCsv = useCallback(() => {
    if (filteredBalances.length === 0) return;

    const headers = [
      'Mã SKU',
      'Tên sản phẩm',
      'Kích thước',
      'Phẩm cấp',
      'Số lô',
      'Tone màu',
      'Calibre',
      'Kho',
      'Vị trí',
      'Trạng thái',
      'Số hộp',
      'Viên lẻ',
      'Diện tích (m²)',
      'Tuổi kho (ngày)',
      ...(isAccountant || isOwner
        ? ['Giá vốn (đ/m²)', 'Tổng giá trị tồn (đ)']
        : []),
      'Cập nhật lần cuối',
    ];

    const rows = filteredBalances.map((b) => [
      b.productSku,
      `"${b.productName.replace(/"/g, '""')}"`,
      b.nominalSize,
      b.grade,
      b.lotNumber,
      b.colorTone,
      b.calibre,
      `"${b.warehouseName.replace(/"/g, '""')}"`,
      b.locationCode,
      b.status === 'available'
        ? 'Khả dụng'
        : b.status === 'reserved'
          ? 'Giữ chỗ'
          : b.status === 'pending'
            ? 'Chờ xử lý'
            : 'Hư hỏng',
      b.boxes,
      b.oddPieces,
      b.sqm,
      b.agingDays,
      ...(isAccountant || isOwner ? [b.unitCost, b.totalValue] : []),
      `"${b.lastUpdatedAt}"`,
    ]);

    const csvContent =
      '\uFEFF' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `Bao_Cao_Ton_Kho_${new Date().toISOString().slice(0, 10)}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [filteredBalances, isAccountant, isOwner]);

  return {
    role,
    isWarehouse,
    isAccountant,
    isSales,
    isOwner,
    assignedWarehouseName,
    warehouses,
    salesPolicy,
    searchQuery,
    setSearchQuery,
    activeStatusTab,
    setActiveStatusTab,
    viewMode,
    setViewMode,
    appliedFilters,
    draftFilters,
    setDraftFilters,
    isDrawerOpen,
    setIsDrawerOpen,
    filteredBalances,
    kpiStats,
    activeFilterTags,
    hasActiveAdvancedFilters,
    handleOpenDrawer,
    handleApplyDrawer,
    handleResetDrawer,
    handleClearAllFilters,
    handleRefresh,
    handleExportCsv,
    selectedBalanceForDetail,
    setSelectedBalanceForDetail,
    selectedBalanceForStatusChange,
    setSelectedBalanceForStatusChange,
    handleStatusChangeConfirm,
  };
}


