import { useCallback, useMemo, useState } from 'react';
import { message } from '@shared/ui';
import { getCurrentUser } from '@shared/hooks';
import { downloadTableWorkbook } from '@shared/lib/excel';
import { ownerStore } from '@shared/lib';
import { issueRequestStore } from '@features/issue-requests/issueRequestStore';
import type { IssueRequest } from '@features/issue-requests/issueRequestTypes';
import { isWarehouseMatch } from '../../step/hooks/useIssueRequestCreate';

export interface IssueRequestsFilterState {
  status: string;
  warehouseId: string;
  priority: string;
  fromDate: string;
  toDate: string;
  fromDeliveryDate: string;
  toDeliveryDate: string;
}

const DEFAULT_FILTERS: IssueRequestsFilterState = {
  status: 'all',
  warehouseId: 'all',
  priority: 'all',
  fromDate: '',
  toDate: '',
  fromDeliveryDate: '',
  toDeliveryDate: '',
};

export const useIssueRequestsList = () => {
  const currentUser = getCurrentUser();
  const isWarehouse = currentUser?.role === 'warehouse';
  const isSales = currentUser?.role === 'sales';

  // Master warehouses
  const warehouses = useMemo(() => ownerStore.getWarehouses(), []);

  // Reload trigger
  const [reloadKey, setReloadKey] = useState(0);
  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);

  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState<IssueRequestsFilterState>(DEFAULT_FILTERS);
  const [draftFilters, setDraftFilters] = useState<IssueRequestsFilterState>(DEFAULT_FILTERS);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [onlyMyRequests, setOnlyMyRequests] = useState<boolean>(() => isSales);

  // Quick status tab
  const [quickStatusTab, setQuickStatusTab] = useState<string>('all');

  // Cancel dialog state
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [selectedRequestToCancel, setSelectedRequestToCancel] = useState<IssueRequest | null>(null);

  // Raw data from store
  const allRequests = useMemo(() => {
    return issueRequestStore.getIssueRequests();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  // Assigned warehouse for warehouse role
  const assignedWarehouse = useMemo(() => {
    if (!isWarehouse) return undefined;
    const userWarehouse =
      (currentUser as { warehouseName?: string })?.warehouseName ||
      'Kho Hà Nội (Kho Tổng)';
    return warehouses.find((w) => isWarehouseMatch(w.name, userWarehouse)) || warehouses[0];
  }, [isWarehouse, currentUser, warehouses]);

  // Filtered requests
  const filteredRequests = useMemo(() => {
    return allRequests
      .filter((req) => {
        // Warehouse rule: only assigned warehouse, never show draft
        if (isWarehouse) {
          if (!isWarehouseMatch(req.warehouseName, assignedWarehouse?.name)) {
            return false;
          }
          if (req.status === 'draft') {
            return false;
          }
        }

        // Sales rule: only my requests toggle
        if (isSales && onlyMyRequests && currentUser?.name) {
          const userName = currentUser.name.toLowerCase();
          const createdBy = req.createdBy.toLowerCase();
          if (!createdBy.includes(userName)) {
            return false;
          }
        }

        // Quick status tab
        if (quickStatusTab !== 'all' && req.status !== quickStatusTab) {
          return false;
        }

        // Advanced filter status
        if (filters.status !== 'all' && req.status !== filters.status) {
          return false;
        }

        // Advanced filter warehouse
        if (filters.warehouseId !== 'all' && req.warehouseId !== filters.warehouseId) {
          return false;
        }

        // Priority filter
        if (filters.priority !== 'all' && req.priority !== filters.priority) {
          return false;
        }

        // Date range filters
        if (filters.fromDate && req.createdAt.substring(0, 10) < filters.fromDate) {
          return false;
        }
        if (filters.toDate && req.createdAt.substring(0, 10) > filters.toDate) {
          return false;
        }
        if (filters.fromDeliveryDate && req.deliveryDate < filters.fromDeliveryDate) {
          return false;
        }
        if (filters.toDeliveryDate && req.deliveryDate > filters.toDeliveryDate) {
          return false;
        }

        // Text search query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const matchCode = req.code.toLowerCase().includes(q);
          const matchCustomer = req.customerName.toLowerCase().includes(q);
          const matchPhone = req.customerPhone.includes(q);
          const matchAddress = req.deliveryAddress.toLowerCase().includes(q);
          const matchSku = req.items.some((it) => it.productSku.toLowerCase().includes(q));
          if (!matchCode && !matchCustomer && !matchPhone && !matchAddress && !matchSku) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        // Warehouse rule: Gấp first, then deliveryDate ascending
        if (isWarehouse) {
          if (a.priority === 'urgent' && b.priority !== 'urgent') return -1;
          if (a.priority !== 'urgent' && b.priority === 'urgent') return 1;
          return a.deliveryDate.localeCompare(b.deliveryDate);
        }

        // Sales / Owner: createdAt descending
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [
    allRequests,
    isWarehouse,
    assignedWarehouse,
    isSales,
    onlyMyRequests,
    currentUser,
    quickStatusTab,
    filters,
    searchQuery,
  ]);

  // Compute active filters tags
  const activeFilterTags = useMemo(() => {
    const tags: { key: string; label: string; onRemove: () => void }[] = [];

    if (filters.status !== 'all') {
      const statusLabels: Record<string, string> = {
        draft: 'Nháp',
        pending: 'Chờ xuất kho',
        picking: 'Đang soạn hàng',
        dispatched: 'Đã xuất kho',
        delivered: 'Đã giao',
        cancelled: 'Đã huỷ',
      };
      tags.push({
        key: 'status',
        label: `Trạng thái: ${statusLabels[filters.status] || filters.status}`,
        onRemove: () => setFilters((prev) => ({ ...prev, status: 'all' })),
      });
    }

    if (filters.warehouseId !== 'all') {
      const wh = warehouses.find((w) => w.id === filters.warehouseId);
      tags.push({
        key: 'warehouse',
        label: `Kho: ${wh?.name || filters.warehouseId}`,
        onRemove: () => setFilters((prev) => ({ ...prev, warehouseId: 'all' })),
      });
    }

    if (filters.priority !== 'all') {
      tags.push({
        key: 'priority',
        label: `Ưu tiên: ${filters.priority === 'urgent' ? 'Gấp' : 'Bình thường'}`,
        onRemove: () => setFilters((prev) => ({ ...prev, priority: 'all' })),
      });
    }

    if (filters.fromDate || filters.toDate) {
      tags.push({
        key: 'dateRange',
        label: `Ngày tạo: ${filters.fromDate || '...'} → ${filters.toDate || '...'}`,
        onRemove: () => setFilters((prev) => ({ ...prev, fromDate: '', toDate: '' })),
      });
    }

    if (filters.fromDeliveryDate || filters.toDeliveryDate) {
      tags.push({
        key: 'deliveryDateRange',
        label: `Ngày giao: ${filters.fromDeliveryDate || '...'} → ${filters.toDeliveryDate || '...'}`,
        onRemove: () => setFilters((prev) => ({ ...prev, fromDeliveryDate: '', toDeliveryDate: '' })),
      });
    }

    return tags;
  }, [filters, warehouses]);

  // Drawer handlers
  const handleOpenDrawer = useCallback(() => {
    setDraftFilters(filters);
    setIsDrawerOpen(true);
  }, [filters]);

  const handleApplyDrawer = useCallback(() => {
    setFilters(draftFilters);
    setIsDrawerOpen(false);
  }, [draftFilters]);

  const handleResetDrawer = useCallback(() => {
    setDraftFilters(DEFAULT_FILTERS);
    setFilters(DEFAULT_FILTERS);
    setIsDrawerOpen(false);
  }, []);

  // Claim picking for warehouse role
  const handleClaimPicking = useCallback(
    (requestId: string) => {
      const updated = issueRequestStore.claimPicking(requestId);
      if (updated) {
        message.success(`Đã tiếp nhận soạn hàng cho phiếu ${updated.code}!`);
        refresh();
      }
    },
    [refresh],
  );

  // Open cancel dialog
  const handleOpenCancelDialog = useCallback((req: IssueRequest) => {
    setSelectedRequestToCancel(req);
    setCancelModalOpen(true);
  }, []);

  // Confirm cancel request
  const handleConfirmCancel = useCallback(
    (reason: string) => {
      if (!selectedRequestToCancel) return;
      const updated = issueRequestStore.cancelIssueRequest(
        selectedRequestToCancel.id,
        reason,
      );
      if (updated) {
        message.success(`Đã huỷ yêu cầu xuất kho ${updated.code}!`);
        setCancelModalOpen(false);
        setSelectedRequestToCancel(null);
        refresh();
      }
    },
    [selectedRequestToCancel, refresh],
  );

  // Export the full filtered list to an Excel workbook
  const handleExportExcel = useCallback(async () => {
    if (filteredRequests.length === 0) {
      message.warning('Không có dữ liệu yêu cầu xuất kho để xuất file!');
      return;
    }

    const headers = [
      'Mã Yêu Cầu',
      'Ngày Yêu Cầu',
      'Khách Hàng',
      'Số Điện Thoại',
      'Địa Chỉ Giao',
      'Kho Xuất',
      'Ngày Giao',
      'Mức Ưu Tiên',
      'Hình Thức Nhận',
      'Số Dòng',
      'Tổng Hộp',
      'Tổng m²',
      'Tổng Tải Trọng (kg)',
      'Tổng Giá Trị (VNĐ)',
      'Trạng Thái',
      'Người Tạo',
      'Người Soạn Hàng',
    ];

    const rows = filteredRequests.map((r) => [
      r.code,
      r.createdAt,
      r.customerName,
      r.customerPhone,
      r.deliveryAddress,
      r.warehouseName,
      r.deliveryDate,
      r.priority === 'urgent' ? 'Gấp' : 'Bình thường',
      r.deliveryMethod === 'delivery' ? 'Giao tận nơi' : 'Khách tự lấy',
      r.items.length,
      r.totalBoxes,
      r.totalSqm,
      r.totalWeightKg,
      r.totalAmount,
      r.status,
      r.createdBy,
      r.pickerName || '',
    ]);

    try {
      await downloadTableWorkbook('Yeu cau xuat kho', headers, rows);
      message.success(`Đã xuất ${filteredRequests.length} yêu cầu xuất kho thành công!`);
    } catch {
      message.error('Không thể xuất Excel. Vui lòng thử lại.');
    }
  }, [filteredRequests]);

  // Overall KPI counts
  const kpiCounts = useMemo(() => {
    const list = isWarehouse
      ? allRequests.filter((r) => isWarehouseMatch(r.warehouseName, assignedWarehouse?.name) && r.status !== 'draft')
      : allRequests;

    return {
      total: list.length,
      pending: list.filter((r) => r.status === 'pending').length,
      picking: list.filter((r) => r.status === 'picking').length,
      dispatched: list.filter((r) => r.status === 'dispatched').length,
      delivered: list.filter((r) => r.status === 'delivered').length,
      draft: list.filter((r) => r.status === 'draft').length,
    };
  }, [allRequests, isWarehouse, assignedWarehouse]);

  return {
    currentUser,
    isWarehouse,
    isSales,
    warehouses,
    assignedWarehouse,
    searchQuery,
    setSearchQuery,
    filters,
    draftFilters,
    setDraftFilters,
    isDrawerOpen,
    setIsDrawerOpen,
    onlyMyRequests,
    setOnlyMyRequests,
    quickStatusTab,
    setQuickStatusTab,
    activeFilterTags,
    filteredRequests,
    kpiCounts,
    cancelModalOpen,
    setCancelModalOpen,
    selectedRequestToCancel,
    handleOpenDrawer,
    handleApplyDrawer,
    handleResetDrawer,
    handleClaimPicking,
    handleOpenCancelDialog,
    handleConfirmCancel,
    handleExportExcel,
  };
};

