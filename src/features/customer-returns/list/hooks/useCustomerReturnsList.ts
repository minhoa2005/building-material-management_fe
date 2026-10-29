import { useCallback, useMemo, useState } from 'react';
import { getCurrentUser, useCurrentRole } from '@shared/hooks';
import {
  type CustomerReturn,
  type CustomerReturnReason,
  type CustomerReturnCondition,
  CUSTOMER_RETURN_REASON_LABELS,
  CUSTOMER_RETURN_CONDITION_LABELS,
  CUSTOMER_RETURN_STATUS_META,
} from '@features/customer-returns/customerReturnTypes';
import { customerReturnStore } from '@features/customer-returns/customerReturnStore';
import { ownerStore } from '@shared/lib';
import type { Warehouse } from '@features/warehouses/types';

export interface CustomerReturnFilters {
  status: string; // 'all' | CustomerReturnStatus
  warehouseId: string;
  mainReason: string; // 'all' | CustomerReturnReason
  condition: string; // 'all' | CustomerReturnCondition
  fromDate: string;
  toDate: string;
  onlyMine: boolean;
}

export interface ActiveFilterTag {
  key: string;
  label: string;
  onRemove: () => void;
}

export interface UseCustomerReturnsListReturn {
  // Roles
  role: string;
  isWarehouse: boolean;
  isAccountant: boolean;
  isSales: boolean;
  isOwner: boolean;
  currentUser: ReturnType<typeof getCurrentUser>;
  warehouses: Warehouse[];
  assignedWarehouseName?: string;
  // Search & Filter state
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  quickStatusTab: string;
  setQuickStatusTab: (status: string) => void;
  filters: CustomerReturnFilters;
  draftFilters: CustomerReturnFilters;
  setDraftFilters: React.Dispatch<React.SetStateAction<CustomerReturnFilters>>;
  isDrawerOpen: boolean;
  setIsDrawerOpen: (open: boolean) => void;
  activeFilterTags: ActiveFilterTag[];
  hasActiveAdvancedFilters: boolean;
  // Filtered items & stats
  returns: CustomerReturn[];
  filteredReturns: CustomerReturn[];
  kpiStats: {
    total: number;
    pendingConfirmation: number;
    received: number;
    rejected: number;
    draft: number;
    totalAmount: number;
  };
  // Actions
  handleOpenDrawer: () => void;
  handleApplyDrawer: () => void;
  handleResetDrawer: () => void;
  handleClearAllFilters: () => void;
  handleExportCsv: () => void;
  reload: () => void;
}

