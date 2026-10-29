import { useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCurrentRole, getCurrentUser } from '@shared/hooks';
import { defectiveGoodStore } from '@features/defective-goods/defectiveGoodStore';
import { ownerStore } from '@shared/lib';
import type {
  DefectiveGood,
  DefectiveGoodStatus,
  DefectSourceType,
  DefectType,
  DefectResolution,
} from '@features/defective-goods/defectiveGoodTypes';
import {
  getDefectTypeLabel,
  getSourceTypeLabel,
  getResolutionLabel,
} from '../../detail/components/defectiveBadges';

export interface DefectiveGoodFilters {
  warehouseName: string;
  productSku: string;
  lotNumber: string;
  defectType: string;
  severity: string;
  sourceType: string;
  resolution: string;
  dateFrom: string;
  dateTo: string;
}

export const INITIAL_FILTERS: DefectiveGoodFilters = {
  warehouseName: 'all',
  productSku: '',
  lotNumber: '',
  defectType: 'all',
  severity: 'all',
  sourceType: 'all',
  resolution: 'all',
  dateFrom: '',
  dateTo: '',
};

export function useDefectiveGoodsList() {
  const navigate = useNavigate();
  const role = useCurrentRole();
  const currentUser = getCurrentUser();

  const isWarehouse = role === 'warehouse';
  const isOwner = role === 'owner' || role === 'admin';
  const assignedWarehouse = ownerStore
    .getWarehouses()
    .find((w) => w.id === currentUser?.warehouseId);
  const assignedWarehouseName = assignedWarehouse?.name || 'Kho Hà Nội (Kho Tổng)';

  // Search & Status tabs
  const [searchQuery, setSearchQuery] = useState('');
  const [quickStatusTab, setQuickStatusTab] = useState<'all' | DefectiveGoodStatus>('all');

  // Advanced Filters
  const [appliedFilters, setAppliedFilters] = useState<DefectiveGoodFilters>(() => ({
    ...INITIAL_FILTERS,
    warehouseName: isWarehouse ? assignedWarehouseName : 'all',
  }));
  const [draftFilters, setDraftFilters] = useState<DefectiveGoodFilters>(() => ({
    ...INITIAL_FILTERS,
    warehouseName: isWarehouse ? assignedWarehouseName : 'all',
  }));
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Reload trigger
  const [reloadKey, setReloadKey] = useState(0);

  // Raw data from store
  const allGoods = useMemo(() => {
    void reloadKey;
    return defectiveGoodStore.getDefectiveGoods();
  }, [reloadKey]);

  // Warehouses list for dropdown
  const warehouses = useMemo(() => {
    return ownerStore.getWarehouses();
  }, []);

  // Filtered goods
  const filteredGoods = useMemo(() => {
    return allGoods.filter((item) => {
      // 1. Warehouse scoping
      if (isWarehouse) {
        if (item.warehouseName !== assignedWarehouseName) return false;
      } else if (appliedFilters.warehouseName !== 'all') {
        if (item.warehouseName !== appliedFilters.warehouseName) return false;
      }

      // 2. Status quick tab
      if (quickStatusTab !== 'all' && item.status !== quickStatusTab) {
        return false;
      }

      // 3. Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchCode = item.code.toLowerCase().includes(q);
        const matchSku = item.productSku.toLowerCase().includes(q);
        const matchProd = item.productName.toLowerCase().includes(q);
        const matchLot = item.lotNumber.toLowerCase().includes(q);
        const matchLoc = item.locationCode.toLowerCase().includes(q);
        const matchDoc = item.sourceDocCode.toLowerCase().includes(q);
        const matchSup = item.supplierName.toLowerCase().includes(q);
        const matchInsp = item.inspectorName.toLowerCase().includes(q);
        if (
          !matchCode &&
          !matchSku &&
          !matchProd &&
          !matchLot &&
          !matchLoc &&
          !matchDoc &&
          !matchSup &&
          !matchInsp
        ) {
          return false;
        }
      }

      // 4. Advanced filters
      if (appliedFilters.productSku.trim()) {
        const pQ = appliedFilters.productSku.toLowerCase().trim();
        if (
          !item.productSku.toLowerCase().includes(pQ) &&
          !item.productName.toLowerCase().includes(pQ)
        ) {
          return false;
        }
      }

      if (appliedFilters.lotNumber.trim()) {
        if (!item.lotNumber.toLowerCase().includes(appliedFilters.lotNumber.toLowerCase().trim())) {
          return false;
        }
      }

      if (appliedFilters.defectType !== 'all') {
        if (item.defectType !== appliedFilters.defectType) return false;
      }

      if (appliedFilters.severity !== 'all') {
        if (item.defectSeverity !== appliedFilters.severity) return false;
      }

      if (appliedFilters.sourceType !== 'all') {
        if (item.sourceType !== appliedFilters.sourceType) return false;
      }

      if (appliedFilters.resolution !== 'all') {
        if (item.resolution !== appliedFilters.resolution) return false;
      }

      // 5. Date range
      if (appliedFilters.dateFrom) {
        if (item.detectedAt < appliedFilters.dateFrom) return false;
      }
      if (appliedFilters.dateTo) {
        if (item.detectedAt > appliedFilters.dateTo + ' 23:59') return false;
      }

      return true;
    });
  }, [allGoods, isWarehouse, assignedWarehouseName, appliedFilters, quickStatusTab, searchQuery]);

  // Overall statistics for KPI strip
  const kpiStats = useMemo(() => {
    // Scope stats to warehouse if warehouse role
    const scopedList = isWarehouse
      ? allGoods.filter((g) => g.warehouseName === assignedWarehouseName)
      : allGoods;

    let totalBoxes = 0;
    let totalSqm = 0;
    let totalLossValue = 0;
    let pendingCount = 0;
    let processingCount = 0;
    let resolvedCount = 0;

    for (const item of scopedList) {
      totalBoxes += item.boxes;
      totalSqm += item.sqm;
      totalLossValue += item.estimatedLossValue;
      if (item.status === 'pending') pendingCount++;
      else if (item.status === 'processing') processingCount++;
      else if (item.status === 'resolved') resolvedCount++;
    }

    return {
      totalCount: scopedList.length,
      totalBoxes,
      totalSqm: Math.round(totalSqm * 100) / 100,
      totalLossValue,
      unresolvedCount: pendingCount + processingCount,
      pendingCount,
      processingCount,
      resolvedCount,
    };
  }, [allGoods, isWarehouse, assignedWarehouseName]);

  // Active filter tags for the UI
  const activeFilterTags = useMemo(() => {
    const tags: { key: string; label: string; onRemove: () => void }[] = [];

    if (!isWarehouse && appliedFilters.warehouseName !== 'all') {
      tags.push({
        key: 'warehouse',
        label: `Kho: ${appliedFilters.warehouseName}`,
        onRemove: () => {
          setAppliedFilters((p) => ({ ...p, warehouseName: 'all' }));
          setDraftFilters((p) => ({ ...p, warehouseName: 'all' }));
        },
      });
    }

    if (appliedFilters.productSku.trim()) {
      tags.push({
        key: 'product',
        label: `Sản phẩm: ${appliedFilters.productSku}`,
        onRemove: () => {
          setAppliedFilters((p) => ({ ...p, productSku: '' }));
          setDraftFilters((p) => ({ ...p, productSku: '' }));
        },
      });
    }

    if (appliedFilters.lotNumber.trim()) {
      tags.push({
        key: 'lot',
        label: `Lô: ${appliedFilters.lotNumber}`,
        onRemove: () => {
          setAppliedFilters((p) => ({ ...p, lotNumber: '' }));
          setDraftFilters((p) => ({ ...p, lotNumber: '' }));
        },
      });
    }

    if (appliedFilters.defectType !== 'all') {
      tags.push({
        key: 'defectType',
        label: `Loại lỗi: ${getDefectTypeLabel(appliedFilters.defectType as DefectType)}`,
        onRemove: () => {
          setAppliedFilters((p) => ({ ...p, defectType: 'all' }));
          setDraftFilters((p) => ({ ...p, defectType: 'all' }));
        },
      });
    }

    if (appliedFilters.severity !== 'all') {
      const sevLabel =
        appliedFilters.severity === 'critical'
          ? 'Hỏng hoàn toàn'
          : appliedFilters.severity === 'major'
          ? 'Nặng'
          : 'Nhẹ';
      tags.push({
        key: 'severity',
        label: `Mức độ: ${sevLabel}`,
        onRemove: () => {
          setAppliedFilters((p) => ({ ...p, severity: 'all' }));
          setDraftFilters((p) => ({ ...p, severity: 'all' }));
        },
      });
    }

    if (appliedFilters.sourceType !== 'all') {
      tags.push({
        key: 'sourceType',
        label: `Nguồn: ${getSourceTypeLabel(appliedFilters.sourceType as DefectSourceType)}`,
        onRemove: () => {
          setAppliedFilters((p) => ({ ...p, sourceType: 'all' }));
          setDraftFilters((p) => ({ ...p, sourceType: 'all' }));
        },
      });
    }

    if (appliedFilters.resolution !== 'all') {
      tags.push({
        key: 'resolution',
        label: `Hướng xử lý: ${getResolutionLabel(appliedFilters.resolution as DefectResolution)}`,
        onRemove: () => {
          setAppliedFilters((p) => ({ ...p, resolution: 'all' }));
          setDraftFilters((p) => ({ ...p, resolution: 'all' }));
        },
      });
    }

    if (appliedFilters.dateFrom || appliedFilters.dateTo) {
      tags.push({
        key: 'dateRange',
        label: `Ngày: ${appliedFilters.dateFrom || '...'} → ${appliedFilters.dateTo || '...'}`,
        onRemove: () => {
          setAppliedFilters((p) => ({ ...p, dateFrom: '', dateTo: '' }));
          setDraftFilters((p) => ({ ...p, dateFrom: '', dateTo: '' }));
        },
      });
    }

    return tags;
  }, [appliedFilters, isWarehouse]);

  const hasActiveAdvancedFilters = activeFilterTags.length > 0;

  // Handlers
  const handleOpenDrawer = useCallback(() => {
    setDraftFilters({ ...appliedFilters });
    setIsDrawerOpen(true);
  }, [appliedFilters]);

  const handleApplyDrawer = useCallback(() => {
    setAppliedFilters({ ...draftFilters });
    setIsDrawerOpen(false);
  }, [draftFilters]);

  const handleResetDrawer = useCallback(() => {
    const reset = {
      ...INITIAL_FILTERS,
      warehouseName: isWarehouse ? assignedWarehouseName : 'all',
    };
    setDraftFilters(reset);
    setAppliedFilters(reset);
    setIsDrawerOpen(false);
  }, [isWarehouse, assignedWarehouseName]);

  const handleClearAllFilters = useCallback(() => {
    const reset = {
      ...INITIAL_FILTERS,
      warehouseName: isWarehouse ? assignedWarehouseName : 'all',
    };
    setSearchQuery('');
    setQuickStatusTab('all');
    setAppliedFilters(reset);
    setDraftFilters(reset);
  }, [isWarehouse, assignedWarehouseName]);

  const handleRefresh = useCallback(() => {
    setReloadKey((k) => k + 1);
  }, []);

  const handleRowClick = useCallback(
    (record: DefectiveGood) => {
      navigate(`/defective-goods/${record.id}`);
    },
    [navigate],
  );

  const handleExportCsv = useCallback(() => {
    const headers = [
      'Mã biên bản',
      'Ngày phát hiện',
      'Mã SKU',
      'Tên sản phẩm',
      'Số lô',
      'Tone',
      'Calibre',
      'Kho hàng',
      'Vị trí',
      'Số hộp',
      'Số m2',
      'Giá trị ước tính (VND)',
      'Loại lỗi',
      'Mức độ',
      'Nguồn phát sinh',
      'Số chứng từ gốc',
      'Hướng xử lý',
      'Trạng thái',
      'Người kiểm định',
    ];

    const rows = filteredGoods.map((item) => [
      item.code,
      item.detectedAt,
      item.productSku,
      `"${item.productName.replace(/"/g, '""')}"`,
      item.lotNumber,
      item.colorTone,
      item.calibre,
      item.warehouseName,
      item.locationCode,
      item.boxes,
      item.sqm,
      item.estimatedLossValue,
      getDefectTypeLabel(item.defectType),
      item.defectSeverity,
      getSourceTypeLabel(item.sourceType),
      item.sourceDocCode,
      getResolutionLabel(item.resolution),
      item.status,
      item.inspectorName,
    ]);

    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `danh-sach-hang-loi-${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [filteredGoods]);

  return {
    role,
    isWarehouse,
    isOwner,
    assignedWarehouseName,
    warehouses,
    searchQuery,
    setSearchQuery,
    quickStatusTab,
    setQuickStatusTab,
    appliedFilters,
    draftFilters,
    setDraftFilters,
    isDrawerOpen,
    setIsDrawerOpen,
    filteredGoods,
    kpiStats,
    activeFilterTags,
    hasActiveAdvancedFilters,
    handleOpenDrawer,
    handleApplyDrawer,
    handleResetDrawer,
    handleClearAllFilters,
    handleRefresh,
    handleRowClick,
    handleExportCsv,
  };
}


