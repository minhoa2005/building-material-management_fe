import React, { useState, useMemo } from 'react';
import {
  AlertOutlined,
  AuditOutlined,
  CameraOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  DollarOutlined,
  DownloadOutlined,
  EyeOutlined,
  FileDoneOutlined,
  PictureOutlined,
  ReloadOutlined,
  RollbackOutlined,
  SafetyCertificateOutlined,
  ShopOutlined,
  SyncOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  AdvancedSearchDrawer,
  Button,
  Card,
  Checkbox,
  Dialog,
  Drawer,
  EmptyState,
  Input,
  SearchFilterInput,
  Select,
  Table,
  Tabs,
  Tag,
  Tooltip,
  message,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { ownerStore } from '@features/owner/ownerStore';
import type {
  SupplierReturnOrder,
  SupplierReturnEvidence,
  DefectType,
} from '@features/owner/ownerTypes';

export const SupplierReturnsPage: React.FC = () => {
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
  const [drawerTab, setDrawerTab] = useState('overview');
  const [compensationChoice, setCompensationChoice] = useState<'debt_deduction' | 'exchange' | 'refund'>('debt_deduction');
  const [applyPenalty, setApplyPenalty] = useState(false);
  const [drawerNotes, setDrawerNotes] = useState('');
  const [drawerApprovedQtys, setDrawerApprovedQtys] = useState<Record<string, number>>({});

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
  const formatVND = (num: number) => {
    return new Intl.NumberFormat('vi-VN').format(Math.round(num)) + ' đ';
  };

  // Distinct Filter Options
  const supplierOptions = useMemo(() => {
    return Array.from(new Set(returns.map((r) => r.supplierName)));
  }, [returns]);

  const warehouseOptions = useMemo(() => {
    return Array.from(new Set(returns.map((r) => r.warehouseName).filter(Boolean) as string[]));
  }, [returns]);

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

  // Filter Handler
  const handleOpenAdvancedSearch = () => {
    setDraftSupplier(selectedSupplier);
    setDraftCompensation(selectedCompensation);
    setDraftDefectType(selectedDefectType);
    setDraftSeverity(selectedSeverity);
    setDraftWarehouse(selectedWarehouse);
    setDraftHighDefectOnly(highDefectOnly);
    setAdvancedSearchOpen(true);
  };

  const handleApplyAdvancedSearch = () => {
    setSelectedSupplier(draftSupplier);
    setSelectedCompensation(draftCompensation);
    setSelectedDefectType(draftDefectType);
    setSelectedSeverity(draftSeverity);
    setSelectedWarehouse(draftWarehouse);
    setHighDefectOnly(draftHighDefectOnly);
    setAdvancedSearchOpen(false);
  };

  const clearAllFilters = () => {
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
  };

  const clearAdvancedFilters = () => {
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
  };

  // Filtered List
  const filteredReturns = useMemo(() => {
    return returns.filter((r) => {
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
  ]);

  // Selected Pending Items for Batch Actions
  const selectedPendingItems = useMemo(() => {
    return returns.filter((r) => selectedRowKeys.includes(r.id) && r.status === 'pending');
  }, [returns, selectedRowKeys]);

  const selectedTotalValue = useMemo(() => {
    return selectedPendingItems.reduce((acc, r) => acc + r.returnTotalValue, 0);
  }, [selectedPendingItems]);

  // Handle open Review Drawer
  const handleOpenDrawer = (order: SupplierReturnOrder) => {
    setDrawerReturn(order);
    setDrawerTab('overview');
    setCompensationChoice(order.compensationType || (order.supplierDefectRate90d > 2.0 ? 'debt_deduction' : 'exchange'));
    setApplyPenalty(order.supplierDefectRate90d > 2.0);
    setDrawerNotes(order.approvalNotes || order.notes || '');

    const initialQtys: Record<string, number> = {};
    order.items.forEach((i) => {
      initialQtys[i.id] = i.approvedQty !== undefined ? i.approvedQty : i.requestedQty;
    });
    setDrawerApprovedQtys(initialQtys);

    setDrawerOpen(true);
  };

  // Confirm Approval from Drawer
  const handleConfirmDrawerApproval = () => {
    if (!drawerReturn) return;
    ownerStore.approveSupplierReturn(
      drawerReturn.id,
      compensationChoice,
      drawerNotes.trim() || undefined,
      applyPenalty,
      drawerApprovedQtys,
    );
    const updated = ownerStore.getSupplierReturns();
    setReturns(updated);
    setDrawerOpen(false);
    message.success(
      `Đã phê duyệt xuất trả hàng NCC cho phiếu ${drawerReturn.code} (${formatVND(
        drawerReturn.returnTotalValue,
      )})!`,
    );
  };

  // Quick Approve
  const handleOpenQuickApprove = (item: SupplierReturnOrder) => {
    setQuickApproveItem(item);
    setQuickCompensation('debt_deduction');
    setQuickNotes('');
    setQuickApproveModalOpen(true);
  };

  const handleConfirmQuickApprove = () => {
    if (!quickApproveItem) return;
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
  };

  // Reject
  const handleOpenReject = (item: SupplierReturnOrder) => {
    setRejectItem(item);
    setRejectReason('');
    setRejectModalOpen(true);
  };

  const handleConfirmReject = () => {
    if (!rejectItem) return;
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
  };

  // Batch Approve
  const handleOpenBatchApprove = () => {
    if (selectedPendingItems.length === 0) {
      message.warning('Vui lòng chọn ít nhất 1 phiếu chờ duyệt!');
      return;
    }
    setBatchCompensation('debt_deduction');
    setBatchNotes('');
    setBatchModalOpen(true);
  };

  const handleConfirmBatchApprove = () => {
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
  };

  // Reset Mock Data
  const handleResetMockData = () => {
    const fresh = ownerStore.resetSupplierReturns();
    setReturns(fresh);
    setActiveTab('pending');
    setSelectedRowKeys([]);
    message.success('Đã khôi phục dữ liệu mẫu phiếu trả hàng NCC (bao gồm 3 phiếu chờ duyệt)!');
  };

  // Open Evidence Preview Modal
  const handleViewEvidence = (item: SupplierReturnOrder) => {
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
    setSelectedEvidenceIndex(0);
    setEvidenceModalOpen(true);
  };

  // Helper Defect Label
  const renderDefectTag = (defectType?: DefectType, severity?: 'critical' | 'major' | 'minor') => {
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
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${colorClass}`}>
        {severity === 'critical' && <span className="w-1.5 h-1.5 rounded-full bg-status-error animate-pulse" />}
        {label}
      </span>
    );
  };

  // Table Columns
  const columns: ColumnsType<SupplierReturnOrder> = [
    {
      title: 'Mã Phiếu & Ngày Lập',
      key: 'code',
      width: 170,
      render: (_, r) => (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <span
              className="font-mono font-bold text-brand hover:underline cursor-pointer"
              onClick={() => handleOpenDrawer(r)}
            >
              {r.code}
            </span>
          </div>
          <div className="text-[11px] text-text-muted flex items-center gap-1">
            <ClockCircleOutlined className="text-[10px]" />
            {r.createdAt}
          </div>
          {r.warehouseName && (
            <div className="text-[10px] text-text-secondary inline-block px-1.5 py-0.2 bg-bg-neutral rounded border border-border-divider">
              {r.warehouseName}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Nhà Cung Cấp & Tỉ Lệ Lỗi KCS',
      key: 'supplier',
      width: 250,
      render: (_, r) => {
        const isHighDefect = r.supplierDefectRate90d > 2.0;
        return (
          <div className="space-y-1.5">
            <div className="font-semibold text-text-main flex items-center gap-1.5">
              <ShopOutlined className="text-text-muted text-xs" />
              <span>{r.supplierName}</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono font-semibold text-[11px] ${
                  isHighDefect
                    ? 'bg-status-error/15 text-status-error border border-status-error/30'
                    : 'bg-brand-light text-brand border border-border-brand/30'
                }`}
              >
                {isHighDefect && <AlertOutlined className="text-[11px]" />}
                Lỗi 90d: <strong>{r.supplierDefectRate90d}%</strong>
              </span>

              {isHighDefect && (
                <Tooltip title="Tỉ lệ lỗi vượt trần 2.0% theo hợp đồng nguyên tắc đại lý, kích hoạt quyền phạt 5% giá trị lô gạch!">
                  <span className="text-[10px] font-bold text-status-error bg-status-error/10 border border-status-error/30 px-1 rounded">
                    Phạt 5%
                  </span>
                </Tooltip>
              )}
            </div>
            <div className="text-[10px] text-text-muted">
              Đã trả trước đó: <strong>{r.previousReturnsCount} lần</strong> • BB:{' '}
              <span className="font-mono text-brand font-medium">{r.kcsReportCode || 'BBKĐ-01'}</span>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Mặt Hàng & Chi Tiết Lô Gạch Trả',
      key: 'items',
      render: (_, r) => {
        const firstItem = r.items[0];
        const extraItemsCount = r.items.length - 1;
        return (
          <div className="space-y-1.5 py-1">
            {firstItem && (
              <div className="space-y-1">
                <div className="font-semibold text-text-main text-xs line-clamp-1">
                  {firstItem.productName}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-text-muted">
                  <span>
                    Lô: <strong className="font-mono text-brand">{firstItem.lotNumber}</strong>
                  </span>
                  {firstItem.colorTone && (
                    <span>
                      Tone: <strong className="text-text-secondary">{firstItem.colorTone}</strong>
                    </span>
                  )}
                  {firstItem.calibre && (
                    <span>
                      Cỡ: <strong className="font-mono">{firstItem.calibre}</strong>
                    </span>
                  )}
                  {firstItem.palletNo && (
                    <span className="bg-bg-neutral px-1.5 py-0.2 rounded font-mono text-[10px]">
                      {firstItem.palletNo}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="font-bold text-text-main">
                    {firstItem.boxesCount || firstItem.requestedQty} hộp
                  </span>
                  {firstItem.totalSqm && (
                    <span className="text-text-muted text-[11px]">
                      ({firstItem.totalSqm.toFixed(1)} m²)
                    </span>
                  )}
                  {renderDefectTag(firstItem.defectType, firstItem.defectSeverity)}
                </div>

                <div className="text-[11px] text-text-muted italic line-clamp-1">
                  &quot;{firstItem.reason}&quot;
                </div>
              </div>
            )}

            {extraItemsCount > 0 && (
              <span className="text-[11px] text-brand font-medium">
                +{extraItemsCount} mặt hàng gạch khác trong phiếu
              </span>
            )}

            <div className="pt-1">
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<CameraOutlined />}
                onClick={() => handleViewEvidence(r)}
                className="!h-6 !px-1.5 text-[11px] text-brand hover:bg-brand-light !border-0 font-medium"
              >
                Xem {r.evidencePhotos?.length || 3} ảnh chứng cứ KCS
              </Button>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Giá Trị Trả & Bồi Hoàn',
      key: 'values',
      width: 190,
      render: (_, r) => (
        <div className="space-y-1">
          <div className="text-sm font-black text-status-error font-mono">
            {formatVND(r.returnTotalValue)}
          </div>
          {r.penaltyApplied && r.penaltyAmount ? (
            <div className="text-[10px] text-status-error font-semibold bg-status-error/10 px-1.5 py-0.5 rounded border border-status-error/30">
              Phạt 5%: +{formatVND(r.penaltyAmount)}
            </div>
          ) : null}
          <div className="text-[11px] text-text-muted">
            Công nợ NCC:{' '}
            <span className="font-mono text-text-secondary">
              {formatVND(r.supplierTotalDebt || 1250000000)}
            </span>
          </div>
        </div>
      ),
    },
    {
      title: 'Hình Thức Bồi Thường',
      key: 'compensation',
      width: 160,
      render: (_, r) => {
        const type = r.compensationType || 'debt_deduction';
        if (type === 'debt_deduction') {
          return (
            <div className="space-y-0.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-light text-brand border border-border-brand/30">
                <DollarOutlined className="text-[10px]" /> Cấn trừ công nợ
              </span>
              <div className="text-[10px] text-text-muted">Giảm trừ kỳ đối soát</div>
            </div>
          );
        }
        if (type === 'exchange') {
          return (
            <div className="space-y-0.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-light text-brand border border-border-brand/30">
                <SyncOutlined className="text-[10px]" /> Đổi lô mới
              </span>
              <div className="text-[10px] text-text-muted">Đúng Tone &amp; Calibre</div>
            </div>
          );
        }
        return (
          <div className="space-y-0.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-light text-brand border border-border-brand/30">
              <RollbackOutlined className="text-[10px]" /> Hoàn tiền mặt
            </span>
            <div className="text-[10px] text-text-muted">Chuyển khoản NCC</div>
          </div>
        );
      },
    },
    {
      title: 'Trạng Thái',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      render: (st: string) => {
        if (st === 'pending') {
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-light text-brand border border-border-brand/30">
              <ClockCircleOutlined className="text-[10px]" /> Chờ duyệt
            </span>
          );
        }
        if (st === 'approved') {
          return (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-light text-brand border border-border-brand/30">
              <CheckCircleOutlined className="text-[10px]" /> Đã duyệt
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-status-error/10 text-status-error border border-status-error/30">
            <CloseCircleOutlined className="text-[10px]" /> Từ chối
          </span>
        );
      },
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      width: 170,
      fixed: 'right',
      render: (_, record) => {
        const isPending = record.status === 'pending';
        return (
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleOpenDrawer(record)}
              leftIcon={<EyeOutlined />}
              className="text-xs"
            >
              {isPending ? 'Thẩm định' : 'Chi tiết'}
            </Button>
            {isPending && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleOpenQuickApprove(record)}
                className="text-xs"
              >
                Duyệt
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="w-full max-w-full space-y-6 px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
      {/* 1. Header with Title & Quick Batch Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between pb-1">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-bold text-brand">
              <SafetyCertificateOutlined /> Nghiệp Vụ Quản Lý Kho & Mua Hàng
            </span>
            <span className="text-xs font-semibold text-text-muted">
              Độc quyền phê duyệt: Store Owner / Giám Đốc
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-text-main">
            Yêu Cầu & Duyệt Trả Hàng Nhà Cung Cấp
          </h1>
          <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
            Thẩm định khuyết tật gạch theo tiêu chuẩn KCS, phê duyệt phương thức bù trừ (cấn trừ công nợ, đổi bù lô mới cùng Tone/Cỡ, hoàn tiền) và chế tài phạt NCC vi phạm chất lượng.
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
            onClick={() => message.info('Đang kết xuất báo cáo tỷ lệ gạch lỗi & đối soát NCC tháng 10/2026 sang Excel...')}
            className="text-xs font-semibold"
          >
            Xuất Báo Cáo NCC
          </Button>
        </div>
      </div>

      {/* 2. Interactive KPI Metrics Strip (5 Cards) - 60-30-10 rule */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 sm:gap-4">
        {/* Card 1: Chờ Duyệt */}
        <div
          onClick={() => setActiveTab('pending')}
          className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
            activeTab === 'pending'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Phiếu Chờ Duyệt
            </span>
            <span className="rounded-full bg-brand-light p-1.5 text-brand">
              <ClockCircleOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-[26px] font-black text-brand tracking-tight">{stats.pendingCount}</span>
            <span className="text-xs font-semibold text-text-muted">phiếu</span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-border-divider/50 flex items-center justify-between text-[11px]">
            <span className="text-text-muted">Giá trị chờ cấn trừ:</span>
            <span className="font-bold text-brand font-mono">{formatVND(stats.pendingValue)}</span>
          </div>
        </div>

        {/* Card 2: Cảnh Báo Lỗi NCC > 2.0% (10% Status Accent) */}
        <div
          onClick={() => {
            setActiveTab('high_defect');
            setHighDefectOnly(true);
          }}
          className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
            activeTab === 'high_defect'
              ? 'border-status-error bg-red-50/40 ring-1 ring-status-error'
              : 'border-border-divider bg-white hover:border-status-error/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-status-error uppercase tracking-wider flex items-center gap-1">
              <WarningOutlined /> Cảnh Báo Lỗi &gt; 2%
            </span>
            <span className="rounded-full bg-status-error/10 p-1.5 text-status-error">
              <AlertOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-[26px] font-black text-status-error tracking-tight">{stats.highDefectCount}</span>
            <span className="text-xs font-semibold text-text-muted">nhà máy</span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-status-error/20 text-[11px] text-text-muted truncate">
            Vượt ngưỡng dung sai • Áp phạt 5%
          </div>
        </div>

        {/* Card 3: Tổng Giá Trị Hàng Trả */}
        <div
          onClick={() => setActiveTab('all')}
          className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
            activeTab === 'all'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Tổng Giá Trị Trả
            </span>
            <span className="rounded-full bg-brand-light p-1.5 text-brand">
              <DollarOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-xl sm:text-[22px] font-black text-text-main font-mono tracking-tight">
              {formatVND(stats.totalValue)}
            </span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-border-divider/50 text-[11px] text-text-muted truncate">
            Lũy kế 6 đợt kiểm định KCS
          </div>
        </div>

        {/* Card 4: Đã Cấn Trừ Công Nợ */}
        <div
          onClick={() => setActiveTab('debt_deduction')}
          className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
            activeTab === 'debt_deduction'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Đã Cấn Trừ Công Nợ
            </span>
            <span className="rounded-full bg-brand-light p-1.5 text-brand">
              <CheckCircleOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-xl sm:text-[22px] font-black text-brand font-mono tracking-tight">
              {formatVND(stats.debtDeductedValue)}
            </span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-border-divider/50 text-[11px] text-text-muted truncate">
            {stats.debtDeductedCount} phiếu đã giảm trừ sổ cái
          </div>
        </div>

        {/* Card 5: Chờ Đổi Lô Hàng Bù */}
        <div
          onClick={() => setActiveTab('exchange')}
          className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
            activeTab === 'exchange'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Chờ Đổi Lô Mới
            </span>
            <span className="rounded-full bg-brand-light p-1.5 text-brand">
              <SyncOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-[26px] font-black text-brand tracking-tight">{stats.exchangeCount}</span>
            <span className="text-xs font-semibold text-text-muted">lô gạch bù</span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-border-divider/50 text-[11px] text-text-muted truncate">
            Nhà máy cam kết chuyến xe tới
          </div>
        </div>
      </div>

      {/* 3. Batch Selection Notification Bar (if any rows selected) */}
      {selectedRowKeys.length > 0 && (
        <div className="flex items-center justify-between bg-brand-light border border-border-brand rounded-xl px-5 py-3 shadow-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-xs sm:text-sm text-brand">
              Đã chọn <strong className="text-sm sm:text-base font-black">{selectedRowKeys.length}</strong> phiếu
              {selectedPendingItems.length > 0 && (
                <span> ({selectedPendingItems.length} phiếu chờ duyệt, tổng giá trị: <strong className="font-mono">{formatVND(selectedTotalValue)}</strong>)</span>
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
                className="text-text-muted hover:text-status-error text-xs font-medium !px-2.5"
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
          rowSelection={{
            selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys(keys),
          }}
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
                  ) : (
                    <Button variant="outline" size="sm" leftIcon={<ReloadOutlined />} onClick={handleResetMockData}>
                      Khôi phục dữ liệu mẫu
                    </Button>
                  )
                }
              />
            ),
          }}
        />
      </Card>

      {/* 5. Right Slide-over Advanced Search Drawer */}
      <AdvancedSearchDrawer
        open={advancedSearchOpen}
        onClose={() => setAdvancedSearchOpen(false)}
        onApply={handleApplyAdvancedSearch}
        onReset={clearAdvancedFilters}
        title="Tìm kiếm & Bộ lọc nâng cao Trả Hàng NCC"
        width={400}
      >
        <div className="flex flex-col gap-4 text-xs">
          <div>
            <label className="block mb-1.5 font-semibold text-text-muted">
              Nhà cung cấp gạch
            </label>
            <Select
              value={draftSupplier}
              onChange={(v) => setDraftSupplier(v as string)}
              options={[
                { value: 'all', label: 'Tất cả nhà cung cấp' },
                ...supplierOptions.map((sup) => ({ value: sup, label: sup })),
              ]}
              className="w-full !h-10"
            />
          </div>

          <div>
            <label className="block mb-1.5 font-semibold text-text-muted">
              Kho lưu giữ hàng lỗi
            </label>
            <Select
              value={draftWarehouse}
              onChange={(v) => setDraftWarehouse(v as string)}
              options={[
                { value: 'all', label: 'Tất cả các kho' },
                ...warehouseOptions.map((wh) => ({ value: wh, label: wh })),
              ]}
              className="w-full !h-10"
            />
          </div>

          <div>
            <label className="block mb-1.5 font-semibold text-text-muted">
              Hình thức xử lý bồi hoàn
            </label>
            <Select
              value={draftCompensation}
              onChange={(v) => setDraftCompensation(v as string)}
              options={[
                { value: 'all', label: 'Tất cả hình thức bồi hoàn' },
                { value: 'debt_deduction', label: 'Cấn trừ công nợ phải trả NCC' },
                { value: 'exchange', label: 'Đổi lô gạch mới cùng Tone/Calibre' },
                { value: 'refund', label: 'Nhà máy hoàn tiền mặt/chuyển khoản' },
              ]}
              className="w-full !h-10"
            />
          </div>

          <div>
            <label className="block mb-1.5 font-semibold text-text-muted">
              Phân loại khuyết tật gạch
            </label>
            <Select
              value={draftDefectType}
              onChange={(v) => setDraftDefectType(v as string)}
              options={[
                { value: 'all', label: 'Tất cả loại khuyết tật' },
                { value: 'chipping', label: 'Mẻ góc & sứt vát cạnh viền' },
                { value: 'warpage', label: 'Cong vênh bề mặt quá dung sai TCVN' },
                { value: 'glaze_crack', label: 'Rạn nứt men sốc nhiệt chân chim' },
                { value: 'shade_mismatch', label: 'Lệch Tone màu bao bì vs thực tế' },
                { value: 'calibre_mismatch', label: 'Sai kích thước cỡ Calibre' },
                { value: 'surface_pinhole', label: 'Lỗ kim & bọt khí mặt men' },
              ]}
              className="w-full !h-10"
            />
          </div>

          <div className="pt-2 border-t border-border-divider">
            <Checkbox
              checked={draftHighDefectOnly}
              onChange={(e) => setDraftHighDefectOnly(e.target.checked)}
              className="font-semibold text-status-error"
            >
              Chỉ xem NCC có tỷ lệ lỗi &gt; 2.0% (Kích hoạt điều khoản phạt)
            </Checkbox>
          </div>
        </div>
      </AdvancedSearchDrawer>

      {/* 6. Review & Approval Drawer (680px Width) */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={
          <div className="flex items-center justify-between gap-3 pr-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-black text-brand text-base">
                  {drawerReturn?.code}
                </span>
                {drawerReturn && (
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-semibold ${
                      drawerReturn.status === 'pending'
                        ? 'bg-brand-light text-brand border border-border-brand/30'
                        : drawerReturn.status === 'approved'
                        ? 'bg-brand-light text-brand border border-border-brand/30'
                        : 'bg-status-error/10 text-status-error border border-status-error/30'
                    }`}
                  >
                    {drawerReturn.status === 'pending'
                      ? 'Chờ duyệt'
                      : drawerReturn.status === 'approved'
                      ? 'Đã duyệt'
                      : 'Đã từ chối'}
                  </span>
                )}
              </div>
              <div className="text-xs font-semibold text-text-secondary mt-0.5">
                {drawerReturn?.supplierName}
              </div>
            </div>
            {drawerReturn?.supplierDefectRate90d && drawerReturn.supplierDefectRate90d > 2.0 && (
              <span className="px-2 py-1 rounded bg-status-error/15 text-status-error border border-status-error/30 text-xs font-bold flex items-center gap-1">
                <WarningOutlined /> Tỉ lệ lỗi 90d: {drawerReturn.supplierDefectRate90d}% (Vượt chuẩn)
              </span>
            )}
          </div>
        }
        width={680}
        footer={
          drawerReturn?.status === 'pending' ? (
            <div className="flex items-center justify-between py-1">
              <Button
                variant="danger-outline"
                size="md"
                onClick={() => handleOpenReject(drawerReturn)}
              >
                Từ chối yêu cầu
              </Button>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="md" onClick={() => setDrawerOpen(false)}>
                  Đóng
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  onClick={handleConfirmDrawerApproval}
                  leftIcon={<CheckCircleOutlined />}
                  className="font-bold shadow-sm"
                >
                  Phê duyệt xuất trả ({formatVND(drawerReturn.returnTotalValue)})
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex justify-end py-1">
              <Button variant="outline" size="md" onClick={() => setDrawerOpen(false)}>
                Đóng
              </Button>
            </div>
          )
        }
      >
        {drawerReturn && (
          <div className="space-y-4">
            {/* Defect Warning Box if supplier error > 2% */}
            {drawerReturn.supplierDefectRate90d > 2.0 && (
              <div className="rounded-xl border border-status-error/30 bg-status-error/5 p-3.5 space-y-1 text-xs">
                <div className="font-bold text-status-error flex items-center gap-1.5">
                  <WarningOutlined />
                  Cảnh báo tỷ lệ lỗi nhà cung cấp vượt ngưỡng hợp đồng
                </div>
                <p className="text-text-secondary leading-relaxed text-[11px]">
                  Tỷ lệ lỗi 90 ngày của {drawerReturn.supplierName} hiện tại là {drawerReturn.supplierDefectRate90d}%, vượt mức cho phép 2.0%. Theo phụ lục HĐ đại lý số PL-CL-2026, Store Owner có quyền áp dụng mức phạt 5% trên tổng giá trị lô hàng xuất trả.
                </p>
              </div>
            )}

            {/* Drawer Subtabs */}
            <Tabs
              activeKey={drawerTab}
              onChange={setDrawerTab}
              items={[
                {
                  key: 'overview',
                  label: (
                    <span className="flex items-center gap-1.5">
                      <ShopOutlined /> 1. Lô Hàng & Kho Lưu
                    </span>
                  ),
                },
                {
                  key: 'kcs_evidence',
                  label: (
                    <span className="flex items-center gap-1.5">
                      <SafetyCertificateOutlined /> 2. Giám Định KCS & Ảnh Lỗi
                    </span>
                  ),
                },
                {
                  key: 'financial',
                  label: (
                    <span className="flex items-center gap-1.5">
                      <DollarOutlined /> 3. Đối Soát & Công Nợ
                    </span>
                  ),
                },
                {
                  key: 'audit_log',
                  label: (
                    <span className="flex items-center gap-1.5">
                      <AuditOutlined /> 4. Nhật Ký Xử Lý
                    </span>
                  ),
                },
              ]}
            />

            {/* TAB 1: OVERVIEW & TILE SPECS */}
            {drawerTab === 'overview' && (
              <div className="space-y-4 text-xs">
                {/* General Info Grid */}
                <div className="grid grid-cols-2 gap-3 p-3.5 bg-bg-neutral/40 rounded-xl border border-border-divider">
                  <div>
                    <span className="text-text-muted">Kho lưu trữ:</span>
                    <p className="font-semibold text-text-main text-sm">{drawerReturn.warehouseName || 'Kho Đông Anh'}</p>
                    <p className="text-[11px] text-text-secondary">{drawerReturn.warehouseZone || 'Khu Cách Ly Kiểm Định'}</p>
                  </div>
                  <div>
                    <span className="text-text-muted">Biên bản giám định:</span>
                    <p className="font-mono font-bold text-brand text-sm">{drawerReturn.kcsReportCode || 'BBKĐ-2026-0042'}</p>
                    <p className="text-[11px] text-text-secondary">Chuyên viên: {drawerReturn.kcsInspector || 'Lê Văn Thắng (KCS)'}</p>
                  </div>
                  <div>
                    <span className="text-text-muted">Ngày lập phiếu:</span>
                    <p className="font-semibold text-text-main">{drawerReturn.createdAt}</p>
                  </div>
                  <div>
                    <span className="text-text-muted">Số lần hoàn trả trước đó:</span>
                    <p className="font-semibold text-text-main">{drawerReturn.previousReturnsCount} lần trong 12 tháng qua</p>
                  </div>
                </div>

                {/* Items Table */}
                <div>
                  <h4 className="font-bold text-text-main mb-2 flex items-center justify-between">
                    <span>Danh sách sản phẩm gạch đề xuất xuất trả ({drawerReturn.items.length}):</span>
                    <span className="text-text-muted font-normal text-[11px]">Đơn vị: Hộp / m²</span>
                  </h4>
                  <div className="space-y-3">
                    {drawerReturn.items.map((item) => (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-xl border border-border-divider bg-white space-y-2.5 shadow-2xs"
                      >
                        <div className="flex justify-between items-start gap-2">
                          <div>
                            <span className="font-bold text-text-main text-sm">{item.productName}</span>
                            <div className="text-text-muted font-mono text-[11px]">SKU: {item.productSku}</div>
                          </div>
                          <span className="font-mono font-bold text-status-error text-sm">
                            {formatVND(item.totalItemValue || item.unitPrice * item.requestedQty)}
                          </span>
                        </div>

                        {/* Ceramic tile technical specs strip */}
                        <div className="grid grid-cols-4 gap-2 p-2 bg-bg-neutral/40 rounded-lg text-[11px]">
                          <div>
                            <span className="text-text-muted block">Mã lô:</span>
                            <span className="font-mono font-bold text-brand">{item.lotNumber}</span>
                          </div>
                          <div>
                            <span className="text-text-muted block">Tone màu:</span>
                            <span className="font-semibold text-text-main">{item.colorTone || 'T02'}</span>
                          </div>
                          <div>
                            <span className="text-text-muted block">Cỡ Calibre:</span>
                            <span className="font-mono font-bold text-text-main">{item.calibre || 'C2'}</span>
                          </div>
                          <div>
                            <span className="text-text-muted block">Pallet lưu:</span>
                            <span className="font-mono text-text-secondary">{item.palletNo || 'PL-01'}</span>
                          </div>
                        </div>

                        {/* Quantity details */}
                        <div className="flex items-center justify-between text-xs pt-1 border-t border-border-divider/50">
                          <div className="flex items-center gap-3">
                            <span>
                              Số hộp đề xuất: <strong>{item.requestedQty} hộp</strong>
                            </span>
                            {item.totalSqm && (
                              <span className="text-text-muted">
                                ({item.totalSqm.toFixed(1)} m² • hệ số {item.sqmPerBox || 1.44} m²/hộp)
                              </span>
                            )}
                          </div>
                          <div className="text-text-muted">
                            Đơn giá: <span className="font-mono text-text-main">{formatVND(item.unitPrice)}</span>/hộp
                          </div>
                        </div>

                        {/* Editable approved quantity if pending */}
                        {drawerReturn.status === 'pending' && (
                          <div className="flex items-center justify-between p-2 rounded bg-brand-light/40 border border-brand/20">
                            <span className="font-semibold text-brand">Số lượng hộp duyệt hoàn trả:</span>
                            <div className="w-28">
                              <Input
                                type="number"
                                min={1}
                                max={item.requestedQty}
                                value={drawerApprovedQtys[item.id] ?? item.requestedQty}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value, 10);
                                  setDrawerApprovedQtys((prev) => ({
                                    ...prev,
                                    [item.id]: isNaN(val) ? 0 : val,
                                  }));
                                }}
                                className="!h-8 text-right font-bold"
                              />
                            </div>
                          </div>
                        )}

                        {/* Reason & Defect */}
                        <div className="text-[11px] p-2 bg-red-50/50 rounded border border-red-100 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-status-error">Lý do KCS:</span>
                            {renderDefectTag(item.defectType, item.defectSeverity)}
                          </div>
                          <p className="text-text-secondary">{item.reason}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: KCS EVIDENCE PHOTOS */}
            {drawerTab === 'kcs_evidence' && (
              <div className="space-y-4 text-xs">
                <div className="p-3 bg-brand-light/30 rounded-xl border border-border-brand space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-brand">
                    <AuditOutlined /> Hồ Sơ Giám Định Kiểm Kê Ban KCS
                  </div>
                  <p className="text-text-secondary">
                    Biên bản số <strong className="font-mono text-brand">{drawerReturn.kcsReportCode}</strong> do chuyên viên KCS kiểm định trực tiếp theo bộ tiêu chuẩn độ phẳng TCVN 7745 &amp; ISO 10545.
                  </p>
                </div>

                <div className="space-y-3">
                  <h4 className="font-bold text-text-main flex items-center justify-between">
                    <span>Ảnh chụp hiện trường &amp; đo đạc khuyết tật ({drawerReturn.evidencePhotos?.length || 3}):</span>
                    <span className="text-text-muted font-normal text-[11px]">Click ảnh để phóng to</span>
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {(drawerReturn.evidencePhotos || [
                      {
                        id: 'ev-demo-1',
                        title: 'Mẻ góc sứt vát cạnh',
                        description: 'Sứt góc 3-5mm do xô lệch pallet',
                        defectSeverity: 'critical' as const,
                        tag: 'Mẻ cạnh',
                      },
                      {
                        id: 'ev-demo-2',
                        title: 'Độ cong vênh tâm',
                        description: 'Độ võng mặt gạch đo bằng dưỡng căn lá > 1.8mm',
                        defectSeverity: 'critical' as const,
                        tag: 'Cong vênh',
                      },
                      {
                        id: 'ev-demo-3',
                        title: 'Rạn men nung chân chim',
                        description: 'Rạn nứt men do sốc nhiệt làm nứt xương gạch',
                        defectSeverity: 'major' as const,
                        tag: 'Rạn men',
                      },
                    ]).map((photo, idx) => (
                      <div
                        key={photo.id}
                        onClick={() => {
                          setEvidenceList(drawerReturn.evidencePhotos || []);
                          setEvidenceContext({
                            code: drawerReturn.code,
                            supplier: drawerReturn.supplierName,
                            inspector: drawerReturn.kcsInspector,
                          });
                          setSelectedEvidenceIndex(idx);
                          setEvidenceModalOpen(true);
                        }}
                        className="cursor-pointer group p-3 rounded-xl border border-border-divider bg-white hover:border-brand hover:shadow-md transition-all flex flex-col justify-between"
                      >
                        <div>
                          <div className="h-28 rounded-lg bg-bg-neutral flex flex-col items-center justify-center p-2 text-center group-hover:bg-brand-light/30 transition-colors">
                            <PictureOutlined className="text-3xl text-brand mb-1.5" />
                            <span className="text-[10px] text-text-muted font-mono">IMG-KCS-00{idx + 1}.JPG</span>
                          </div>
                          <div className="mt-2.5">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-text-main text-xs">{photo.title}</span>
                              <span className="text-[10px] px-1.5 py-0.2 bg-red-100 text-status-error rounded font-semibold">
                                {photo.tag}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-text-muted line-clamp-2">{photo.description}</p>
                          </div>
                        </div>

                        <div className="mt-2 pt-2 border-t border-border-divider/50 flex items-center justify-between text-[11px] text-brand font-medium">
                          <span>Xem chi tiết</span>
                          <CameraOutlined />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-3 rounded-lg border border-border-divider bg-bg-neutral/30 space-y-1">
                  <span className="font-semibold text-text-main">Kết luận thẩm định chất lượng:</span>
                  <p className="text-text-secondary leading-relaxed">
                    Khuyết tật phát sinh từ công đoạn nung và đóng gói xếp pallet tại nhà máy của {drawerReturn.supplierName}, không có dấu hiệu hư hỏng do bảo quản tại kho đại lý. Đủ căn cứ pháp lý để yêu cầu bồi hoàn 100% chi phí.
                  </p>
                </div>
              </div>
            )}

            {/* TAB 3: FINANCIAL SETTLEMENT & DEBT DEDUCTION */}
            {drawerTab === 'financial' && (
              <div className="space-y-4 text-xs">
                {/* Balance Sheet Calculation Card */}
                <div className="p-4 rounded-xl border border-border-divider bg-white space-y-3 shadow-xs">
                  <div className="font-bold text-text-main text-sm flex items-center justify-between border-b border-border-divider pb-2">
                    <span className="flex items-center gap-1.5">
                      <DollarOutlined className="text-brand" /> Sổ Đối Soát Tài Chính Với Nhà Cung Cấp
                    </span>
                    <span className="text-text-muted text-xs font-normal">Đơn vị: VNĐ</span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between text-text-secondary">
                      <span>Dư nợ phải trả hiện hành với {drawerReturn.supplierName}:</span>
                      <span className="font-mono font-bold text-text-main">
                        {formatVND(drawerReturn.supplierTotalDebt || 1250000000)}
                      </span>
                    </div>

                    <div className="flex justify-between text-status-error font-semibold">
                      <span>Giá trị hàng gạch xuất trả giảm trừ (-):</span>
                      <span className="font-mono font-bold">-{formatVND(drawerReturn.returnTotalValue)}</span>
                    </div>

                    {applyPenalty && (
                      <div className="flex justify-between text-status-error font-semibold bg-status-error/10 p-2 rounded border border-status-error/30">
                        <span>Chế tài phạt 5% do tỷ lệ lỗi &gt; 2.0% (+):</span>
                        <span className="font-mono font-bold">
                          +{formatVND(Math.round(drawerReturn.returnTotalValue * 0.05))}
                        </span>
                      </div>
                    )}

                    <div className="pt-2 border-t border-border-divider flex justify-between items-baseline">
                      <div>
                        <span className="font-bold text-brand text-sm">Dư nợ NCC còn lại sau đối soát:</span>
                        <p className="text-[10px] text-text-muted">Cập nhật tự động vào sổ cái kế toán sau khi Store Owner duyệt</p>
                      </div>
                      <span className="font-mono font-black text-brand text-base">
                        {formatVND(
                          (drawerReturn.supplierTotalDebt || 1250000000) -
                            drawerReturn.returnTotalValue -
                            (applyPenalty ? Math.round(drawerReturn.returnTotalValue * 0.05) : 0),
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Compensation Mode Selector */}
                {drawerReturn.status === 'pending' && (
                  <div className="space-y-3 p-3.5 rounded-xl border border-brand/30 bg-brand-light/20">
                    <label className="block font-bold text-brand text-sm">
                      Lựa chọn hình thức xử lý bồi thường:
                    </label>

                    <Select
                      value={compensationChoice}
                      onChange={(v) => setCompensationChoice(v as 'debt_deduction' | 'exchange' | 'refund')}
                      options={[
                        {
                          value: 'debt_deduction',
                          label: 'Trừ thẳng vào công nợ phải trả NCC đối soát kỳ này (Khuyến nghị)',
                        },
                        {
                          value: 'exchange',
                          label: 'Yêu cầu nhà máy giao bù lô hàng mới đúng chuẩn Tone & Calibre',
                        },
                        {
                          value: 'refund',
                          label: 'Yêu cầu nhà máy hoàn tiền chuyển khoản vào tài khoản công ty',
                        },
                      ]}
                      className="w-full"
                    />

                    {drawerReturn.supplierDefectRate90d > 2.0 && (
                      <div className="pt-2">
                        <Checkbox
                          checked={applyPenalty}
                          onChange={(e) => setApplyPenalty(e.target.checked)}
                          className="font-bold text-status-error"
                        >
                          Áp dụng phạt hợp đồng 5% giá trị hàng lỗi ({formatVND(Math.round(drawerReturn.returnTotalValue * 0.05))})
                        </Checkbox>
                      </div>
                    )}

                    <div>
                      <label className="block font-semibold text-text-main mb-1">
                        Ghi chú chỉ đạo Store Owner:
                      </label>
                      <Input.TextArea
                        value={drawerNotes}
                        onChange={(e) => setDrawerNotes(e.target.value)}
                        placeholder="VD: Cấn trừ vào đợt thanh toán ủy nhiệm chi ngày 25/10/2026..."
                        rows={2}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: AUDIT LOG & TIMELINE */}
            {drawerTab === 'audit_log' && (
              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-xl border border-border-divider bg-white space-y-4">
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-brand-light text-brand flex items-center justify-center font-bold text-xs shrink-0">
                      1
                    </span>
                    <div>
                      <span className="font-bold text-text-main">Tiếp nhận &amp; Bốc dỡ hàng tại kho</span>
                      <p className="text-text-muted text-[11px]">06/10/2026 08:30 • Thủ kho phát hiện dấu hiệu mẻ vát cạnh pallet</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-brand-light text-brand flex items-center justify-center font-bold text-xs shrink-0">
                      2
                    </span>
                    <div>
                      <span className="font-bold text-text-main">Ban KCS lập biên bản kiểm định hiện trường</span>
                      <p className="text-text-muted text-[11px]">{drawerReturn.createdAt} • Chuyên viên {drawerReturn.kcsInspector} ký lập biên bản số {drawerReturn.kcsReportCode}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-brand-light text-brand flex items-center justify-center font-bold text-xs shrink-0">
                      3
                    </span>
                    <div>
                      <span className="font-bold text-text-main">Gửi khiếu nại tới Nhà máy &amp; Chuyển vào Khu Cách Ly</span>
                      <p className="text-text-muted text-[11px]">Hàng hóa lưu tạm tại {drawerReturn.warehouseZone || 'Khu Cách Ly Ô K2'} chờ xuất trả</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                        drawerReturn.status === 'approved'
                          ? 'bg-brand text-white'
                          : drawerReturn.status === 'rejected'
                          ? 'bg-status-error text-white'
                          : 'bg-brand-light text-brand border border-border-brand/30'
                      }`}
                    >
                      4
                    </span>
                    <div>
                      <span className="font-bold text-text-main">Phê duyệt của Store Owner</span>
                      <p className="text-text-muted text-[11px]">
                        {drawerReturn.status === 'pending'
                          ? 'Đang chờ Store Owner phê duyệt phương thức bồi hoàn tài chính'
                          : drawerReturn.status === 'approved'
                          ? `Đã phê duyệt hình thức ${drawerReturn.compensationType === 'debt_deduction' ? 'Cấn trừ công nợ' : 'Đổi lô mới'}`
                          : `Đã từ chối: ${drawerReturn.rejectionReason}`}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* 7. Quick Approve Modal */}
      <Dialog
        open={quickApproveModalOpen}
        onClose={() => setQuickApproveModalOpen(false)}
        title="Duyệt nhanh yêu cầu trả hàng NCC"
        width={500}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setQuickApproveModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="primary" onClick={handleConfirmQuickApprove}>
              Xác nhận phê duyệt
            </Button>
          </div>
        }
      >
        {quickApproveItem && (
          <div className="space-y-3 py-2 text-xs">
            <div className="p-3 bg-brand-light/30 rounded-xl border border-border-brand space-y-1">
              <div className="flex justify-between items-center">
                <span className="font-mono font-bold text-brand">{quickApproveItem.code}</span>
                <span className="font-mono font-bold text-status-error">
                  {formatVND(quickApproveItem.returnTotalValue)}
                </span>
              </div>
              <p className="font-semibold text-text-main">{quickApproveItem.supplierName}</p>
              <p className="text-text-muted text-[11px]">
                Tỉ lệ lỗi 90d: <strong>{quickApproveItem.supplierDefectRate90d}%</strong> • Kho: {quickApproveItem.warehouseName}
              </p>
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">
                Phương thức bồi thường:
              </label>
              <Select
                value={quickCompensation}
                onChange={(v) => setQuickCompensation(v as 'debt_deduction' | 'exchange' | 'refund')}
                options={[
                  { value: 'debt_deduction', label: 'Cấn trừ công nợ phải trả NCC (Khuyến nghị)' },
                  { value: 'exchange', label: 'Đổi lô hàng mới cùng Tone & Calibre' },
                  { value: 'refund', label: 'Hoàn tiền mặt / Chuyển khoản' },
                ]}
                className="w-full"
              />
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">Ghi chú duyệt:</label>
              <Input.TextArea
                value={quickNotes}
                onChange={(e) => setQuickNotes(e.target.value)}
                placeholder="VD: Duyệt trừ công nợ đối soát thanh toán kỳ 1..."
                rows={2}
              />
            </div>
          </div>
        )}
      </Dialog>

      {/* 8. Batch Approve Modal */}
      <Dialog
        open={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        title={`Phê duyệt đồng loạt ${selectedPendingItems.length} phiếu trả hàng NCC`}
        width={550}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setBatchModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="primary" onClick={handleConfirmBatchApprove} leftIcon={<CheckCircleOutlined />}>
              Xác nhận duyệt ({formatVND(selectedTotalValue)})
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <p className="text-text-secondary">
            Bạn đang thực hiện phê duyệt hàng loạt cho <strong>{selectedPendingItems.length}</strong> phiếu trả hàng nhà cung cấp chờ duyệt:
          </p>

          <div className="max-h-40 overflow-y-auto space-y-1.5 p-2 bg-bg-neutral/40 rounded-xl border border-border-divider">
            {selectedPendingItems.map((item) => (
              <div key={item.id} className="flex justify-between items-center text-xs p-1.5 bg-white rounded border border-border-divider/50">
                <span className="font-mono font-bold text-brand">{item.code}</span>
                <span className="text-text-main truncate max-w-[200px]">{item.supplierName}</span>
                <span className="font-mono font-bold text-status-error">{formatVND(item.returnTotalValue)}</span>
              </div>
            ))}
          </div>

          <div className="flex justify-between items-center p-2.5 bg-brand-light/30 rounded-lg border border-brand/20">
            <span className="font-bold text-brand">Tổng giá trị cấn trừ:</span>
            <span className="font-mono font-black text-brand text-base">{formatVND(selectedTotalValue)}</span>
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">
              Phương thức áp dụng cho tất cả phiếu:
            </label>
            <Select
              value={batchCompensation}
              onChange={(v) => setBatchCompensation(v as 'debt_deduction' | 'exchange' | 'refund')}
              options={[
                { value: 'debt_deduction', label: 'Cấn trừ công nợ phải trả NCC (Khuyến nghị)' },
                { value: 'exchange', label: 'Yêu cầu giao bù lô mới cùng quy cách' },
                { value: 'refund', label: 'Nhà máy hoàn tiền chuyển khoản' },
              ]}
              className="w-full"
            />
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">Ghi chú phê duyệt:</label>
            <Input.TextArea
              value={batchNotes}
              onChange={(e) => setBatchNotes(e.target.value)}
              placeholder="VD: Duyệt đồng loạt cấn trừ công nợ kỳ đối soát tháng 10/2026..."
              rows={2}
            />
          </div>
        </div>
      </Dialog>

      {/* 9. Reject Modal */}
      <Dialog
        open={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title="Từ chối yêu cầu xuất trả hàng NCC"
        width={450}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setRejectModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="danger" onClick={handleConfirmReject}>
              Xác nhận từ chối
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <p className="text-text-secondary">
            Bắt buộc phải nhập lý do từ chối để bộ phận kho và kế toán nắm rõ nguyên nhân xử lý nội bộ.
          </p>

          {/* Quick preset reasons */}
          <div>
            <span className="text-[11px] text-text-muted block mb-1">Gợi ý lý do từ chối nhanh:</span>
            <div className="flex flex-wrap gap-1">
              {[
                'Lỗi vỡ do va quệt xe nâng nội bộ kho',
                'Quá hạn khiếu nại 15 ngày theo hợp đồng',
                'Độ phẳng nằm trong dung sai cho phép TCVN',
              ].map((reason) => (
                <span
                  key={reason}
                  onClick={() => setRejectReason(reason)}
                  className="cursor-pointer px-2 py-0.5 rounded bg-bg-neutral hover:bg-brand-light text-[11px] text-text-secondary border border-border-divider"
                >
                  {reason}
                </span>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">
              Lý do từ chối <span className="text-status-error">*</span>:
            </label>
            <Input.TextArea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Nhập lý do chi tiết..."
              rows={3}
            />
          </div>
        </div>
      </Dialog>

      {/* 10. Evidence Photo Viewer Dialog */}
      <Dialog
        open={evidenceModalOpen}
        onClose={() => setEvidenceModalOpen(false)}
        title="Biên Bản Giám Định KCS &amp; Ảnh Lỗi Gạch Hiện Trường"
        width={650}
        footer={
          <div className="flex justify-between items-center pt-2 border-t border-border-divider">
            <span className="text-xs text-text-muted">
              Ảnh {selectedEvidenceIndex + 1} / {evidenceList.length}
            </span>
            <Button variant="outline" onClick={() => setEvidenceModalOpen(false)}>
              Đóng
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          {evidenceContext && (
            <div className="p-2.5 bg-bg-neutral/40 rounded-lg flex items-center justify-between text-xs">
              <div>
                <span className="font-mono font-bold text-brand mr-2">{evidenceContext.code}</span>
                <span className="text-text-secondary">{evidenceContext.supplier}</span>
              </div>
              <span className="text-text-muted text-[11px]">
                KCS: {evidenceContext.inspector || 'Nguyễn Văn Tuấn'}
              </span>
            </div>
          )}

          {/* Active Photo Detail Box */}
          {evidenceList[selectedEvidenceIndex] && (
            <div className="space-y-2">
              <div className="h-56 rounded-xl bg-bg-neutral border border-border-divider flex flex-col items-center justify-center p-4 text-center">
                <PictureOutlined className="text-5xl text-brand mb-2 opacity-80" />
                <span className="text-sm font-bold text-text-main">
                  {evidenceList[selectedEvidenceIndex].title}
                </span>
                <span className="text-xs text-text-muted mt-1 max-w-md">
                  {evidenceList[selectedEvidenceIndex].description}
                </span>
                <div className="mt-3 flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-status-error/15 text-status-error text-[11px] font-bold border border-status-error/30">
                    {evidenceList[selectedEvidenceIndex].tag}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white text-text-muted text-[11px] border border-border-divider font-mono">
                    Độ lệch: Vượt ngưỡng TCVN
                  </span>
                </div>
              </div>

              {/* Thumbnails */}
              {evidenceList.length > 1 && (
                <div className="flex gap-2 pt-2 overflow-x-auto">
                  {evidenceList.map((photo, idx) => (
                    <Button
                      key={photo.id}
                      variant="ghost"
                      onClick={() => setSelectedEvidenceIndex(idx)}
                      className={`!h-auto !p-2 !block rounded-lg border text-center transition-all flex-1 min-w-[120px] ${
                        selectedEvidenceIndex === idx
                          ? '!border-brand !bg-brand-light ring-1 ring-brand'
                          : '!border-border-divider !bg-white hover:!border-text-muted'
                      }`}
                    >
                      <CameraOutlined className="text-sm text-brand mb-1 block mx-auto" />
                      <span className="text-[11px] font-semibold text-text-main line-clamp-1 block">
                        {photo.title}
                      </span>
                      <span className="text-[10px] text-text-muted block">{photo.tag}</span>
                    </Button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="p-2.5 rounded bg-brand-light border border-brand/20 text-brand text-[11px] flex items-center gap-2">
            <FileDoneOutlined className="text-sm shrink-0" />
            <span>
              Kết luận thẩm định: Lỗi do công đoạn phân loại và đóng gói tại nhà máy sản xuất, đủ điều kiện đối soát giảm trừ công nợ 100%.
            </span>
          </div>
        </div>
      </Dialog>
    </div>
  );
};
