import React, { useState, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AuditOutlined,
  CheckCircleOutlined,
  PlusOutlined,
  ReloadOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import { Button, message } from '@shared/ui';
import { useCurrentRole, getCurrentUser } from '@shared/hooks';
import { ownerStore } from '@features/owner/ownerStore';
import type { StockAdjustment } from '@features/owner/ownerTypes';
import {
  AdjustmentDetailDrawer,
  AdjustmentKpiCards,
  AdjustmentListView,
  BatchApproveModal,
  CreateAdjustmentModal,
  EvidencePhotoModal,
  PrintAdjustmentModal,
  QuickApproveModal,
  RejectModal,
  type AccountingAccount,
  type AdjustmentsStats,
  type EvidencePhoto,
} from '@features/owner/components/adjustments';

export const AdjustmentsListPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const currentRole = useCurrentRole();
  const currentUser = getCurrentUser();
  const isWarehouse = currentRole === 'warehouse';
  const canApprove = currentRole === 'owner';

  const assignedWarehouseName = useMemo(() => {
    if (!isWarehouse) return '';
    const wh = ownerStore.getWarehouses().find((w) => w.id === currentUser?.warehouseId);
    return wh?.name || 'Kho Hà Nội (Kho Tổng)';
  }, [isWarehouse, currentUser?.warehouseId]);

  const [adjustments, setAdjustments] = useState<StockAdjustment[]>(() => ownerStore.getAdjustments());
  const [activeTab, setActiveTab] = useState<string>(() => {
    return searchParams.get('status') || 'pending';
  });

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWarehouse, setSelectedWarehouse] = useState('all');
  const [selectedSourceType, setSelectedSourceType] = useState('all');
  const [selectedReasonCategory, setSelectedReasonCategory] = useState('all');
  const [selectedSeverity, setSelectedSeverity] = useState('all');
  const [lossOnly, setLossOnly] = useState(false);

  // Row selection for batch actions
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  // Analytics panel toggle
  const [showAnalytics, setShowAnalytics] = useState(false);

  // Inline Review / Approval Drawer state (680px)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerAdjustment, setDrawerAdjustment] = useState<StockAdjustment | null>(null);

  // Quick Approve Modal
  const [quickApproveModalOpen, setQuickApproveModalOpen] = useState(false);
  const [quickAdjustment, setQuickAdjustment] = useState<StockAdjustment | null>(null);

  // Reject Modal
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectAdjustment, setRejectAdjustment] = useState<StockAdjustment | null>(null);

  // Batch Approve Modal
  const [batchModalOpen, setBatchModalOpen] = useState(false);

  // Print Preview Modal (Biên bản điều chỉnh chuẩn)
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printAdjustment, setPrintAdjustment] = useState<StockAdjustment | null>(null);

  // Evidence Photos Modal
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [photoList, setPhotoList] = useState<EvidencePhoto[]>([]);
  const [photoSlipCode, setPhotoSlipCode] = useState('');

  // Create Manual Adjustment Modal
  const [createModalOpen, setCreateModalOpen] = useState(false);

  const refreshList = useCallback(() => {
    setAdjustments([...ownerStore.getAdjustments()]);
  }, []);

  const handleResetMockData = useCallback(() => {
    const list = ownerStore.resetAdjustments();
    setAdjustments(list);
    setSelectedRowKeys([]);
    message.success('Đã khôi phục dữ liệu mẫu 6 phiếu điều chỉnh tồn kho chi tiết!');
  }, []);

  const warehouseOptions = useMemo(() => {
    if (isWarehouse && assignedWarehouseName) return [assignedWarehouseName];
    return Array.from(new Set(adjustments.map((a) => a.warehouseName)));
  }, [adjustments, isWarehouse, assignedWarehouseName]);

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (selectedWarehouse !== 'all') count++;
    if (selectedSourceType !== 'all') count++;
    if (selectedReasonCategory !== 'all') count++;
    if (selectedSeverity !== 'all') count++;
    if (lossOnly) count++;
    return count;
  }, [selectedWarehouse, selectedSourceType, selectedReasonCategory, selectedSeverity, lossOnly]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || activeAdvancedCount > 0 || activeTab !== 'pending';

  const clearAllFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedWarehouse('all');
    setSelectedSourceType('all');
    setSelectedReasonCategory('all');
    setSelectedSeverity('all');
    setLossOnly(false);
    setActiveTab('pending');
  }, []);

  const clearAdvancedFilters = useCallback(() => {
    setSelectedWarehouse('all');
    setSelectedSourceType('all');
    setSelectedReasonCategory('all');
    setSelectedSeverity('all');
    setLossOnly(false);
  }, []);

  // Filtered List
  const filtered = useMemo(() => {
    return adjustments.filter((item) => {
      // Role-based warehouse filter
      if (isWarehouse && assignedWarehouseName && item.warehouseName !== assignedWarehouseName) {
        return false;
      }

      // Tab filter
      if (activeTab === 'pending' && item.status !== 'pending') return false;
      if (activeTab === 'applied' && item.status !== 'applied') return false;
      if (activeTab === 'rejected' && item.status !== 'rejected') return false;
      if (activeTab === 'loss_only' && item.totalImpactValue >= 0) return false;
      if (activeTab === 'stocktake_source' && item.sourceDocType !== 'stocktake') return false;
      if (activeTab === 'transfer_source' && item.sourceDocType !== 'transfer_discrepancy') return false;

      // Dropdown filters
      if (selectedWarehouse !== 'all' && item.warehouseName !== selectedWarehouse) return false;
      if (selectedSourceType !== 'all' && item.sourceDocType !== selectedSourceType) return false;
      if (selectedReasonCategory !== 'all' && item.reasonCategory !== selectedReasonCategory) return false;
      if (selectedSeverity !== 'all' && item.severity !== selectedSeverity) return false;
      if (lossOnly && item.totalImpactValue >= 0) return false;

      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchCode = item.code.toLowerCase().includes(q);
        const matchSource = item.sourceDoc.toLowerCase().includes(q);
        const matchWh = item.warehouseName.toLowerCase().includes(q);
        const matchNotes = (item.notes || '').toLowerCase().includes(q);
        const matchStaff = (item.createdBy || '').toLowerCase().includes(q);
        const matchDept = (item.department || '').toLowerCase().includes(q);
        const matchItems = item.items?.some(
          (i) =>
            i.productName.toLowerCase().includes(q) ||
            i.productSku.toLowerCase().includes(q) ||
            i.lotNumber.toLowerCase().includes(q) ||
            (i.reason || '').toLowerCase().includes(q) ||
            (i.locationCode || '').toLowerCase().includes(q),
        );
        if (!matchCode && !matchSource && !matchWh && !matchNotes && !matchStaff && !matchDept && !matchItems) return false;
      }

      return true;
    });
  }, [adjustments, activeTab, selectedWarehouse, selectedSourceType, selectedReasonCategory, selectedSeverity, lossOnly, searchQuery, isWarehouse, assignedWarehouseName]);

  // Aggregate Stats
  const stats: AdjustmentsStats = useMemo(() => {
    const pendingList = adjustments.filter((a) => a.status === 'pending');
    const pendingCount = pendingList.length;
    const pendingLossValue = pendingList
      .filter((a) => a.totalImpactValue < 0)
      .reduce((sum, a) => sum + Math.abs(a.totalImpactValue), 0);
    const pendingNetSqm = pendingList.reduce((sum, a) => sum + (a.totalImpactSqm || 0), 0);

    const appliedCount = adjustments.filter((a) => a.status === 'applied').length;
    const rejectedCount = adjustments.filter((a) => a.status === 'rejected').length;
    const lossCount = adjustments.filter((a) => a.totalImpactValue < 0).length;

    const stocktakeSourceCount = adjustments.filter((a) => a.sourceDocType === 'stocktake').length;
    const transferSourceCount = adjustments.filter((a) => a.sourceDocType === 'transfer_discrepancy').length;

    // Reason category breakdown
    const forkliftLoss = adjustments
      .filter((a) => a.reasonCategory === 'forklift_breakage')
      .reduce((sum, a) => sum + Math.abs(a.totalImpactValue), 0);
    const moistureLoss = adjustments
      .filter((a) => a.reasonCategory === 'moisture_damage')
      .reduce((sum, a) => sum + Math.abs(a.totalImpactValue), 0);
    const transitLoss = adjustments
      .filter((a) => a.reasonCategory === 'transit_loss')
      .reduce((sum, a) => sum + Math.abs(a.totalImpactValue), 0);
    const countLoss = adjustments
      .filter((a) => a.reasonCategory === 'count_error')
      .reduce((sum, a) => sum + Math.abs(a.totalImpactValue), 0);
    const toleranceLoss = adjustments
      .filter((a) => a.reasonCategory === 'normal_tolerance')
      .reduce((sum, a) => sum + Math.abs(a.totalImpactValue), 0);

    const totalDamageValue = forkliftLoss + moistureLoss + transitLoss + countLoss + toleranceLoss || 1;

    return {
      pendingCount,
      pendingLossValue,
      pendingNetSqm,
      appliedCount,
      rejectedCount,
      lossCount,
      stocktakeSourceCount,
      transferSourceCount,
      forkliftLoss,
      moistureLoss,
      transitLoss,
      countLoss,
      toleranceLoss,
      totalDamageValue,
    };
  }, [adjustments]);

  // Handlers for Drawer & Actions
  const handleOpenDrawer = useCallback((item: StockAdjustment) => {
    setDrawerAdjustment(item);
    setDrawerOpen(true);
  }, []);

  const handleOpenQuickApprove = useCallback((item: StockAdjustment) => {
    setQuickAdjustment(item);
    setQuickApproveModalOpen(true);
  }, []);

  const handleConfirmQuickApprove = useCallback((
    adjustment: StockAdjustment,
    account: AccountingAccount,
    notes: string,
  ) => {
    ownerStore.approveAdjustment(adjustment.id, account, notes.trim() || undefined);
    message.success(`Đã phê duyệt phiếu ${adjustment.code} và định khoản vào TK [${account}]!`);
    setQuickApproveModalOpen(false);
    refreshList();
  }, [refreshList]);

  const handleOpenReject = useCallback((item: StockAdjustment) => {
    setRejectAdjustment(item);
    setRejectModalOpen(true);
  }, []);

  const handleConfirmReject = useCallback((adjustment: StockAdjustment, reason: string) => {
    ownerStore.rejectAdjustment(adjustment.id, reason);
    message.warning(`Đã từ chối phiếu điều chỉnh ${adjustment.code}!`);
    setRejectModalOpen(false);
    setDrawerOpen(false);
    refreshList();
  }, [refreshList]);

  const handleBatchApprove = useCallback((account: AccountingAccount, notes: string) => {
    if (selectedRowKeys.length === 0) return;
    ownerStore.batchApproveAdjustments(
      selectedRowKeys as string[],
      account,
      notes.trim() || undefined,
    );
    message.success(`Đã phê duyệt ${selectedRowKeys.length} phiếu điều chỉnh và định khoản vào TK [${account}]!`);
    setSelectedRowKeys([]);
    setBatchModalOpen(false);
    refreshList();
  }, [selectedRowKeys, refreshList]);

  const handleDrawerConfirmApprove = useCallback((
    adjustment: StockAdjustment,
    account: AccountingAccount,
    notes: string,
  ) => {
    ownerStore.approveAdjustment(adjustment.id, account, notes.trim() || undefined);
    message.success(`Đã phê duyệt phiếu ${adjustment.code} và đồng bộ thẻ kho thành công!`);
    setDrawerOpen(false);
    refreshList();
  }, [refreshList]);

  const handleOpenPrintModal = useCallback((item: StockAdjustment) => {
    setPrintAdjustment(item);
    setPrintModalOpen(true);
  }, []);

  const handleOpenPhotoModal = useCallback((photos: EvidencePhoto[], slipCode: string) => {
    if (!photos || photos.length === 0) {
      message.info('Phiếu này chưa đính kèm ảnh hiện trường.');
      return;
    }
    setPhotoList(photos);
    setPhotoSlipCode(slipCode);
    setPhotoModalOpen(true);
  }, []);

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      {/* 1. Header Section */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between pb-1">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
              <AuditOutlined /> Quản lý tồn kho gạch • Cân đối thẻ kho
            </span>
            <span className="text-xs font-semibold text-text-muted">
              Phê duyệt chênh lệch & hạch toán chi phí
            </span>
            {isWarehouse && assignedWarehouseName && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-bg-neutral px-3 py-1 text-xs font-semibold text-brand border border-border-divider">
                Kho phụ trách: {assignedWarehouseName}
              </span>
            )}
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Yêu Cầu Điều Chỉnh Tồn Kho (Stock Adjustments)
          </h1>
          <p className="text-xs text-text-secondary leading-relaxed">
            Cân đối số dư sổ sách và thực tế do hao hụt định mức, nứt vỡ khi bốc dỡ/vận chuyển, hoặc sai số kiểm kê định kỳ. Phê duyệt sẽ ghi thẻ kho và định khoản kế toán ngay lập tức.
          </p>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 pt-1 flex-wrap">
          <Button
            variant="primary"
            size="md"
            leftIcon={<PlusOutlined />}
            onClick={() => setCreateModalOpen(true)}
            className="font-bold text-xs shadow-xs"
          >
            Lập phiếu điều chỉnh
          </Button>

          {canApprove && (
            <Button
              variant="outline"
              size="md"
              leftIcon={<ReloadOutlined />}
              onClick={handleResetMockData}
              className="text-xs font-semibold"
            >
              Dữ liệu mẫu
            </Button>
          )}

          {canApprove && selectedRowKeys.length > 0 && (
            <Button
              variant="primary"
              size="md"
              onClick={() => setBatchModalOpen(true)}
              className="font-bold text-xs shadow-xs"
              leftIcon={<CheckCircleOutlined />}
            >
              Duyệt {selectedRowKeys.length} phiếu đã chọn
            </Button>
          )}

          <Button
            variant="outline"
            size="md"
            onClick={refreshList}
            leftIcon={<SyncOutlined />}
            className="text-xs text-text-secondary"
          >
            Làm mới
          </Button>
        </div>
      </div>

      {/* 2. Interactive KPI Metric Cards Strip & Analytics */}
      <AdjustmentKpiCards
        stats={stats}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        showAnalytics={showAnalytics}
        onToggleAnalytics={() => setShowAnalytics(!showAnalytics)}
      />

      {/* 3. Main List View (Tabs, Table, Filters, Search) */}
      <AdjustmentListView
        adjustments={adjustments}
        filtered={filtered}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedWarehouse={selectedWarehouse}
        onSelectWarehouse={setSelectedWarehouse}
        selectedSourceType={selectedSourceType}
        onSelectSourceType={setSelectedSourceType}
        selectedReasonCategory={selectedReasonCategory}
        onSelectReasonCategory={setSelectedReasonCategory}
        selectedSeverity={selectedSeverity}
        onSelectSeverity={setSelectedSeverity}
        lossOnly={lossOnly}
        onToggleLossOnly={setLossOnly}
        selectedRowKeys={selectedRowKeys}
        onSelectRowKeys={setSelectedRowKeys}
        stats={stats}
        warehouseOptions={warehouseOptions}
        hasActiveFilters={hasActiveFilters}
        clearAllFilters={clearAllFilters}
        clearAdvancedFilters={clearAdvancedFilters}
        onOpenDrawer={handleOpenDrawer}
        onQuickApprove={handleOpenQuickApprove}
        onOpenPrint={handleOpenPrintModal}
        onOpenPhotos={handleOpenPhotoModal}
        canApprove={canApprove}
      />

      {/* 4. Details View (680px Drawer) */}
      <AdjustmentDetailDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        adjustment={drawerAdjustment}
        onApprove={handleDrawerConfirmApprove}
        onReject={handleOpenReject}
        onPrint={handleOpenPrintModal}
        onOpenPhotos={handleOpenPhotoModal}
        canApprove={canApprove}
      />

      {/* 5. Create Popup Modal */}
      <CreateAdjustmentModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreated={refreshList}
      />

      {/* 6. Approval & Action Modals */}
      <QuickApproveModal
        open={quickApproveModalOpen}
        onClose={() => setQuickApproveModalOpen(false)}
        adjustment={quickAdjustment}
        onConfirm={handleConfirmQuickApprove}
      />

      <RejectModal
        open={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        adjustment={rejectAdjustment}
        onConfirm={handleConfirmReject}
      />

      <BatchApproveModal
        open={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        selectedCount={selectedRowKeys.length}
        onConfirm={handleBatchApprove}
      />

      <PrintAdjustmentModal
        open={printModalOpen}
        onClose={() => setPrintModalOpen(false)}
        adjustment={printAdjustment}
      />

      <EvidencePhotoModal
        open={photoModalOpen}
        onClose={() => setPhotoModalOpen(false)}
        photos={photoList}
        slipCode={photoSlipCode}
      />
    </div>
  );
};
