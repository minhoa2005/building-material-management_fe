import React, { useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircleOutlined,
  DownloadOutlined,
  PlusOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  EmptyState,
  SearchFilterInput,
  Table,
  Tabs,
  Tag,
  message,
} from '@shared/ui';
import { useCurrentRole, getCurrentUser } from '@shared/hooks';
import { ownerStore } from '@features/owner/ownerStore';
import type {
  SupplierReturnOrder,
  SupplierReturnEvidence,
  DefectType,
} from '@features/owner/ownerTypes';
import {
  SupplierReturnsMetrics,
  SupplierReturnsFilterDrawer,
  SupplierReturnReviewDrawer,
  QuickApproveModal,
  BatchApproveModal,
  RejectModal,
  EvidenceViewerModal,
  useSupplierReturnsColumns,
} from './components';

export const SupplierReturnsPage: React.FC = () => {
  const role = useCurrentRole();
  const canApprove = role === 'owner';
  const isAccountant = role === 'accountant';
  const isWarehouse = role === 'warehouse';
  const currentUser = getCurrentUser();
  const navigate = useNavigate();

  const assignedWarehouseName = useMemo(() => {
    if (!isWarehouse) return '';
    const wh = ownerStore.getWarehouses().find((w) => w.id === currentUser?.warehouseId);
    return wh?.name || 'Kho Hà Nội (Kho Tổng)';
  }, [isWarehouse, currentUser?.warehouseId]);

  // Load supplier returns from store
  const [returns, setReturns] = useState<SupplierReturnOrder[]>(() =>
    ownerStore.getSupplierReturns(),
  );

  // Quick segment tab filter (defaults to 'pending' if pending exists, else 'all')
  const [activeTab, setActiveTab] = useState<string>(() => {
    const list = ownerStore.getSupplierReturns();
    return list.some((r) => r.status === 'pending') ? 'pending' : 'all';
  });

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState('all');
  const [selectedCompensation, setSelectedCompensation] = useState('all');
  const [selectedDefectType, setSelectedDefectType] = useState('all');
  const [selectedSeverity, setSelectedSeverity] = useState('all');
  const [selectedWarehouse, setSelectedWarehouse] = useState('all');
  const [highDefectOnly, setHighDefectOnly] = useState(false);

  // Selection state for batch processing
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  // Advanced Search Drawer state
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [draftSupplier, setDraftSupplier] = useState('all');
  const [draftCompensation, setDraftCompensation] = useState('all');
  const [draftDefectType, setDraftDefectType] = useState('all');
  const [draftSeverity, setDraftSeverity] = useState('all');
  const [draftWarehouse, setDraftWarehouse] = useState('all');
  const [draftHighDefectOnly, setDraftHighDefectOnly] = useState(false);

  // Review & Approval Drawer state (680px)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerReturn, setDrawerReturn] = useState<SupplierReturnOrder | null>(null);

  // Quick Approve Modal
  const [quickApproveModalOpen, setQuickApproveModalOpen] = useState(false);
  const [quickApproveItem, setQuickApproveItem] = useState<SupplierReturnOrder | null>(null);
  const [quickCompensation, setQuickCompensation] = useState<'debt_deduction' | 'exchange' | 'refund'>('debt_deduction');
  const [quickNotes, setQuickNotes] = useState('');

  // Reject Modal
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectItem, setRejectItem] = useState<SupplierReturnOrder | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Batch Approve Modal
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchCompensation, setBatchCompensation] = useState<'debt_deduction' | 'exchange' | 'refund'>('debt_deduction');
  const [batchNotes, setBatchNotes] = useState('');

  // Evidence Preview Dialog
  const [evidenceModalOpen, setEvidenceModalOpen] = useState(false);
  const [evidenceList, setEvidenceList] = useState<SupplierReturnEvidence[]>([]);
  const [evidenceContext, setEvidenceContext] = useState<{ code: string; supplier: string; inspector?: string } | null>(null);
  const [selectedEvidenceIndex, setSelectedEvidenceIndex] = useState(0);

  // Currency Formatter
  const formatVND = useCallback((num: number) => {
    return new Intl.NumberFormat('vi-VN').format(Math.round(num)) + ' đ';
  }, []);

  // Distinct Filter Options
  const supplierOptions = useMemo(() => {
    return Array.from(new Set(returns.map((r) => r.supplierName)));
  }, [returns]);

  const warehouseOptions = useMemo(() => {
    if (isWarehouse && assignedWarehouseName) return [assignedWarehouseName];
    return Array.from(new Set(returns.map((r) => r.warehouseName).filter(Boolean) as string[]));
  }, [returns, isWarehouse, assignedWarehouseName]);

  // Aggregate KPI metrics
  const stats = useMemo(() => {
    const pendingList = returns.filter((r) => r.status === 'pending');
    const pendingCount = pendingList.length;
    const pendingValue = pendingList.reduce((acc, r) => acc + r.returnTotalValue, 0);

    const highDefectList = returns.filter((r) => r.supplierDefectRate90d > 2.0);
    const highDefectCount = highDefectList.length;

    const totalValue = returns.reduce((acc, r) => acc + r.returnTotalValue, 0);

    const debtDeductedList = returns.filter((r) => r.status === 'approved' && r.compensationType === 'debt_deduction');
    const debtDeductedValue = debtDeductedList.reduce((acc, r) => acc + (r.finalSettlementValue || r.returnTotalValue), 0);

    const exchangeList = returns.filter((r) => r.status === 'approved' && r.compensationType === 'exchange');
    const exchangeCount = exchangeList.length;

    const approvedCount = returns.filter((r) => r.status === 'approved').length;
    const rejectedCount = returns.filter((r) => r.status === 'rejected').length;

    return {
      pendingCount,
      pendingValue,
      highDefectCount,
      totalValue,
      debtDeductedValue,
      debtDeductedCount: debtDeductedList.length,
      exchangeCount,
      approvedCount,
      rejectedCount,
    };
  }, [returns]);

  // Count active advanced filters
  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (selectedSupplier !== 'all') count++;
    if (selectedCompensation !== 'all') count++;
    if (selectedDefectType !== 'all') count++;
    if (selectedSeverity !== 'all') count++;
    if (selectedWarehouse !== 'all') count++;
    if (highDefectOnly) count++;
    return count;
  }, [selectedSupplier, selectedCompensation, selectedDefectType, selectedSeverity, selectedWarehouse, highDefectOnly]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || activeAdvancedCount > 0 || activeTab !== 'pending';

  // Filter Handlers
  const handleOpenAdvancedSearch = useCallback(() => {
    setDraftSupplier(selectedSupplier);
    setDraftCompensation(selectedCompensation);
    setDraftDefectType(selectedDefectType);
    setDraftSeverity(selectedSeverity);
    setDraftWarehouse(selectedWarehouse);
    setDraftHighDefectOnly(highDefectOnly);
    setAdvancedSearchOpen(true);
  }, [selectedSupplier, selectedCompensation, selectedDefectType, selectedSeverity, selectedWarehouse, highDefectOnly]);

  const handleApplyAdvancedSearch = useCallback(() => {
    setSelectedSupplier(draftSupplier);
    setSelectedCompensation(draftCompensation);
    setSelectedDefectType(draftDefectType);
    setSelectedSeverity(draftSeverity);
    setSelectedWarehouse(draftWarehouse);
    setHighDefectOnly(draftHighDefectOnly);
    setAdvancedSearchOpen(false);
  }, [draftSupplier, draftCompensation, draftDefectType, draftSeverity, draftWarehouse, draftHighDefectOnly]);

  const clearAllFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedSupplier('all');
    setSelectedCompensation('all');
    setSelectedDefectType('all');
    setSelectedSeverity('all');
    setSelectedWarehouse('all');
    setHighDefectOnly(false);
    setDraftSupplier('all');
    setDraftCompensation('all');
    setDraftDefectType('all');
    setDraftSeverity('all');
    setDraftWarehouse('all');
    setDraftHighDefectOnly(false);
    setActiveTab('all');
  }, []);

  const clearAdvancedFilters = useCallback(() => {
    setSelectedSupplier('all');
    setSelectedCompensation('all');
    setSelectedDefectType('all');
    setSelectedSeverity('all');
    setSelectedWarehouse('all');
    setHighDefectOnly(false);
    setDraftSupplier('all');
    setDraftCompensation('all');
    setDraftDefectType('all');
    setDraftSeverity('all');
    setDraftWarehouse('all');
    setDraftHighDefectOnly(false);
  }, []);

  // Filtered List
  const filteredReturns = useMemo(() => {
    return returns.filter((r) => {
      // Role-based warehouse filter
      if (isWarehouse && assignedWarehouseName && r.warehouseName) {
        const normR = r.warehouseName.toLowerCase();
        const normAssigned = assignedWarehouseName.toLowerCase();
        if (!normR.includes(normAssigned) && !normAssigned.includes(normR)) {
          return false;
        }
      }

      // Tab filter
      if (activeTab === 'pending' && r.status !== 'pending') return false;
      if (activeTab === 'approved' && r.status !== 'approved') return false;
      if (activeTab === 'rejected' && r.status !== 'rejected') return false;
      if (activeTab === 'high_defect' && r.supplierDefectRate90d <= 2.0) return false;
      if (activeTab === 'debt_deduction' && r.compensationType !== 'debt_deduction') return false;
      if (activeTab === 'exchange' && r.compensationType !== 'exchange') return false;
      if (activeTab === 'refund' && r.compensationType !== 'refund') return false;

      // High defect rate filter
      if (highDefectOnly && r.supplierDefectRate90d <= 2.0) return false;

      // Dropdown filters
      if (selectedSupplier !== 'all' && r.supplierName !== selectedSupplier) return false;
      if (selectedCompensation !== 'all' && r.compensationType !== selectedCompensation) return false;
      if (selectedWarehouse !== 'all' && r.warehouseName !== selectedWarehouse) return false;

      // Defect type filter
      if (selectedDefectType !== 'all') {
        const hasMatchingDefect = r.items.some((i) => i.defectType === selectedDefectType);
        if (!hasMatchingDefect) return false;
      }

      // Severity filter
      if (selectedSeverity !== 'all') {
        const hasMatchingSeverity = r.items.some((i) => i.defectSeverity === selectedSeverity);
        if (!hasMatchingSeverity) return false;
      }

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchCode = r.code.toLowerCase().includes(q);
        const matchSupplier = r.supplierName.toLowerCase().includes(q);
        const matchReport = (r.kcsReportCode || '').toLowerCase().includes(q);
        const matchWarehouse = (r.warehouseName || '').toLowerCase().includes(q);
        const matchItem = r.items.some(
          (i) =>
            i.productName.toLowerCase().includes(q) ||
            i.productSku.toLowerCase().includes(q) ||
            i.lotNumber.toLowerCase().includes(q) ||
            (i.colorTone || '').toLowerCase().includes(q) ||
            (i.reason || '').toLowerCase().includes(q),
        );
        if (!matchCode && !matchSupplier && !matchReport && !matchWarehouse && !matchItem) {
          return false;
        }
      }

      return true;
    });
  }, [
    returns,
    activeTab,
    selectedSupplier,
    selectedCompensation,
    selectedDefectType,
    selectedSeverity,
    selectedWarehouse,
    highDefectOnly,
    searchQuery,
    isWarehouse,
    assignedWarehouseName,
  ]);

  // Selected Pending Items for Batch Actions
  const selectedPendingItems = useMemo(() => {
    return returns.filter((r) => selectedRowKeys.includes(r.id) && r.status === 'pending');
  }, [returns, selectedRowKeys]);

  const selectedTotalValue = useMemo(() => {
    return selectedPendingItems.reduce((acc, r) => acc + r.returnTotalValue, 0);
  }, [selectedPendingItems]);

  // Handle open Review Drawer
  const handleOpenDrawer = useCallback((order: SupplierReturnOrder) => {
    if (!canApprove) {
      navigate(`/supplier-returns/${order.id}`);
      return;
    }
    setDrawerReturn(order);
    setDrawerOpen(true);
  }, [canApprove, navigate]);

  // Confirm Approval from Drawer
  const handleConfirmDrawerApproval = useCallback(
    (
      orderId: string,
      compensationChoice: 'debt_deduction' | 'exchange' | 'refund',
      drawerNotes: string,
      applyPenalty: boolean,
      drawerApprovedQtys: Record<string, number>,
    ) => {
      if (!canApprove) return;
      const order = returns.find((r) => r.id === orderId);
      ownerStore.approveSupplierReturn(
        orderId,
        compensationChoice,
        drawerNotes.trim() || undefined,
        applyPenalty,
        drawerApprovedQtys,
      );
      const updated = ownerStore.getSupplierReturns();
      setReturns(updated);
      setDrawerOpen(false);
      if (order) {
        message.success(
          `Đã phê duyệt xuất trả hàng NCC cho phiếu ${order.code} (${formatVND(
            order.returnTotalValue,
          )})!`,
        );
      }
    },
    [canApprove, returns, formatVND],
  );

  // Quick Approve
  const handleOpenQuickApprove = useCallback((item: SupplierReturnOrder) => {
    if (!canApprove) return;
    setQuickApproveItem(item);
    setQuickCompensation('debt_deduction');
    setQuickNotes('');
    setQuickApproveModalOpen(true);
  }, [canApprove]);

  const handleConfirmQuickApprove = useCallback(() => {
    if (!canApprove || !quickApproveItem) return;
    ownerStore.approveSupplierReturn(
      quickApproveItem.id,
      quickCompensation,
      quickNotes.trim() || 'Phê duyệt nhanh cấn trừ công nợ theo đề xuất KCS',
      quickApproveItem.supplierDefectRate90d > 2.0,
    );
    const updated = ownerStore.getSupplierReturns();
    setReturns(updated);
    setQuickApproveModalOpen(false);
    message.success(`Đã duyệt thành công phiếu ${quickApproveItem.code}!`);
  }, [canApprove, quickApproveItem, quickCompensation, quickNotes]);

  // Reject
  const handleOpenReject = useCallback((item: SupplierReturnOrder) => {
    if (!canApprove) return;
    setRejectItem(item);
    setRejectReason('');
    setRejectModalOpen(true);
  }, [canApprove]);

  const handleConfirmReject = useCallback(() => {
    if (!canApprove || !rejectItem) return;
    if (!rejectReason.trim()) {
      message.error('Bắt buộc phải nhập lý do từ chối yêu cầu trả hàng NCC!');
      return;
    }
    ownerStore.rejectSupplierReturn(rejectItem.id, rejectReason.trim());
    const updated = ownerStore.getSupplierReturns();
    setReturns(updated);
    setRejectModalOpen(false);
    if (drawerOpen && drawerReturn?.id === rejectItem.id) {
      setDrawerOpen(false);
    }
    message.warning(`Đã từ chối phiếu trả hàng ${rejectItem.code}`);
  }, [canApprove, rejectItem, rejectReason, drawerOpen, drawerReturn]);

  // Batch Approve
  const handleOpenBatchApprove = useCallback(() => {
    if (!canApprove) return;
    if (selectedPendingItems.length === 0) {
      message.warning('Vui lòng chọn ít nhất 1 phiếu chờ duyệt!');
      return;
    }
    setBatchCompensation('debt_deduction');
    setBatchNotes('');
    setBatchModalOpen(true);
  }, [canApprove, selectedPendingItems]);

  const handleConfirmBatchApprove = useCallback(() => {
    if (!canApprove || selectedPendingItems.length === 0) return;
    const ids = selectedPendingItems.map((r) => r.id);
    ownerStore.batchApproveSupplierReturns(
      ids,
      batchCompensation,
      batchNotes.trim() || 'Duyệt hàng loạt cấn trừ công nợ kỳ đối soát tháng',
    );
    const updated = ownerStore.getSupplierReturns();
    setReturns(updated);
    setSelectedRowKeys([]);
    setBatchModalOpen(false);
    message.success(`Đã phê duyệt thành công ${ids.length} phiếu trả hàng NCC!`);
  }, [canApprove, selectedPendingItems, batchCompensation, batchNotes]);

  // Reset Mock Data
  const handleResetMockData = useCallback(() => {
    if (!canApprove) return;
    const fresh = ownerStore.resetSupplierReturns();
    setReturns(fresh);
    setActiveTab('pending');
    setSelectedRowKeys([]);
    message.success('Đã khôi phục dữ liệu mẫu phiếu trả hàng NCC (bao gồm 3 phiếu chờ duyệt)!');
  }, [canApprove]);

  // Open Evidence Preview Modal
  const handleViewEvidence = useCallback(
    (item: SupplierReturnOrder, defaultIdx = 0) => {
      if (item.evidencePhotos && item.evidencePhotos.length > 0) {
        setEvidenceList(item.evidencePhotos);
      } else {
        setEvidenceList([
          {
            id: 'ev-default-1',
            title: 'Ảnh kiểm định hiện trường lô gạch',
            description: `Biên bản KCS kiểm đếm thực tế tại kho ${item.warehouseName || 'Đông Anh'}`,
            defectSeverity: 'critical',
            tag: 'KCS Giám Định',
          },
        ]);
      }
      setEvidenceContext({
        code: item.code,
        supplier: item.supplierName,
        inspector: item.kcsInspector,
      });
      setSelectedEvidenceIndex(defaultIdx);
      setEvidenceModalOpen(true);
    },
    [],
  );

  // Helper Defect Label
  const renderDefectTag = useCallback(
    (defectType?: DefectType, severity?: 'critical' | 'major' | 'minor') => {
      let colorClass = 'bg-brand-light border-border-brand/30 text-brand';
      let label = 'Khuyết tật men';

      switch (defectType) {
        case 'chipping':
          label = 'Mẻ góc / Sứt cạnh';
          colorClass = 'bg-status-error/10 border-status-error/30 text-status-error';
          break;
        case 'warpage':
          label = 'Cong vênh > 1.5mm';
          colorClass = 'bg-bg-neutral-pill border-border-divider text-text-secondary';
          break;
        case 'glaze_crack':
          label = 'Rạn nứt men';
          colorClass = 'bg-bg-neutral-pill border-border-divider text-text-secondary';
          break;
        case 'shade_mismatch':
          label = 'Lệch Tone màu';
          colorClass = 'bg-bg-neutral-pill border-border-divider text-text-secondary';
          break;
        case 'calibre_mismatch':
          label = 'Sai cỡ Calibre';
          colorClass = 'bg-bg-neutral-pill border-border-divider text-text-secondary';
          break;
        case 'surface_pinhole':
          label = 'Lỗ kim bọt men';
          colorClass = 'bg-bg-neutral-pill border-border-divider text-text-secondary';
          break;
      }

      return (
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${colorClass}`}
        >
          {severity === 'critical' && (
            <span className="w-1.5 h-1.5 rounded-full bg-status-error animate-pulse" />
          )}
          {label}
        </span>
      );
    },
    [],
  );

  // Table Columns Hook
  const columns = useSupplierReturnsColumns({
    canApprove,
    onOpenDrawer: handleOpenDrawer,
    onOpenQuickApprove: handleOpenQuickApprove,
    onViewEvidence: handleViewEvidence,
    renderDefectTag,
    formatVND,
  });

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* 1. Header with Title & Quick Batch Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between pb-1">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-bold text-brand">
              <SafetyCertificateOutlined /> Nghiệp Vụ Quản Lý Kho & Mua Hàng
            </span>
            <span className="text-xs font-semibold text-text-muted">
              {canApprove ? 'Phê duyệt: Chủ cửa hàng' : 'Theo dõi yêu cầu trả hàng nhà cung cấp'}
            </span>
            {isWarehouse && assignedWarehouseName && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-bg-neutral px-3 py-1 text-xs font-semibold text-brand border border-border-divider">
                Kho phụ trách: {assignedWarehouseName}
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-text-main">
            Yêu Cầu Trả Hàng Nhà Cung Cấp
          </h1>
          <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
            {canApprove
              ? 'Thẩm định chất lượng hàng trả, phê duyệt phương thức bồi hoàn và theo dõi kết quả xử lý.'
              : 'Tạo yêu cầu trả hàng, theo dõi kết quả phê duyệt và thông tin hàng trả về nhà cung cấp.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap sm:shrink-0 pt-1">
          {isAccountant && (
            <Button variant="primary" leftIcon={<PlusOutlined />} to="/supplier-returns/create">
              Tạo yêu cầu trả hàng
            </Button>
          )}
          {canApprove && <Button
            variant="outline"
            size="md"
            leftIcon={<ReloadOutlined />}
            onClick={handleResetMockData}
            className="text-xs font-semibold"
          >
            Dữ liệu mẫu
          </Button>}

          {canApprove && selectedPendingItems.length > 0 && (
            <Button
              variant="primary"
              size="md"
              leftIcon={<CheckCircleOutlined />}
              onClick={handleOpenBatchApprove}
              className="shadow-sm font-semibold"
            >
              Duyệt nhanh đã chọn ({selectedPendingItems.length})
            </Button>
          )}

          <Button
            variant="outline"
            size="md"
            leftIcon={<DownloadOutlined />}
            onClick={() => message.info('Đang kết xuất báo cáo tỷ lệ gạch lỗi & đối soát NCC tháng 10/2026 sang Excel...')}
            className="text-xs font-semibold"
          >
            Xuất Báo Cáo NCC
          </Button>
        </div>
      </div>

      {/* 2. Interactive KPI Metrics Strip (5 Cards) */}
      <SupplierReturnsMetrics
        stats={stats}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onSetHighDefectOnly={setHighDefectOnly}
        formatVND={formatVND}
      />

      {/* 3. Batch Selection Notification Bar */}
      {canApprove && selectedRowKeys.length > 0 && (
        <div className="flex items-center justify-between bg-brand-light border border-border-brand rounded-xl px-5 py-3 shadow-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-xs sm:text-sm text-brand">
              Đã chọn <strong className="text-sm sm:text-base font-black">{selectedRowKeys.length}</strong> phiếu
              {selectedPendingItems.length > 0 && (
                <span>
                  {' '}({selectedPendingItems.length} phiếu chờ duyệt, tổng giá trị:{' '}
                  <strong className="font-mono">{formatVND(selectedTotalValue)}</strong>)
                </span>
              )}
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            {selectedPendingItems.length > 0 && (
              <Button
                variant="primary"
                size="sm"
                onClick={handleOpenBatchApprove}
                leftIcon={<CheckCircleOutlined />}
              >
                Duyệt cấn trừ công nợ ngay
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedRowKeys([])}
              className="text-text-muted hover:text-text-main text-xs"
            >
              Bỏ chọn
            </Button>
          </div>
        </div>
      )}

      {/* 4. Main Card Table with Search, Filter Drawer, and Tabs */}
      <Card className="border-border-divider p-0 overflow-hidden shadow-xs rounded-xl">
        {/* Toolbar */}
        <div className="px-5 py-4 sm:px-6 border-b border-border-divider flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-xs sm:text-sm text-text-secondary whitespace-nowrap">
              Tìm thấy <strong className="text-brand font-bold text-sm sm:text-base">{filteredReturns.length}</strong> / {returns.length} phiếu trả NCC
            </span>
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearAllFilters}
                className="text-text-muted hover:text-status-error text-xs font-medium px-2.5!"
              >
                Xoá tất cả bộ lọc
              </Button>
            )}
          </div>

          <div className="flex items-center justify-end">
            <div className="w-full sm:w-[400px] lg:w-[440px]">
              <SearchFilterInput
                placeholder="Tìm mã phiếu, NCC, mã lô, tên gạch, mã BB..."
                value={searchQuery}
                onChange={setSearchQuery}
                onOpenFilter={handleOpenAdvancedSearch}
                hasActiveFilter={activeAdvancedCount > 0}
                width="100%"
              />
            </div>
          </div>
        </div>

        {/* Active Filter Badges */}
        {activeAdvancedCount > 0 && (
          <div className="flex flex-wrap items-center gap-2 px-5 py-2.5 sm:px-6 border-b border-border-divider/50 bg-bg-neutral/40">
            <span className="text-[11px] font-semibold text-text-muted mr-1">Đang lọc theo:</span>
            {selectedSupplier !== 'all' && (
              <Tag
                closable
                onClose={() => setSelectedSupplier('all')}
                className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
              >
                Nhà cung cấp: {selectedSupplier}
              </Tag>
            )}
            {selectedCompensation !== 'all' && (
              <Tag
                closable
                onClose={() => setSelectedCompensation('all')}
                className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
              >
                Bồi thường: {selectedCompensation === 'refund' ? 'Hoàn tiền' : selectedCompensation === 'exchange' ? 'Đổi lô mới' : 'Cấn trừ công nợ'}
              </Tag>
            )}
            {selectedDefectType !== 'all' && (
              <Tag
                closable
                onClose={() => setSelectedDefectType('all')}
                className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
              >
                Lỗi gạch: {selectedDefectType}
              </Tag>
            )}
            {selectedWarehouse !== 'all' && (
              <Tag
                closable
                onClose={() => setSelectedWarehouse('all')}
                className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
              >
                Kho: {selectedWarehouse}
              </Tag>
            )}
            {highDefectOnly && (
              <Tag
                closable
                onClose={() => setHighDefectOnly(false)}
                className="rounded-full bg-red-100 border-red-300 text-status-error text-[11px] px-2.5 py-0.5 font-bold"
              >
                Tỷ lệ lỗi NCC &gt; 2.0%
              </Tag>
            )}
          </div>
        )}

        {/* Segment Tabs */}
        <div className="px-5 pt-3 sm:px-6 sm:pt-4 border-b border-border-divider bg-bg-neutral/15">
          <Tabs
            activeKey={activeTab}
            onChange={(k) => {
              setActiveTab(k);
              if (k === 'high_defect') setHighDefectOnly(true);
              else if (highDefectOnly && k !== 'high_defect') setHighDefectOnly(false);
            }}
            items={[
              {
                key: 'pending',
                label: (
                  <span className="flex items-center gap-1.5 font-semibold">
                    Chờ duyệt
                    <span className="rounded-full bg-brand-light px-2 py-0.2 text-[11px] font-bold text-brand">
                      {stats.pendingCount}
                    </span>
                  </span>
                ),
              },
              {
                key: 'high_defect',
                label: (
                  <span className="flex items-center gap-1.5 text-status-error font-semibold">
                    <WarningOutlined /> Lỗi NCC &gt; 2% ({stats.highDefectCount})
                  </span>
                ),
              },
              {
                key: 'debt_deduction',
                label: `Cấn trừ công nợ (${stats.debtDeductedCount})`,
              },
              {
                key: 'exchange',
                label: `Đổi lô mới (${stats.exchangeCount})`,
              },
              {
                key: 'approved',
                label: `Đã duyệt (${stats.approvedCount})`,
              },
              {
                key: 'rejected',
                label: `Đã từ chối (${stats.rejectedCount})`,
              },
              {
                key: 'all',
                label: `Tất cả (${returns.length})`,
              },
            ]}
          />
        </div>

        {/* Table */}
        <Table<SupplierReturnOrder>
          rowSelection={canApprove ? {
            selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys(keys),
          } : undefined}
          columns={columns}
          dataSource={filteredReturns}
          rowKey="id"
          pagination={false}
          className="overflow-x-auto"
          locale={{
            emptyText: (
              <EmptyState
                description="Không tìm thấy phiếu trả hàng nhà cung cấp nào phù hợp"
                action={
                  hasActiveFilters ? (
                    <Button variant="outline" size="sm" onClick={clearAllFilters}>
                      Xoá bộ lọc
                    </Button>
                  ) : stats.pendingCount === 0 && activeTab === 'pending' ? (
                    <Button variant="primary" size="sm" onClick={() => setActiveTab('all')}>
                      Xem tất cả phiếu ({returns.length})
                    </Button>
                  ) : canApprove ? (
                    <Button variant="outline" size="sm" leftIcon={<ReloadOutlined />} onClick={handleResetMockData}>
                      Khôi phục dữ liệu mẫu
                    </Button>
                  ) : undefined
                }
              />
            ),
          }}
        />
      </Card>

      {/* 5. Right Slide-over Advanced Search Drawer */}
      <SupplierReturnsFilterDrawer
        open={advancedSearchOpen}
        onClose={() => setAdvancedSearchOpen(false)}
        onApply={handleApplyAdvancedSearch}
        onReset={clearAdvancedFilters}
        draftSupplier={draftSupplier}
        setDraftSupplier={setDraftSupplier}
        draftWarehouse={draftWarehouse}
        setDraftWarehouse={setDraftWarehouse}
        draftCompensation={draftCompensation}
        setDraftCompensation={setDraftCompensation}
        draftDefectType={draftDefectType}
        setDraftDefectType={setDraftDefectType}
        draftHighDefectOnly={draftHighDefectOnly}
        setDraftHighDefectOnly={setDraftHighDefectOnly}
        supplierOptions={supplierOptions}
        warehouseOptions={warehouseOptions}
      />

      {/* 6. Review & Approval Drawer (680px Width) */}
      <SupplierReturnReviewDrawer
        canApprove={canApprove}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        drawerReturn={drawerReturn}
        onApprove={handleConfirmDrawerApproval}
        onOpenReject={handleOpenReject}
        onViewEvidenceModal={handleViewEvidence}
        renderDefectTag={renderDefectTag}
        formatVND={formatVND}
      />

      {/* 7. Quick Approve Modal */}
      {canApprove && <QuickApproveModal
        open={quickApproveModalOpen}
        onClose={() => setQuickApproveModalOpen(false)}
        item={quickApproveItem}
        compensation={quickCompensation}
        setCompensation={setQuickCompensation}
        notes={quickNotes}
        setNotes={setQuickNotes}
        onConfirm={handleConfirmQuickApprove}
        formatVND={formatVND}
      />}

      {/* 8. Batch Approve Modal */}
      {canApprove && <BatchApproveModal
        open={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        items={selectedPendingItems}
        totalValue={selectedTotalValue}
        compensation={batchCompensation}
        setCompensation={setBatchCompensation}
        notes={batchNotes}
        setNotes={setBatchNotes}
        onConfirm={handleConfirmBatchApprove}
        formatVND={formatVND}
      />}

      {/* 9. Reject Modal */}
      {canApprove && <RejectModal
        open={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        reason={rejectReason}
        setReason={setRejectReason}
        onConfirm={handleConfirmReject}
      />}

      {/* 10. Evidence Photo Viewer Dialog */}
      <EvidenceViewerModal
        open={evidenceModalOpen}
        onClose={() => setEvidenceModalOpen(false)}
        evidenceList={evidenceList}
        selectedIndex={selectedEvidenceIndex}
        setSelectedIndex={setSelectedEvidenceIndex}
        context={evidenceContext}
      />
    </div>
  );
};
