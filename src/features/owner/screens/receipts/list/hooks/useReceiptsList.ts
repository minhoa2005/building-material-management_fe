import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCurrentUser, useCurrentRole } from '@shared/hooks';
import { goodsReceiptStore } from '@features/owner/goodsReceiptStore';
import { ownerStore } from '@features/owner/ownerStore';
import type {
  GoodsReceipt,
} from '@features/owner/goodsReceiptTypes';

export interface ReceiptsFilterState {
  supplierId: string;
  warehouseId: string;
  status: string;
  dateFrom: string;
  dateTo: string;
  createdBy: string;
}

export interface ActiveFilterTag {
  key: string;
  label: string;
  onRemove: () => void;
}

const DEFAULT_FILTERS: ReceiptsFilterState = {
  supplierId: 'all',
  warehouseId: 'all',
  status: 'all',
  dateFrom: '',
  dateTo: '',
  createdBy: '',
};

export function useReceiptsList() {
  const navigate = useNavigate();
  const currentRole = useCurrentRole();
  const currentUser = getCurrentUser();

  const isWarehouse = currentRole === 'warehouse';
  const isAccountant = currentRole === 'accountant';
  const isOwner = currentRole === 'owner';

  // Master data
  const warehouses = useMemo(() => ownerStore.getWarehouses(), []);
  const suppliers = useMemo(() => ownerStore.getSuppliers(), []);

  // Assigned warehouse for inventory staff
  const assignedWarehouseId = useMemo(() => {
    if (!isWarehouse) return undefined;
    return currentUser?.warehouseId || 'wh-01';
  }, [isWarehouse, currentUser]);

  const assignedWarehouseName = useMemo(() => {
    if (!assignedWarehouseId) return undefined;
    return warehouses.find((w) => w.id === assignedWarehouseId)?.name || 'Kho Hà Nội (Kho Tổng)';
  }, [assignedWarehouseId, warehouses]);

  // Receipts raw data
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const rawReceipts = useMemo(() => {
    return goodsReceiptStore.getReceipts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshTrigger]);

  // Scoped receipts: warehouse staff only sees their assigned warehouse
  const scopedReceipts = useMemo(() => {
    if (isWarehouse && assignedWarehouseId) {
      return rawReceipts.filter((r) => r.warehouseId === assignedWarehouseId);
    }
    return rawReceipts;
  }, [rawReceipts, isWarehouse, assignedWarehouseId]);

  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusTab, setStatusTab] = useState<string>('all');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const [appliedFilters, setAppliedFilters] = useState<ReceiptsFilterState>(() => ({
    ...DEFAULT_FILTERS,
    warehouseId: isWarehouse && assignedWarehouseId ? assignedWarehouseId : 'all',
  }));

  const [draftFilters, setDraftFilters] = useState<ReceiptsFilterState>(appliedFilters);

  // Status counts for quick tabs
  const tabCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: scopedReceipts.length,
      draft: 0,
      inspecting: 0,
      discrepancy_pending: 0,
      completed: 0,
      cancelled: 0,
    };
    for (const r of scopedReceipts) {
      if (counts[r.status] !== undefined) {
        counts[r.status] += 1;
      }
    }
    return counts;
  }, [scopedReceipts]);

  // KPI calculations
  const kpiStats = useMemo(() => {
    let inspecting = 0;
    let discrepancy = 0;
    let completed = 0;
    let totalReceived = 0;
    let totalPassed = 0;
    let totalDefect = 0;

    for (const r of scopedReceipts) {
      if (r.status === 'inspecting') inspecting += 1;
      if (r.status === 'discrepancy_pending') discrepancy += 1;
      if (r.status === 'completed') completed += 1;

      for (const item of r.items) {
        totalReceived += item.receivedBoxes || 0;
        totalPassed += item.passedBoxes || 0;
        totalDefect += item.defectBoxes || 0;
      }
    }

    return {
      totalReceipts: scopedReceipts.length,
      inspectingCount: inspecting,
      discrepancyCount: discrepancy,
      completedCount: completed,
      totalReceivedBoxes: totalReceived,
      totalPassedBoxes: totalPassed,
      totalDefectBoxes: totalDefect,
    };
  }, [scopedReceipts]);

  // Filtered receipts
  const filteredReceipts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return scopedReceipts.filter((r) => {
      // 1. Quick status tab
      if (statusTab !== 'all' && r.status !== statusTab) {
        return false;
      }

      // 2. Search query (mã phiếu, mã PO, số chứng từ NCC, NCC, người tạo)
      if (q) {
        const matchCode = r.code.toLowerCase().includes(q);
        const matchPo = r.purchaseOrderCode.toLowerCase().includes(q);
        const matchDoc = r.supplierDocumentNumber.toLowerCase().includes(q);
        const matchSup = r.supplierName.toLowerCase().includes(q);
        const matchCreator = r.createdBy.toLowerCase().includes(q);
        if (!matchCode && !matchPo && !matchDoc && !matchSup && !matchCreator) {
          return false;
        }
      }

      // 3. Advanced filters
      if (appliedFilters.supplierId !== 'all' && r.supplierId !== appliedFilters.supplierId) {
        return false;
      }

      if (!isWarehouse && appliedFilters.warehouseId !== 'all' && r.warehouseId !== appliedFilters.warehouseId) {
        return false;
      }

      if (appliedFilters.status !== 'all' && r.status !== appliedFilters.status) {
        return false;
      }

      if (appliedFilters.createdBy.trim()) {
        const creatorQuery = appliedFilters.createdBy.trim().toLowerCase();
        if (!r.createdBy.toLowerCase().includes(creatorQuery)) {
          return false;
        }
      }

      if (appliedFilters.dateFrom && r.receivedAt < appliedFilters.dateFrom) {
        return false;
      }

      if (appliedFilters.dateTo && r.receivedAt > appliedFilters.dateTo) {
        return false;
      }

      return true;
    });
  }, [scopedReceipts, searchQuery, statusTab, appliedFilters, isWarehouse]);

  // Active filter tags for quick removal
  const activeFilterTags = useMemo<ActiveFilterTag[]>(() => {
    const tags: ActiveFilterTag[] = [];

    if (appliedFilters.supplierId !== 'all') {
      const sup = suppliers.find((s) => s.id === appliedFilters.supplierId);
      tags.push({
        key: 'supplierId',
        label: `NCC: ${sup?.name || appliedFilters.supplierId}`,
        onRemove: () => setAppliedFilters((prev) => ({ ...prev, supplierId: 'all' })),
      });
    }

    if (!isWarehouse && appliedFilters.warehouseId !== 'all') {
      const wh = warehouses.find((w) => w.id === appliedFilters.warehouseId);
      tags.push({
        key: 'warehouseId',
        label: `Kho: ${wh?.name || appliedFilters.warehouseId}`,
        onRemove: () => setAppliedFilters((prev) => ({ ...prev, warehouseId: 'all' })),
      });
    }

    if (appliedFilters.status !== 'all') {
      const statusLabels: Record<string, string> = {
        draft: 'Nháp',
        inspecting: 'Đang kiểm hàng',
        discrepancy_pending: 'Chờ xử lý chênh lệch',
        completed: 'Hoàn tất',
        cancelled: 'Đã huỷ',
      };
      tags.push({
        key: 'status',
        label: `Trạng thái: ${statusLabels[appliedFilters.status] || appliedFilters.status}`,
        onRemove: () => setAppliedFilters((prev) => ({ ...prev, status: 'all' })),
      });
    }

    if (appliedFilters.createdBy.trim()) {
      tags.push({
        key: 'createdBy',
        label: `Người tạo: ${appliedFilters.createdBy}`,
        onRemove: () => setAppliedFilters((prev) => ({ ...prev, createdBy: '' })),
      });
    }

    if (appliedFilters.dateFrom || appliedFilters.dateTo) {
      tags.push({
        key: 'dateRange',
        label: `Ngày nhận: ${appliedFilters.dateFrom || '...'} → ${appliedFilters.dateTo || '...'}`,
        onRemove: () => setAppliedFilters((prev) => ({ ...prev, dateFrom: '', dateTo: '' })),
      });
    }

    return tags;
  }, [appliedFilters, suppliers, warehouses, isWarehouse]);

  const hasActiveAdvancedFilters = activeFilterTags.length > 0;

  const handleOpenDrawer = () => {
    setDraftFilters({ ...appliedFilters });
    setIsDrawerOpen(true);
  };

  const handleApplyDrawer = () => {
    setAppliedFilters({ ...draftFilters });
    setIsDrawerOpen(false);
  };

  const handleResetDrawer = () => {
    const initial: ReceiptsFilterState = {
      ...DEFAULT_FILTERS,
      warehouseId: isWarehouse && assignedWarehouseId ? assignedWarehouseId : 'all',
    };
    setDraftFilters(initial);
    setAppliedFilters(initial);
    setIsDrawerOpen(false);
  };

  const handleClearAllFilters = () => {
    setSearchQuery('');
    setStatusTab('all');
    handleResetDrawer();
  };

  const handleRefresh = () => {
    setRefreshTrigger((prev) => prev + 1);
  };

  // Start inspection action for warehouse
  const handleStartInspection = useCallback((receipt: GoodsReceipt) => {
    if (receipt.status === 'draft') {
      goodsReceiptStore.startInspection(
        receipt.id,
        currentUser?.name || 'Thủ kho',
      );
    }
    navigate(`/receipts/${receipt.id}`);
  }, [currentUser, navigate]);

  // Export CSV
  const handleExportCsv = useCallback(() => {
    if (filteredReceipts.length === 0) return;

    const headers = [
      'Mã phiếu',
      'Mã PO',
      'Nhà cung cấp',
      'Kho nhận',
      'Ngày nhận',
      'Số chứng từ NCC',
      'Người giao hàng',
      'Người tạo',
      'Trạng thái',
      'Số dòng hàng',
      'Tổng SL Đặt (hộp)',
      'Tổng Thực nhận (hộp)',
      'Tổng Thực nhận (m²)',
      'Tổng Đạt chuẩn (hộp)',
      'Tổng Đạt chuẩn (m²)',
      'Tổng Hàng lỗi (hộp)',
      'Tổng Hàng lỗi (m²)',
    ];

    const statusLabels: Record<string, string> = {
      draft: 'Nháp',
      inspecting: 'Đang kiểm hàng',
      discrepancy_pending: 'Chờ xử lý chênh lệch',
      completed: 'Hoàn tất',
      cancelled: 'Đã huỷ',
    };

    const rows = filteredReceipts.map((r) => {
      const expectedBoxes = r.items.reduce((s, i) => s + (i.expectedBoxes || 0), 0);
      const receivedBoxes = r.items.reduce((s, i) => s + (i.receivedBoxes || 0), 0);
      const receivedSqm = r.items.reduce((s, i) => s + (i.receivedSqm || 0), 0);
      const passedBoxes = r.items.reduce((s, i) => s + (i.passedBoxes || 0), 0);
      const passedSqm = r.items.reduce((s, i) => s + (i.passedSqm || 0), 0);
      const defectBoxes = r.items.reduce((s, i) => s + (i.defectBoxes || 0), 0);
      const defectSqm = r.items.reduce((s, i) => s + (i.defectSqm || 0), 0);

      return [
        r.code,
        r.purchaseOrderCode,
        `"${r.supplierName.replace(/"/g, '""')}"`,
        `"${r.warehouseName.replace(/"/g, '""')}"`,
        r.receivedAt,
        r.supplierDocumentNumber || '',
        `"${(r.deliveredBy || '').replace(/"/g, '""')}"`,
        `"${(r.createdBy || '').replace(/"/g, '""')}"`,
        `"${statusLabels[r.status] || r.status}"`,
        r.items.length,
        expectedBoxes,
        receivedBoxes,
        receivedSqm.toFixed(2),
        passedBoxes,
        passedSqm.toFixed(2),
        defectBoxes,
        defectSqm.toFixed(2),
      ];
    });

    const csvContent =
      '\uFEFF' +
      [headers.join(','), ...rows.map((row) => row.join(','))].join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `Danh_Sach_Phieu_Nhap_${new Date().toISOString().slice(0, 10)}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [filteredReceipts]);

  return {
    isWarehouse,
    isAccountant,
    isOwner,
    warehouses,
    suppliers,
    assignedWarehouseName,
    rawReceipts,
    scopedReceipts,
    filteredReceipts,
    searchQuery,
    setSearchQuery,
    statusTab,
    setStatusTab,
    tabCounts,
    kpiStats,
    isDrawerOpen,
    setIsDrawerOpen,
    draftFilters,
    setDraftFilters,
    activeFilterTags,
    hasActiveAdvancedFilters,
    handleOpenDrawer,
    handleApplyDrawer,
    handleResetDrawer,
    handleClearAllFilters,
    handleRefresh,
    handleStartInspection,
    handleExportCsv,
  };
}