export function useCustomerReturnsList(): UseCustomerReturnsListReturn {
  const role = useCurrentRole();
  const currentUser = getCurrentUser();

  const isWarehouse = role === 'warehouse';
  const isAccountant = role === 'accountant';
  const isSales = role === 'sales';
  const isOwner = role === 'owner';

  const warehouses = useMemo(() => ownerStore.getWarehouses(), []);
  const assignedWarehouse = useMemo(() => {
    if (!currentUser?.warehouseId) return undefined;
    return warehouses.find((w) => w.id === currentUser.warehouseId);
  }, [warehouses, currentUser]);

  // Determine initial status tab based on role
  const initialStatusTab = useMemo(() => {
    if (isAccountant) return 'received';
    if (isWarehouse) return 'pending_confirmation';
    return 'all';
  }, [isAccountant, isWarehouse]);

  const [quickStatusTab, setQuickStatusTab] = useState<string>(initialStatusTab);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [reloadKey, setReloadKey] = useState<number>(0);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  // Initial filters
  const defaultFilters: CustomerReturnFilters = useMemo(() => {
    return {
      status: initialStatusTab,
      warehouseId: isWarehouse && assignedWarehouse ? assignedWarehouse.id : 'all',
      mainReason: 'all',
      condition: 'all',
      fromDate: '',
      toDate: '',
      onlyMine: isSales, // Sales default to "Chỉ phiếu của tôi"
    };
  }, [initialStatusTab, isWarehouse, assignedWarehouse, isSales]);

  const [filters, setFilters] = useState<CustomerReturnFilters>(defaultFilters);
  const [draftFilters, setDraftFilters] = useState<CustomerReturnFilters>(defaultFilters);

  // Load all returns
  const returns = useMemo<CustomerReturn[]>(() => {
    return customerReturnStore.getCustomerReturns();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  // Filter returns
  const filteredReturns = useMemo(() => {
    return returns.filter((item) => {
      // 1. Warehouse isolation: warehouse staff only sees returns for their assigned warehouse
      if (isWarehouse && assignedWarehouse) {
        if (item.warehouseId !== assignedWarehouse.id) return false;
      }

      // 2. Quick Status Tab
      if (quickStatusTab !== 'all' && item.status !== quickStatusTab) {
        return false;
      }

      // 3. Status filter from drawer
      if (filters.status !== 'all' && item.status !== filters.status) {
        return false;
      }

      // 4. Warehouse filter from drawer
      if (filters.warehouseId !== 'all' && item.warehouseId !== filters.warehouseId) {
        return false;
      }

      // 5. Main reason filter
      if (filters.mainReason !== 'all' && item.mainReason !== filters.mainReason) {
        return false;
      }

      // 6. Condition filter (any line has this condition)
      if (filters.condition !== 'all') {
        const hasCondition = item.items.some(
          (line) =>
            (line.actualCondition || line.condition) === filters.condition,
        );
        if (!hasCondition) return false;
      }

      // 7. Date range (returnDate)
      if (filters.fromDate && item.returnDate < filters.fromDate) {
        return false;
      }
      if (filters.toDate && item.returnDate > filters.toDate) {
        return false;
      }

      // 8. "Chỉ phiếu của tôi" (for sales)
      if (filters.onlyMine && currentUser?.name) {
        if (!item.createdBy.toLowerCase().includes(currentUser.name.toLowerCase())) {
          return false;
        }
      }

      // 9. Quick Search query
      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const matchCode = item.code.toLowerCase().includes(query);
        const matchCustomer = item.customerName.toLowerCase().includes(query);
        const matchPhone = item.customerPhone.toLowerCase().includes(query);
        const matchReq = item.sourceIssueRequestCode.toLowerCase().includes(query);
        const matchProduct = item.items.some(
          (it) =>
            it.productName.toLowerCase().includes(query) ||
            it.productSku.toLowerCase().includes(query) ||
            (it.lotNumber && it.lotNumber.toLowerCase().includes(query)),
        );

        if (!matchCode && !matchCustomer && !matchPhone && !matchReq && !matchProduct) {
          return false;
        }
      }

      return true;
    });
  }, [
    returns,
    isWarehouse,
    assignedWarehouse,
    quickStatusTab,
    filters,
    currentUser,
    searchQuery,
  ]);

  // KPI counts
  const kpiStats = useMemo(() => {
    // Base returns considering warehouse isolation if warehouse user
    const base = isWarehouse && assignedWarehouse
      ? returns.filter((r) => r.warehouseId === assignedWarehouse.id)
      : returns;

    return {
      total: base.length,
      pendingConfirmation: base.filter((r) => r.status === 'pending_confirmation').length,
      received: base.filter((r) => r.status === 'received').length,
      rejected: base.filter((r) => r.status === 'rejected').length,
      draft: base.filter((r) => r.status === 'draft').length,
      totalAmount: base.reduce((sum, r) => sum + (r.totalReceivedAmount ?? r.totalAmount), 0),
    };
  }, [returns, isWarehouse, assignedWarehouse]);

  // Check if advanced drawer has active filters
  const hasActiveAdvancedFilters = useMemo(() => {
    return (
      filters.warehouseId !== (isWarehouse && assignedWarehouse ? assignedWarehouse.id : 'all') ||
      filters.mainReason !== 'all' ||
      filters.condition !== 'all' ||
      Boolean(filters.fromDate) ||
      Boolean(filters.toDate) ||
      filters.onlyMine !== isSales
    );
  }, [filters, isWarehouse, assignedWarehouse, isSales]);

  // Active filter tags
  const activeFilterTags = useMemo<ActiveFilterTag[]>(() => {
    const tags: ActiveFilterTag[] = [];

    if (filters.warehouseId !== 'all') {
      const wh = warehouses.find((w) => w.id === filters.warehouseId);
      if (wh) {
        tags.push({
          key: 'warehouse',
          label: `Kho: ${wh.name}`,
          onRemove: () => setFilters((prev) => ({ ...prev, warehouseId: 'all' })),
        });
      }
    }

    if (filters.mainReason !== 'all') {
      const reasonLabel =
        CUSTOMER_RETURN_REASON_LABELS[filters.mainReason as CustomerReturnReason] ||
        filters.mainReason;
      tags.push({
        key: 'reason',
        label: `Lý do: ${reasonLabel}`,
        onRemove: () => setFilters((prev) => ({ ...prev, mainReason: 'all' })),
      });
    }

    if (filters.condition !== 'all') {
      const condLabel =
        CUSTOMER_RETURN_CONDITION_LABELS[filters.condition as CustomerReturnCondition] ||
        filters.condition;
      tags.push({
        key: 'condition',
        label: `Tình trạng: ${condLabel}`,
        onRemove: () => setFilters((prev) => ({ ...prev, condition: 'all' })),
      });
    }

    if (filters.fromDate || filters.toDate) {
      tags.push({
        key: 'dateRange',
        label: `Ngày: ${filters.fromDate || '...'} → ${filters.toDate || '...'}`,
        onRemove: () => setFilters((prev) => ({ ...prev, fromDate: '', toDate: '' })),
      });
    }

    if (filters.onlyMine) {
      tags.push({
        key: 'onlyMine',
        label: 'Chỉ phiếu của tôi',
        onRemove: () => setFilters((prev) => ({ ...prev, onlyMine: false })),
      });
    }

    if (searchQuery) {
      tags.push({
        key: 'search',
        label: `Tìm kiếm: "${searchQuery}"`,
        onRemove: () => setSearchQuery(''),
      });
    }

    return tags;
  }, [filters, warehouses, searchQuery]);

  // Drawer handlers
  const handleOpenDrawer = useCallback(() => {
    setDraftFilters({ ...filters });
    setIsDrawerOpen(true);
  }, [filters]);

  const handleApplyDrawer = useCallback(() => {
    setFilters({ ...draftFilters });
    // Sync quick tab if status is changed in drawer
    if (draftFilters.status !== 'all') {
      setQuickStatusTab(draftFilters.status);
    }
  }, [draftFilters]);

  const handleResetDrawer = useCallback(() => {
    setDraftFilters(defaultFilters);
  }, [defaultFilters]);

  const handleClearAllFilters = useCallback(() => {
    setFilters(defaultFilters);
    setDraftFilters(defaultFilters);
    setSearchQuery('');
    setQuickStatusTab('all');
  }, [defaultFilters]);

  const handleExportCsv = useCallback(() => {
    if (filteredReturns.length === 0) return;

    const headers = [
      'Mã phiếu',
      'Ngày trả',
      'Khách hàng',
      'SĐT',
      'YCXK gốc',
      'Kho nhận',
      'Số dòng',
      'Tổng hộp',
      'Tổng m²',
      'Lý do chính',
      'Trạng thái',
      'Giá trị (VND)',
      'Người tạo',
    ];

    const rows = filteredReturns.map((r) => [
      r.code,
      r.returnDate,
      `"${r.customerName.replace(/"/g, '""')}"`,
      r.customerPhone,
      r.sourceIssueRequestCode,
      `"${r.warehouseName}"`,
      r.items.length,
      r.totalReceivedBoxes ?? r.totalBoxes,
      r.totalReceivedSqm ?? r.totalSqm,
      `"${CUSTOMER_RETURN_REASON_LABELS[r.mainReason] || r.mainReason}"`,
      CUSTOMER_RETURN_STATUS_META[r.status].label,
      r.totalReceivedAmount ?? r.totalAmount,
      `"${r.createdBy}"`,
    ]);

    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map((e: (string | number)[]) => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `Danh_sach_hang_khach_tra_${new Date().toISOString().substring(0, 10)}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [filteredReturns]);

  return {
    role,
    isWarehouse,
    isAccountant,
    isSales,
    isOwner,
    currentUser,
    warehouses,
    assignedWarehouseName: assignedWarehouse?.name,
    searchQuery,
    setSearchQuery,
    quickStatusTab,
    setQuickStatusTab,
    filters,
    draftFilters,
    setDraftFilters,
    isDrawerOpen,
    setIsDrawerOpen,
    activeFilterTags,
    hasActiveAdvancedFilters,
    returns,
    filteredReturns,
    kpiStats,
    handleOpenDrawer,
    handleApplyDrawer,
    handleResetDrawer,
    handleClearAllFilters,
    handleExportCsv,
    reload,
  };
}


