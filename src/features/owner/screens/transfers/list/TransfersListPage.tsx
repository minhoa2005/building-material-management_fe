import React, { useState, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircleOutlined,
  DownloadOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { Button, message } from '@shared/ui';
import { useCurrentRole, getCurrentUser } from '@shared/hooks';
import { ownerStore } from '@features/owner/ownerStore';
import type { StockTransfer, TransferEvidence } from '@features/owner/ownerTypes';
import {
  TransfersKpiStrip,
  TransfersSearchDrawer,
  TransfersTableCard,
  TransferReviewDrawer,
  TransferApprovalModals,
} from './components';

export const TransfersListPage: React.FC = () => {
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

  const [transfers, setTransfers] = useState<StockTransfer[]>(() => ownerStore.getTransfers());

  // Active Tab (defaults to 'discrepancy_pending' if pending exists, else 'all')
  const [activeTab, setActiveTab] = useState<string>(() => {
    const urlTab = searchParams.get('tab');
    if (urlTab) return urlTab;
    const list = ownerStore.getTransfers();
    return list.some((t) => t.status === 'discrepancy_pending') ? 'discrepancy_pending' : 'all';
  });

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFromWh, setSelectedFromWh] = useState('all');
  const [selectedToWh, setSelectedToWh] = useState('all');
  const [selectedResolution, setSelectedResolution] = useState('all');
  const [discrepancyOnly, setDiscrepancyOnly] = useState(false);

  // Selection state for batch processing
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  // Advanced Search Drawer state
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [draftFromWh, setDraftFromWh] = useState('all');
  const [draftToWh, setDraftToWh] = useState('all');
  const [draftResolution, setDraftResolution] = useState('all');
  const [draftDiscrepancyOnly, setDraftDiscrepancyOnly] = useState(false);

  // Review Drawer state (680px)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTransfer, setDrawerTransfer] = useState<StockTransfer | null>(null);
  const [drawerTab, setDrawerTab] = useState('overview');
  const [resolutionChoice, setResolutionChoice] = useState<'source_loss' | 'dest_excess' | 'transit_damage' | 'tone_calibre_mismatch' | 'recount'>('transit_damage');
  const [drawerNotes, setDrawerNotes] = useState('');

  // Quick Approve Modal
  const [quickApproveModalOpen, setQuickApproveModalOpen] = useState(false);
  const [quickTransfer, setQuickTransfer] = useState<StockTransfer | null>(null);
  const [quickResolution, setQuickResolution] = useState<'source_loss' | 'dest_excess' | 'transit_damage' | 'tone_calibre_mismatch' | 'recount'>('transit_damage');
  const [quickNotes, setQuickNotes] = useState('');

  // Reject Modal (Yêu cầu đếm lại)
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectTransfer, setRejectTransfer] = useState<StockTransfer | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Batch Approve Modal
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchResolution, setBatchResolution] = useState<'source_loss' | 'dest_excess' | 'transit_damage' | 'tone_calibre_mismatch' | 'recount'>('transit_damage');
  const [batchNotes, setBatchNotes] = useState('');

  // Evidence Preview Modal
  const [evidenceModalOpen, setEvidenceModalOpen] = useState(false);
  const [evidenceList, setEvidenceList] = useState<TransferEvidence[]>([]);
  const [evidenceContext, setEvidenceContext] = useState<{ code: string; route: string; driver?: string } | null>(null);
  const [selectedEvidenceIndex, setSelectedEvidenceIndex] = useState(0);

  // Currency Formatter
  const formatVND = useCallback((num: number) => {
    return new Intl.NumberFormat('vi-VN').format(Math.round(num)) + ' đ';
  }, []);

  // Distinct Warehouses
  const warehouseOptions = useMemo(() => {
    const set = new Set<string>();
    transfers.forEach((t) => {
      set.add(t.fromWarehouse);
      set.add(t.toWarehouse);
    });
    return Array.from(set);
  }, [transfers]);

  // Aggregate KPI metrics
  const stats = useMemo(() => {
    const pendingTransfers = transfers.filter((t) => t.status === 'discrepancy_pending');
    const pendingCount = pendingTransfers.length;
    const pendingLossValue = pendingTransfers.reduce(
      (acc, t) => acc + (t.discrepancy?.diffValue || 0),
      0,
    );

    const transitDamageList = transfers.filter(
      (t) => t.discrepancy?.resolvedType === 'transit_damage' || t.discrepancy?.proposal?.includes('vận chuyển'),
    );
    const transitDamageVal = transitDamageList.reduce((acc, t) => acc + (t.discrepancy?.diffValue || 0), 0);

    const sourceLossList = transfers.filter(
      (t) => t.discrepancy?.resolvedType === 'source_loss' || t.discrepancy?.faultParty === 'source_warehouse',
    );
    const sourceLossVal = sourceLossList.reduce((acc, t) => acc + (t.discrepancy?.diffValue || 0), 0);

    const completedCount = transfers.filter((t) => t.status === 'completed').length;
    const rejectedCount = transfers.filter((t) => t.status === 'rejected').length;

    const totalSqmVolume = transfers.reduce((acc, t) => acc + (t.totalSqm || 150), 0);
    const totalBoxesVolume = transfers.reduce((acc, t) => acc + (t.totalBoxes || 100), 0);

    return {
      pendingCount,
      pendingLossValue,
      transitDamageVal,
      sourceLossVal,
      completedCount,
      rejectedCount,
      totalSqmVolume,
      totalBoxesVolume,
    };
  }, [transfers]);

  // Count active advanced filters
  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (selectedFromWh !== 'all') count++;
    if (selectedToWh !== 'all') count++;
    if (selectedResolution !== 'all') count++;
    if (discrepancyOnly) count++;
    return count;
  }, [selectedFromWh, selectedToWh, selectedResolution, discrepancyOnly]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || activeAdvancedCount > 0 || activeTab !== 'discrepancy_pending';

  // Open & Apply Advanced Search
  const handleOpenAdvancedSearch = useCallback(() => {
    setDraftFromWh(selectedFromWh);
    setDraftToWh(selectedToWh);
    setDraftResolution(selectedResolution);
    setDraftDiscrepancyOnly(discrepancyOnly);
    setAdvancedSearchOpen(true);
  }, [selectedFromWh, selectedToWh, selectedResolution, discrepancyOnly]);

  const handleApplyAdvancedSearch = useCallback(() => {
    setSelectedFromWh(draftFromWh);
    setSelectedToWh(draftToWh);
    setSelectedResolution(draftResolution);
    setDiscrepancyOnly(draftDiscrepancyOnly);
    setAdvancedSearchOpen(false);
  }, [draftFromWh, draftToWh, draftResolution, draftDiscrepancyOnly]);

  const clearAllFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedFromWh('all');
    setSelectedToWh('all');
    setSelectedResolution('all');
    setDiscrepancyOnly(false);
    setDraftFromWh('all');
    setDraftToWh('all');
    setDraftResolution('all');
    setDraftDiscrepancyOnly(false);
    setActiveTab('all');
  }, []);

  const clearAdvancedFilters = useCallback(() => {
    setSelectedFromWh('all');
    setSelectedToWh('all');
    setSelectedResolution('all');
    setDiscrepancyOnly(false);
    setDraftFromWh('all');
    setDraftToWh('all');
    setDraftResolution('all');
    setDraftDiscrepancyOnly(false);
  }, []);

  // Filtered transfers
  const filteredTransfers = useMemo(() => {
    return transfers.filter((t) => {
      // Tab filter
      if (activeTab === 'discrepancy_pending' && t.status !== 'discrepancy_pending') return false;
      if (activeTab === 'completed' && t.status !== 'completed') return false;
      if (activeTab === 'rejected' && t.status !== 'rejected') return false;
      if (activeTab === 'transit_damage' && t.discrepancy?.resolvedType !== 'transit_damage' && !t.discrepancy?.proposal?.includes('vận chuyển')) return false;
      if (activeTab === 'source_loss' && t.discrepancy?.resolvedType !== 'source_loss' && t.discrepancy?.faultParty !== 'source_warehouse') return false;
      if (activeTab === 'tone_calibre_mismatch' && t.discrepancy?.resolvedType !== 'tone_calibre_mismatch' && !t.discrepancy?.reason?.includes('Calibre')) return false;

      // Dropdown filters
      if (selectedFromWh !== 'all' && t.fromWarehouse !== selectedFromWh) return false;
      if (selectedToWh !== 'all' && t.toWarehouse !== selectedToWh) return false;
      if (selectedResolution !== 'all' && t.discrepancy?.resolvedType !== selectedResolution) return false;
      if (discrepancyOnly && (!t.discrepancy || t.discrepancy.diffValue <= 0)) return false;

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchCode = t.code.toLowerCase().includes(q);
        const matchFrom = t.fromWarehouse.toLowerCase().includes(q);
        const matchTo = t.toWarehouse.toLowerCase().includes(q);
        const matchDriver = (t.driverName || '').toLowerCase().includes(q);
        const matchPlate = (t.vehiclePlate || '').toLowerCase().includes(q);
        const matchItem = t.discrepancy
          ? t.discrepancy.productName.toLowerCase().includes(q) ||
            t.discrepancy.productSku.toLowerCase().includes(q) ||
            t.discrepancy.lotNumber.toLowerCase().includes(q) ||
            t.discrepancy.reason.toLowerCase().includes(q)
          : false;

        if (!matchCode && !matchFrom && !matchTo && !matchDriver && !matchPlate && !matchItem) {
          return false;
        }
      }

      // Filter by assigned warehouse for warehouse staff
      if (isWarehouse && assignedWarehouseName) {
        const matchFromWh =
          t.fromWarehouse.toLowerCase().includes(assignedWarehouseName.toLowerCase()) ||
          assignedWarehouseName.toLowerCase().includes(t.fromWarehouse.toLowerCase());
        const matchToWh =
          t.toWarehouse.toLowerCase().includes(assignedWarehouseName.toLowerCase()) ||
          assignedWarehouseName.toLowerCase().includes(t.toWarehouse.toLowerCase());
        if (!matchFromWh && !matchToWh) return false;
      }

      return true;
    });
  }, [
    transfers,
    activeTab,
    selectedFromWh,
    selectedToWh,
    selectedResolution,
    discrepancyOnly,
    searchQuery,
    isWarehouse,
    assignedWarehouseName,
  ]);

  // Selected Pending Items for Batch Processing
  const selectedPendingItems = useMemo(() => {
    return transfers.filter((t) => selectedRowKeys.includes(t.id) && t.status === 'discrepancy_pending');
  }, [transfers, selectedRowKeys]);

  const selectedTotalLoss = useMemo(() => {
    return selectedPendingItems.reduce((acc, t) => acc + (t.discrepancy?.diffValue || 0), 0);
  }, [selectedPendingItems]);

  // Handle open Drawer
  const handleOpenDrawer = useCallback((item: StockTransfer) => {
    setDrawerTransfer(item);
    setDrawerTab('overview');
    setResolutionChoice(item.discrepancy?.resolvedType || 'transit_damage');
    setDrawerNotes(item.discrepancy?.notes || item.approvalNotes || item.discrepancy?.proposal || '');
    setDrawerOpen(true);
  }, []);

  // Confirm Drawer Approval
  const handleConfirmDrawerApproval = useCallback(() => {
    if (!drawerTransfer) return;
    ownerStore.approveTransferDiscrepancy(
      drawerTransfer.id,
      resolutionChoice,
      drawerNotes.trim() || undefined,
    );
    const updated = ownerStore.getTransfers();
    setTransfers(updated);
    setDrawerOpen(false);
    message.success(
      `Đã phê duyệt xử lý chênh lệch phiếu chuyển kho ${drawerTransfer.code}! Hệ thống tự động sinh phiếu điều chỉnh kho.`,
    );
  }, [drawerTransfer, resolutionChoice, drawerNotes]);

  // Quick Approve
  const handleOpenQuickApprove = useCallback((item: StockTransfer) => {
    setQuickTransfer(item);
    setQuickResolution(item.discrepancy?.resolvedType || 'transit_damage');
    setQuickNotes(item.discrepancy?.proposal || '');
    setQuickApproveModalOpen(true);
  }, []);

  const handleConfirmQuickApprove = useCallback(() => {
    if (!quickTransfer) return;
    ownerStore.approveTransferDiscrepancy(
      quickTransfer.id,
      quickResolution,
      quickNotes.trim() || 'Store Owner duyệt theo đề xuất thủ kho',
    );
    const updated = ownerStore.getTransfers();
    setTransfers(updated);
    setQuickApproveModalOpen(false);
    message.success(`Đã phê duyệt hướng xử lý cho chuyến ${quickTransfer.code}!`);
  }, [quickTransfer, quickResolution, quickNotes]);

  // Reject / Request Recount
  const handleOpenReject = useCallback((item: StockTransfer) => {
    setRejectTransfer(item);
    setRejectReason('');
    setRejectModalOpen(true);
  }, []);

  const handleConfirmReject = useCallback(() => {
    if (!rejectTransfer) return;
    if (!rejectReason.trim()) {
      message.error('Bắt buộc phải nhập lý do yêu cầu kiểm đếm lại!');
      return;
    }
    ownerStore.rejectTransferDiscrepancy(rejectTransfer.id, rejectReason.trim());
    const updated = ownerStore.getTransfers();
    setTransfers(updated);
    setRejectModalOpen(false);
    setDrawerOpen((prev) => (drawerTransfer?.id === rejectTransfer.id ? false : prev));
    message.warning(`Đã trả phiếu ${rejectTransfer.code} về kho để kiểm đếm lại.`);
  }, [rejectTransfer, rejectReason, drawerTransfer]);

  // Batch Approve
  const handleOpenBatchApprove = useCallback(() => {
    if (selectedPendingItems.length === 0) {
      message.warning('Vui lòng chọn ít nhất 1 chuyến chuyển kho chờ duyệt!');
      return;
    }
    setBatchResolution('transit_damage');
    setBatchNotes('');
    setBatchModalOpen(true);
  }, [selectedPendingItems.length]);

  const handleConfirmBatchApprove = useCallback(() => {
    const ids = selectedPendingItems.map((t) => t.id);
    ownerStore.batchApproveTransferDiscrepancies(
      ids,
      batchResolution,
      batchNotes.trim() || 'Duyệt đồng loạt xử lý chênh lệch chuyển kho',
    );
    const updated = ownerStore.getTransfers();
    setTransfers(updated);
    setSelectedRowKeys([]);
    setBatchModalOpen(false);
    message.success(`Đã phê duyệt đồng loạt ${ids.length} chuyến chuyển kho!`);
  }, [selectedPendingItems, batchResolution, batchNotes]);

  // Reset Mock Data
  const handleResetMockData = useCallback(() => {
    const fresh = ownerStore.resetTransfers();
    setTransfers(fresh);
    setActiveTab('discrepancy_pending');
    setSelectedRowKeys([]);
    message.success('Đã khôi phục dữ liệu mẫu điều chuyển kho (gồm các chuyến chênh lệch cần quyết định)!');
  }, []);

  // Evidence Preview
  const handleViewEvidence = useCallback((item: StockTransfer) => {
    if (item.evidencePhotos && item.evidencePhotos.length > 0) {
      setEvidenceList(item.evidencePhotos);
    } else {
      setEvidenceList([
        {
          id: 'tev-default-1',
          title: 'Ảnh thùng gạch vỡ trên xe',
          description: `Hiện trường kiểm đếm khi mở bạt xe ${item.vehiclePlate || '29C-842.15'} tại kho đích`,
          tag: 'Hiện trường vận chuyển',
        },
      ]);
    }
    setEvidenceContext({
      code: item.code,
      route: `${item.fromWarehouse} -> ${item.toWarehouse}`,
      driver: item.driverName,
    });
    setSelectedEvidenceIndex(0);
    setEvidenceModalOpen(true);
  }, []);

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
        {/* 1. Header with Title & Quick Batch Actions */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between pb-1">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-bold text-brand">
                <SafetyCertificateOutlined /> Điều Vận & Logistics Liên Kho
              </span>
              <span className="text-xs font-semibold text-text-muted">
                Độc quyền quyết định chênh lệch: Store Owner
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-text-main">
              Điều Chuyển Kho & Xử Lý Chênh Lệch Gạch
            </h1>
            <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
              Kiểm soát hư hao, bể vỡ khi xe tải vận chuyển gạch giữa Kho Tổng và các chi nhánh. Phân định trách nhiệm (vận chuyển / kho xuất / kiểm đếm lại) và tự động sinh phiếu điều chỉnh kho kế toán.
            </p>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap sm:shrink-0 pt-1">
            <Button
              variant="outline"
              size="md"
              leftIcon={<ReloadOutlined />}
              onClick={handleResetMockData}
              className="text-xs font-semibold"
            >
              Dữ liệu mẫu
            </Button>

            {selectedPendingItems.length > 0 && (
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
              onClick={() => message.info('Đang xuất báo cáo tổn thất & chênh lệch chuyển kho tháng 10/2026 sang Excel...')}
              className="text-xs font-semibold"
            >
              Xuất Báo Cáo
            </Button>
          </div>
        </div>

        {/* 2. Interactive KPI Metrics Strip (5 Cards) - 60-30-10 rule */}
        <TransfersKpiStrip
          stats={stats}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          formatVND={formatVND}
        />

        {/* 3. Batch Selection Toolbar (if any rows selected) */}
        {canApprove && selectedRowKeys.length > 0 && (
          <div className="flex items-center justify-between bg-brand-light border border-border-brand rounded-xl px-5 py-3 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-xs sm:text-sm text-brand">
                Đã chọn <strong className="text-sm sm:text-base font-black">{selectedRowKeys.length}</strong> chuyến
                {selectedPendingItems.length > 0 && (
                  <span> ({selectedPendingItems.length} chuyến chờ xử lý, tổng giá trị chênh lệch: <strong className="font-mono">{formatVND(selectedTotalLoss)}</strong>)</span>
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
                  Duyệt xử lý đồng loạt ngay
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
        <TransfersTableCard
          totalCount={transfers.length}
          filteredTransfers={filteredTransfers}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          selectedFromWh={selectedFromWh}
          setSelectedFromWh={setSelectedFromWh}
          selectedToWh={selectedToWh}
          setSelectedToWh={setSelectedToWh}
          selectedResolution={selectedResolution}
          setSelectedResolution={setSelectedResolution}
          discrepancyOnly={discrepancyOnly}
          setDiscrepancyOnly={setDiscrepancyOnly}
          activeAdvancedCount={activeAdvancedCount}
          hasActiveFilters={hasActiveFilters}
          clearAllFilters={clearAllFilters}
          clearAdvancedFilters={clearAdvancedFilters}
          handleOpenAdvancedSearch={handleOpenAdvancedSearch}
          selectedRowKeys={selectedRowKeys}
          setSelectedRowKeys={setSelectedRowKeys}
          handleOpenDrawer={handleOpenDrawer}
          handleOpenQuickApprove={handleOpenQuickApprove}
          handleViewEvidence={handleViewEvidence}
          formatVND={formatVND}
          pendingCount={stats.pendingCount}
          completedCount={stats.completedCount}
          rejectedCount={stats.rejectedCount}
          canApprove={canApprove}
        />

        {/* 5. Right Slide-over Advanced Search Drawer */}
        <TransfersSearchDrawer
          open={advancedSearchOpen}
          onClose={() => setAdvancedSearchOpen(false)}
          onApply={handleApplyAdvancedSearch}
          onReset={clearAdvancedFilters}
          draftFromWh={draftFromWh}
          setDraftFromWh={setDraftFromWh}
          draftToWh={draftToWh}
          setDraftToWh={setDraftToWh}
          draftResolution={draftResolution}
          setDraftResolution={setDraftResolution}
          draftDiscrepancyOnly={draftDiscrepancyOnly}
          setDraftDiscrepancyOnly={setDraftDiscrepancyOnly}
          warehouseOptions={warehouseOptions}
        />

        {/* 6. Review & Approval Drawer (680px Width) */}
        <TransferReviewDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          transfer={drawerTransfer}
          drawerTab={drawerTab}
          setDrawerTab={setDrawerTab}
          resolutionChoice={resolutionChoice}
          setResolutionChoice={setResolutionChoice}
          drawerNotes={drawerNotes}
          setDrawerNotes={setDrawerNotes}
          onConfirmApproval={handleConfirmDrawerApproval}
          onOpenReject={handleOpenReject}
          onViewEvidencePhoto={(idx) => {
            if (drawerTransfer) {
              setEvidenceList(drawerTransfer.evidencePhotos || []);
              setEvidenceContext({
                code: drawerTransfer.code,
                route: `${drawerTransfer.fromWarehouse} -> ${drawerTransfer.toWarehouse}`,
                driver: drawerTransfer.driverName,
              });
              setSelectedEvidenceIndex(idx);
              setEvidenceModalOpen(true);
            }
          }}
          formatVND={formatVND}
          canApprove={canApprove}
        />

        {/* 7-10. Approval & Evidence Modals */}
        <TransferApprovalModals
          quickApproveModalOpen={quickApproveModalOpen}
          onCloseQuickApprove={() => setQuickApproveModalOpen(false)}
          quickTransfer={quickTransfer}
          quickResolution={quickResolution}
          setQuickResolution={setQuickResolution}
          quickNotes={quickNotes}
          setQuickNotes={setQuickNotes}
          onConfirmQuickApprove={handleConfirmQuickApprove}
          batchModalOpen={batchModalOpen}
          onCloseBatchModal={() => setBatchModalOpen(false)}
          selectedPendingItems={selectedPendingItems}
          selectedTotalLoss={selectedTotalLoss}
          batchResolution={batchResolution}
          setBatchResolution={setBatchResolution}
          batchNotes={batchNotes}
          setBatchNotes={setBatchNotes}
          onConfirmBatchApprove={handleConfirmBatchApprove}
          rejectModalOpen={rejectModalOpen}
          onCloseRejectModal={() => setRejectModalOpen(false)}
          rejectTransfer={rejectTransfer}
          rejectReason={rejectReason}
          setRejectReason={setRejectReason}
          onConfirmReject={handleConfirmReject}
          evidenceModalOpen={evidenceModalOpen}
          onCloseEvidenceModal={() => setEvidenceModalOpen(false)}
          evidenceList={evidenceList}
          evidenceContext={evidenceContext}
          selectedEvidenceIndex={selectedEvidenceIndex}
          setSelectedEvidenceIndex={setSelectedEvidenceIndex}
          formatVND={formatVND}
        />
      </div>
  );
};
