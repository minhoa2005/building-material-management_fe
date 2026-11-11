import { useCallback, useMemo, useState } from 'react';
import { getCurrentUser, useCurrentRole } from '@shared/hooks';

import { movementStore } from '@features/inventory/movementStore';
import type { MovementDocType } from '@features/inventory/movementTypes';
import { ownerStore } from '@shared/lib';

export interface MovementListFilters {
  warehouseName: string;
  productSku: string;
  lotNumber: string;
  locationCode: string;
  docType: string;
  dateFrom: string;
  dateTo: string;
  actor: string;
}

export function getInitialDateRange(): { dateFrom: string; dateTo: string } {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - 90);
  const toYmd = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  return {
    dateFrom: toYmd(start),
    dateTo: toYmd(end),
  };
}

export function useInventoryMovementsList() {
  const role = useCurrentRole();
  const currentUser = getCurrentUser();
  const isWarehouse = role === 'warehouse';

  const warehouses = useMemo(() => ownerStore.getWarehouses(), []);
  const assignedWarehouse = useMemo(() => {
    if (!currentUser?.warehouseId) return undefined;
    return warehouses.find((w) => w.id === currentUser.warehouseId);
  }, [warehouses, currentUser]);

  const assignedWarehouseName = assignedWarehouse?.name || 'Kho Hà Nội (Kho Tổng)';

  const initialDates = useMemo(() => getInitialDateRange(), []);

  const initialFilters: MovementListFilters = useMemo(
    () => ({
      warehouseName: isWarehouse ? assignedWarehouseName : 'all',
      productSku: '',
      lotNumber: '',
      locationCode: '',
      docType: 'all',
      dateFrom: initialDates.dateFrom,
      dateTo: initialDates.dateTo,
      actor: '',
    }),
    [isWarehouse, assignedWarehouseName, initialDates],
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [quickDocTypeTab, setQuickDocTypeTab] = useState<'all' | MovementDocType>('all');
  const [appliedFilters, setAppliedFilters] = useState<MovementListFilters>(initialFilters);
  const [draftFilters, setDraftFilters] = useState<MovementListFilters>(initialFilters);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  // Filter movements
  const filteredMovements = useMemo(() => {
    void reloadKey;
    const effectiveWarehouse = isWarehouse
      ? assignedWarehouseName
      : appliedFilters.warehouseName;

    const effectiveDocType =
      quickDocTypeTab !== 'all'
        ? quickDocTypeTab
        : appliedFilters.docType;

    return movementStore.getMovements({
      warehouseName: effectiveWarehouse,
      docType: effectiveDocType,
      search: searchQuery,
      productSku: appliedFilters.productSku,
      lotNumber: appliedFilters.lotNumber,
      locationCode: appliedFilters.locationCode,
      actor: appliedFilters.actor,
      dateFrom: appliedFilters.dateFrom,
      dateTo: appliedFilters.dateTo,
    });
  }, [
    reloadKey,
    isWarehouse,
    assignedWarehouseName,
    appliedFilters,
    quickDocTypeTab,
    searchQuery,
  ]);

  // KPI Statistics
  const kpiStats = useMemo(() => {
    let totalInBoxes = 0;
    let totalInSqm = 0;
    let totalOutBoxes = 0;
    let totalOutSqm = 0;
    let netValueImpact = 0;

    for (const m of filteredMovements) {
      totalInBoxes += m.qtyInBoxes;
      totalInSqm += m.qtyInSqm;
      totalOutBoxes += m.qtyOutBoxes;
      totalOutSqm += m.qtyOutSqm;
      netValueImpact += m.totalValueImpact;
    }

    return {
      totalCount: filteredMovements.length,
      totalInBoxes,
      totalInSqm: Number(totalInSqm.toFixed(2)),
      totalOutBoxes,
      totalOutSqm: Number(totalOutSqm.toFixed(2)),
      netValueImpact,
    };
  }, [filteredMovements]);

  // Drawer handlers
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
    setQuickDocTypeTab('all');
    setAppliedFilters(initialFilters);
    setDraftFilters(initialFilters);
  }, [initialFilters]);

  const handleRefresh = useCallback(() => {
    setReloadKey((prev) => prev + 1);
  }, []);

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
        label: `Sản phẩm: ${appliedFilters.productSku}`,
        onRemove: () =>
          setAppliedFilters((prev) => ({ ...prev, productSku: '' })),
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

    if (appliedFilters.locationCode) {
      tags.push({
        key: 'locationCode',
        label: `Vị trí: ${appliedFilters.locationCode}`,
        onRemove: () =>
          setAppliedFilters((prev) => ({ ...prev, locationCode: '' })),
      });
    }

    if (quickDocTypeTab === 'all' && appliedFilters.docType && appliedFilters.docType !== 'all') {
      tags.push({
        key: 'docType',
        label: `Loại: ${appliedFilters.docType}`,
        onRemove: () =>
          setAppliedFilters((prev) => ({ ...prev, docType: 'all' })),
      });
    }

    if (appliedFilters.actor) {
      tags.push({
        key: 'actor',
        label: `Người thực hiện: ${appliedFilters.actor}`,
        onRemove: () =>
          setAppliedFilters((prev) => ({ ...prev, actor: '' })),
      });
    }

    // Date range tag
    if (appliedFilters.dateFrom || appliedFilters.dateTo) {
      tags.push({
        key: 'dateRange',
        label: `Khoảng ngày: ${appliedFilters.dateFrom || '...'} → ${appliedFilters.dateTo || '...'}`,
        onRemove: () =>
          setAppliedFilters((prev) => ({
            ...prev,
            dateFrom: initialDates.dateFrom,
            dateTo: initialDates.dateTo,
          })),
      });
    }

    return tags;
  }, [appliedFilters, isWarehouse, quickDocTypeTab, initialDates]);

  const hasActiveAdvancedFilters = activeFilterTags.length > 0;

  // Export CSV
  const handleExportCsv = useCallback(() => {
    if (filteredMovements.length === 0) return;

    const headers = [
      'Mã biến động',
      'Thời gian',
      'Loại chứng từ',
      'Mã chứng từ',
      'Tên sản phẩm',
      'Mã SKU',
      'Số lô',
      'Tone',
      'Calibre',
      'Kho',
      'Từ vị trí',
      'Đến vị trí',
      'SL Nhập (hộp)',
      'SL Nhập (m²)',
      'SL Xuất (hộp)',
      'SL Xuất (m²)',
      'Tồn sau (hộp)',
      'Tồn sau (m²)',
      'Giá vốn (đ/m²)',
      'Giá trị biến động (đ)',
      'Trạng thái trước',
      'Trạng thái sau',
      'Người thực hiện',
      'Ghi chú',
    ];

    const rows = filteredMovements.map((m) => [
      m.code,
      m.timestamp,
      m.docType,
      m.docCode,
      `"${m.productName.replace(/"/g, '""')}"`,
      m.productSku,
      m.lotNumber,
      m.colorTone,
      m.calibre,
      `"${m.warehouseName.replace(/"/g, '""')}"`,
      m.fromLocationCode || '',
      m.toLocationCode || '',
      m.qtyInBoxes,
      m.qtyInSqm,
      m.qtyOutBoxes,
      m.qtyOutSqm,
      m.balanceAfterBoxes,
      m.balanceAfterSqm,
      m.unitCost,
      m.totalValueImpact,
      m.statusBefore,
      m.statusAfter,
      `"${m.actor.replace(/"/g, '""')}"`,
      `"${(m.notes || '').replace(/"/g, '""')}"`,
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
      `Bien_Dong_Ton_Kho_${new Date().toISOString().slice(0, 10)}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [filteredMovements]);

  return {
    isWarehouse,
    assignedWarehouseName,
    warehouses,
    searchQuery,
    setSearchQuery,
    quickDocTypeTab,
    setQuickDocTypeTab,
    appliedFilters,
    draftFilters,
    setDraftFilters,
    isDrawerOpen,
    setIsDrawerOpen,
    filteredMovements,
    kpiStats,
    activeFilterTags,
    hasActiveAdvancedFilters,
    handleOpenDrawer,
    handleApplyDrawer,
    handleResetDrawer,
    handleClearAllFilters,
    handleRefresh,
    handleExportCsv,
  };
}


