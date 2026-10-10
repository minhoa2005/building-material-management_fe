import React, { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertOutlined,
  ArrowRightOutlined,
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
  SwapOutlined,
  TruckOutlined,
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
  message,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { ownerStore } from '@features/owner/ownerStore';
import type {
  StockTransfer,
  TransferEvidence,
} from '@features/owner/ownerTypes';

export const TransfersListPage: React.FC = () => {
  const [searchParams] = useSearchParams();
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
  const formatVND = (num: number) => {
    return new Intl.NumberFormat('vi-VN').format(Math.round(num)) + ' đ';
  };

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
  const handleOpenAdvancedSearch = () => {
    setDraftFromWh(selectedFromWh);
    setDraftToWh(selectedToWh);
    setDraftResolution(selectedResolution);
    setDraftDiscrepancyOnly(discrepancyOnly);
    setAdvancedSearchOpen(true);
  };

  const handleApplyAdvancedSearch = () => {
    setSelectedFromWh(draftFromWh);
    setSelectedToWh(draftToWh);
    setSelectedResolution(draftResolution);
    setDiscrepancyOnly(draftDiscrepancyOnly);
    setAdvancedSearchOpen(false);
  };

  const clearAllFilters = () => {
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
  };

  const clearAdvancedFilters = () => {
    setSelectedFromWh('all');
    setSelectedToWh('all');
    setSelectedResolution('all');
    setDiscrepancyOnly(false);
    setDraftFromWh('all');
    setDraftToWh('all');
    setDraftResolution('all');
    setDraftDiscrepancyOnly(false);
  };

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
  ]);

  // Selected Pending Items for Batch Processing
  const selectedPendingItems = useMemo(() => {
    return transfers.filter((t) => selectedRowKeys.includes(t.id) && t.status === 'discrepancy_pending');
  }, [transfers, selectedRowKeys]);

  const selectedTotalLoss = useMemo(() => {
    return selectedPendingItems.reduce((acc, t) => acc + (t.discrepancy?.diffValue || 0), 0);
  }, [selectedPendingItems]);

  // Handle open Drawer
  const handleOpenDrawer = (item: StockTransfer) => {
    setDrawerTransfer(item);
    setDrawerTab('overview');
    setResolutionChoice(item.discrepancy?.resolvedType || 'transit_damage');
    setDrawerNotes(item.discrepancy?.notes || item.approvalNotes || item.discrepancy?.proposal || '');
    setDrawerOpen(true);
  };

  // Confirm Drawer Approval
  const handleConfirmDrawerApproval = () => {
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
  };

  // Quick Approve
  const handleOpenQuickApprove = (item: StockTransfer) => {
    setQuickTransfer(item);
    setQuickResolution(item.discrepancy?.resolvedType || 'transit_damage');
    setQuickNotes(item.discrepancy?.proposal || '');
    setQuickApproveModalOpen(true);
  };

  const handleConfirmQuickApprove = () => {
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
  };

  // Reject / Request Recount
  const handleOpenReject = (item: StockTransfer) => {
    setRejectTransfer(item);
    setRejectReason('');
    setRejectModalOpen(true);
  };

  const handleConfirmReject = () => {
    if (!rejectTransfer) return;
    if (!rejectReason.trim()) {
      message.error('Bắt buộc phải nhập lý do yêu cầu kiểm đếm lại!');
      return;
    }
    ownerStore.rejectTransferDiscrepancy(rejectTransfer.id, rejectReason.trim());
    const updated = ownerStore.getTransfers();
    setTransfers(updated);
    setRejectModalOpen(false);
    if (drawerOpen && drawerTransfer?.id === rejectTransfer.id) {
      setDrawerOpen(false);
    }
    message.warning(`Đã trả phiếu ${rejectTransfer.code} về kho để kiểm đếm lại.`);
  };

  // Batch Approve
  const handleOpenBatchApprove = () => {
    if (selectedPendingItems.length === 0) {
      message.warning('Vui lòng chọn ít nhất 1 chuyến chuyển kho chờ duyệt!');
      return;
    }
    setBatchResolution('transit_damage');
    setBatchNotes('');
    setBatchModalOpen(true);
  };

  const handleConfirmBatchApprove = () => {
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
  };

  // Reset Mock Data
  const handleResetMockData = () => {
    const fresh = ownerStore.resetTransfers();
    setTransfers(fresh);
    setActiveTab('discrepancy_pending');
    setSelectedRowKeys([]);
    message.success('Đã khôi phục dữ liệu mẫu điều chuyển kho (gồm các chuyến chênh lệch cần quyết định)!');
  };

  // Evidence Preview
  const handleViewEvidence = (item: StockTransfer) => {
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
  };

  // Resolution Tag Helper
  const renderResolutionTag = (resType?: string) => {
    switch (resType) {
      case 'transit_damage':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-status-error/10 text-status-error border border-status-error/20">
            <TruckOutlined className="text-[10px]" /> Vỡ do vận chuyển
          </span>
        );
      case 'source_loss':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-status-error/10 text-status-error border border-status-error/20">
            <WarningOutlined className="text-[10px]" /> Thất thoát kho xuất
          </span>
        );
      case 'dest_excess':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-brand-light text-brand border border-border-brand/30">
            <CheckCircleOutlined className="text-[10px]" /> Nhận thừa kho đích
          </span>
        );
      case 'tone_calibre_mismatch':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-bg-neutral text-text-main border border-border-divider">
            <RollbackOutlined className="text-[10px]" /> Sai Tone/Calibre (Chuyển trả)
          </span>
        );
      case 'recount':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-bg-neutral text-text-secondary border border-border-divider">
            <ClockCircleOutlined className="text-[10px]" /> Yêu cầu đếm lại
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-bg-neutral text-text-muted border border-border-divider">
            Chưa xác định
          </span>
        );
    }
  };

  // Table Columns
  const columns: ColumnsType<StockTransfer> = [
    {
      title: 'Mã Phiếu & Thời Gian',
      key: 'code',
      width: 170,
      render: (_, r) => (
        <div className="space-y-1">
          <Button
            variant="link"
            size="sm"
            className="!h-auto !p-0 font-mono font-bold text-brand hover:underline"
            onClick={() => handleOpenDrawer(r)}
          >
            {r.code}
          </Button>
          <div className="text-[11px] text-text-muted flex items-center gap-1">
            <ClockCircleOutlined className="text-[10px]" />
            {r.transferDate}
          </div>
          {r.createdAdjustmentCode && (
            <div className="text-[10px] text-brand font-mono font-semibold bg-brand-light px-1.5 py-0.2 rounded border border-border-brand/30 inline-block">
              {r.createdAdjustmentCode}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Tuyến Đường & Phương Tiện',
      key: 'route',
      width: 275,
      render: (_, r) => (
        <div className="space-y-1.5">
          <div className="font-semibold text-text-main text-xs flex items-center gap-1.5">
            <span className="truncate max-w-[125px]">{r.fromWarehouse}</span>
            <SwapOutlined className="text-brand shrink-0 text-xs mx-0.5" />
            <span className="truncate max-w-[125px]">{r.toWarehouse}</span>
          </div>

          <div className="text-[11px] text-text-muted flex items-center gap-1.5">
            <TruckOutlined className="text-text-secondary" />
            <span className="font-mono font-bold text-text-main">{r.vehiclePlate || '29C-842.15'}</span>
            <span>•</span>
            <span>{r.driverName || 'Nguyễn Văn Hùng'}</span>
          </div>

          <div className="flex items-center gap-2 text-[10px] text-text-secondary">
            {r.distanceKm && <span>Cự ly: {r.distanceKm} km</span>}
            {r.totalBoxes && <span>• Tổng tải: {r.totalBoxes} hộp ({r.totalSqm?.toFixed(1)} m²)</span>}
          </div>
        </div>
      ),
    },
    {
      title: 'Mặt Hàng & Chi Tiết Chênh Lệch',
      key: 'discrepancy',
      width: 310,
      render: (_, r) => {
        if (!r.discrepancy) {
          return (
            <div className="space-y-1 text-xs">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-brand-light text-brand border border-border-brand/30">
                <CheckCircleOutlined className="text-[10px]" /> Khớp 100% số lượng
              </span>
              <div className="text-[11px] text-text-muted">
                {r.totalBoxes || 80} hộp • {r.totalSqm || 115.2} m² không phát sinh hư hỏng
              </div>
            </div>
          );
        }

        const d = r.discrepancy;
        const isLoss = d.diffQty < 0;

        return (
          <div className="space-y-1.5 py-1 text-xs">
            <div className="font-semibold text-text-main line-clamp-1">
              {d.productName}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] text-text-muted">
              <span>
                Lô: <strong className="font-mono text-brand">{d.lotNumber}</strong>
              </span>
              {d.colorTone && <span>Tone: <strong>{d.colorTone}</strong></span>}
              {d.calibre && <span>Cỡ: <strong className="font-mono">{d.calibre}</strong></span>}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-text-secondary flex items-center">
                Xuất: <strong>{d.exportQty}</strong> • Nhận: <strong>{d.importQty}</strong> <ArrowRightOutlined className="text-[10px] mx-1 text-text-muted" />
              </span>
              <span className={`font-mono font-bold ${isLoss ? 'text-status-error' : 'text-brand'}`}>
                {isLoss ? `Thiếu ${Math.abs(d.diffQty)} hộp` : `Thừa ${d.diffQty} hộp`}
              </span>
              <span className="font-mono font-bold text-status-error">
                ({formatVND(d.diffValue)})
              </span>
            </div>

            <div className="text-[11px] text-text-muted italic line-clamp-1">
              "{d.reason}"
            </div>

            <div className="pt-0.5">
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<CameraOutlined />}
                onClick={() => handleViewEvidence(r)}
                className="!h-6 !px-1.5 text-[11px] text-brand hover:bg-brand-light !border-0 font-medium"
              >
                Xem {r.evidencePhotos?.length || 2} ảnh hiện trường vỡ gạch
              </Button>
            </div>
          </div>
        );
      },
    },
    {
      title: 'Lịch Sử Tuyến (90 ngày)',
      key: 'history',
      width: 180,
      render: (_, r) => (
        <div className="text-[11px] text-text-muted space-y-1">
          <div>
            Số lần lệch: <strong className={r.discrepancyHistoryCount90d > 1 ? 'text-status-error' : 'text-text-main'}>
              {r.discrepancyHistoryCount90d} lần
            </strong>
          </div>
          <div>
            Lũy kế thiệt hại:{' '}
            <strong className="text-status-error font-mono">
              {formatVND(r.cumulativeDiscrepancyValue)}
            </strong>
          </div>
        </div>
      ),
    },
    {
      title: 'Trạng Thái & Hướng Xử Lý',
      key: 'status',
      width: 170,
      render: (_, r) => {
        if (r.status === 'discrepancy_pending') {
          return (
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-light text-brand border border-border-brand/30">
                <ClockCircleOutlined className="text-[10px]" /> Chênh lệch chờ duyệt
              </span>
              <div className="text-[10px] text-text-muted">Đề xuất: {r.discrepancy?.proposal ? 'Vỡ do xe' : 'Đếm lại'}</div>
            </div>
          );
        }

        if (r.status === 'completed') {
          return (
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-light text-brand border border-border-brand/30">
                <CheckCircleOutlined className="text-[10px]" /> Đã hoàn tất
              </span>
              {r.discrepancy && (
                <div>{renderResolutionTag(r.discrepancy.resolvedType)}</div>
              )}
            </div>
          );
        }

        return (
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-status-error/10 text-status-error border border-status-error/30">
              <CloseCircleOutlined className="text-[10px]" /> Yêu cầu đếm lại
            </span>
            <div className="text-[10px] text-text-muted line-clamp-1">{r.rejectionReason}</div>
          </div>
        );
      },
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      width: 160,
      fixed: 'right',
      render: (_, record) => {
        const isPending = record.status === 'discrepancy_pending';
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 sm:gap-4">
        {/* Card 1: Chênh Lệch Chờ Duyệt */}
        <div
          onClick={() => setActiveTab('discrepancy_pending')}
          className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
            activeTab === 'discrepancy_pending'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Chênh Lệch Chờ Quyết
            </span>
            <span className="rounded-full bg-brand-light p-1.5 text-brand">
              <ClockCircleOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-[26px] font-black text-brand tracking-tight">{stats.pendingCount}</span>
            <span className="text-xs font-semibold text-text-muted">chuyến xe</span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-border-divider/50 flex items-center justify-between text-[11px]">
            <span className="text-text-muted">Tổn thất ước tính:</span>
            <span className="font-bold text-brand font-mono">{formatVND(stats.pendingLossValue)}</span>
          </div>
        </div>

        {/* Card 2: Thiệt Hại Vỡ Vận Chuyển (10% Status Accent) */}
        <div
          onClick={() => setActiveTab('transit_damage')}
          className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
            activeTab === 'transit_damage'
              ? 'border-status-error bg-red-50/40 ring-1 ring-status-error'
              : 'border-border-divider bg-white hover:border-status-error/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-status-error uppercase tracking-wider flex items-center gap-1">
              <TruckOutlined /> Vỡ Do Vận Chuyển
            </span>
            <span className="rounded-full bg-status-error/10 p-1.5 text-status-error">
              <AlertOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-xl sm:text-[22px] font-black text-status-error font-mono tracking-tight">
              {formatVND(stats.transitDamageVal)}
            </span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-status-error/20 text-[11px] text-text-muted truncate">
            Đổ pallet, tài xế hỗ trợ bồi thường
          </div>
        </div>

        {/* Card 3: Thất Thoát Kho Xuất */}
        <div
          onClick={() => setActiveTab('source_loss')}
          className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
            activeTab === 'source_loss'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Lệch Đếm Kho Xuất
            </span>
            <span className="rounded-full bg-brand-light p-1.5 text-brand">
              <WarningOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-xl sm:text-[22px] font-black text-brand font-mono tracking-tight">
              {formatVND(stats.sourceLossVal)}
            </span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-border-divider/50 text-[11px] text-text-muted truncate">
            Bốc thiếu gạch tại kệ kho nguồn
          </div>
        </div>

        {/* Card 4: Chuyển Kho Hoàn Tất */}
        <div
          onClick={() => setActiveTab('completed')}
          className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
            activeTab === 'completed'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Hoàn Tất Khớp 100%
            </span>
            <span className="rounded-full bg-brand-light p-1.5 text-brand">
              <CheckCircleOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-[26px] font-black text-brand tracking-tight">{stats.completedCount}</span>
            <span className="text-xs font-semibold text-text-muted">chuyến an toàn</span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-border-divider/50 text-[11px] text-text-muted truncate">
            Không phát sinh khiếu nại vỡ
          </div>
        </div>

        {/* Card 5: Tổng Sản Lượng Điều Chuyển */}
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
              Tổng Sản Lượng Chuyển
            </span>
            <span className="rounded-full bg-brand-light p-1.5 text-brand">
              <SwapOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-[26px] font-black text-brand tracking-tight">{stats.totalBoxesVolume}</span>
            <span className="text-xs font-semibold text-text-muted">hộp ({stats.totalSqmVolume.toFixed(0)} m²)</span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-border-divider/50 text-[11px] text-text-muted truncate">
            Luân chuyển điều phối liên chi nhánh
          </div>
        </div>
      </div>

      {/* 3. Batch Selection Toolbar (if any rows selected) */}
      {selectedRowKeys.length > 0 && (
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
      <Card className="border-border-divider p-0 overflow-hidden shadow-xs rounded-xl">
        {/* Toolbar */}
        <div className="px-5 py-4 sm:px-6 border-b border-border-divider flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-xs sm:text-sm text-text-secondary whitespace-nowrap">
              Tìm thấy <strong className="text-brand font-bold text-sm sm:text-base">{filteredTransfers.length}</strong> / {transfers.length} chuyến chuyển kho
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
                placeholder="Tìm mã phiếu, kho xuất, kho đích, lái xe, biển số..."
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
            {selectedFromWh !== 'all' && (
              <Tag
                closable
                onClose={() => setSelectedFromWh('all')}
                className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
              >
                Kho xuất: {selectedFromWh}
              </Tag>
            )}
            {selectedToWh !== 'all' && (
              <Tag
                closable
                onClose={() => setSelectedToWh('all')}
                className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
              >
                Kho đích: {selectedToWh}
              </Tag>
            )}
            {selectedResolution !== 'all' && (
              <Tag
                closable
                onClose={() => setSelectedResolution('all')}
                className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
              >
                Hướng xử lý: {selectedResolution}
              </Tag>
            )}
            {discrepancyOnly && (
              <Tag
                closable
                onClose={() => setDiscrepancyOnly(false)}
                className="rounded-full bg-red-100 border-red-300 text-status-error text-[11px] px-2.5 py-0.5 font-bold"
              >
                Chỉ hiện chuyến có chênh lệch
              </Tag>
            )}
          </div>
        )}

        {/* Segment Tabs */}
        <div className="px-5 pt-3 sm:px-6 sm:pt-4 border-b border-border-divider bg-bg-neutral/15">
          <Tabs
            activeKey={activeTab}
            onChange={(k) => setActiveTab(k)}
            items={[
              {
                key: 'discrepancy_pending',
                label: (
                  <span className="flex items-center gap-1.5 font-semibold text-xs sm:text-sm">
                    Chênh lệch chờ duyệt
                    <span className="rounded-full bg-brand-light px-2 py-0.5 text-[11px] font-bold text-brand">
                      {stats.pendingCount}
                    </span>
                  </span>
                ),
              },
              {
                key: 'completed',
                label: `Đã hoàn tất (${stats.completedCount})`,
              },
              {
                key: 'transit_damage',
                label: 'Vỡ do vận chuyển',
              },
              {
                key: 'source_loss',
                label: 'Thất thoát kho nguồn',
              },
              {
                key: 'tone_calibre_mismatch',
                label: 'Sai Tone/Calibre',
              },
              {
                key: 'rejected',
                label: `Yêu cầu đếm lại (${stats.rejectedCount})`,
              },
              {
                key: 'all',
                label: `Tất cả chuyến (${transfers.length})`,
              },
            ]}
          />
        </div>

        {/* Table */}
        <Table<StockTransfer>
          rowSelection={{
            selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys(keys),
          }}
          columns={columns}
          dataSource={filteredTransfers}
          rowKey="id"
          pagination={false}
          className="overflow-x-auto"
          locale={{
            emptyText: (
              <EmptyState
                description="Không tìm thấy chuyến chuyển kho nào phù hợp với bộ lọc hiện tại"
                action={
                  hasActiveFilters ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSearchQuery('');
                        clearAdvancedFilters();
                      }}
                    >
                      Xóa bộ lọc
                    </Button>
                  ) : undefined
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
        title="Tìm kiếm & Bộ lọc nâng cao Chuyển Kho"
        width={400}
      >
        <div className="flex flex-col gap-4 text-xs">
          <div>
            <label className="block mb-1.5 font-semibold text-text-muted">
              Kho xuất hàng (Nguồn)
            </label>
            <Select
              value={draftFromWh}
              onChange={(v) => setDraftFromWh(v as string)}
              options={[
                { value: 'all', label: 'Tất cả kho xuất' },
                ...warehouseOptions.map((w) => ({ value: w, label: w })),
              ]}
              className="w-full !h-10"
            />
          </div>

          <div>
            <label className="block mb-1.5 font-semibold text-text-muted">
              Kho đích nhận hàng
            </label>
            <Select
              value={draftToWh}
              onChange={(v) => setDraftToWh(v as string)}
              options={[
                { value: 'all', label: 'Tất cả kho nhận' },
                ...warehouseOptions.map((w) => ({ value: w, label: w })),
              ]}
              className="w-full !h-10"
            />
          </div>

          <div>
            <label className="block mb-1.5 font-semibold text-text-muted">
              Hướng phân định trách nhiệm
            </label>
            <Select
              value={draftResolution}
              onChange={(v) => setDraftResolution(v as string)}
              options={[
                { value: 'all', label: 'Tất cả hướng xử lý' },
                { value: 'transit_damage', label: 'Vỡ do vận chuyển (chuyển hàng hư hỏng)' },
                { value: 'source_loss', label: 'Thất thoát kho nguồn (kho xuất chịu chi phí)' },
                { value: 'dest_excess', label: 'Nhận thừa kho đích (nhập thêm vào tồn kho)' },
                { value: 'tone_calibre_mismatch', label: 'Sai Tone/Calibre (chuyển trả kho tổng)' },
                { value: 'recount', label: 'Yêu cầu kiểm đếm lại lần 2' },
              ]}
              className="w-full !h-10"
            />
          </div>

          <div className="pt-2 border-t border-border-divider">
            <Checkbox
              checked={draftDiscrepancyOnly}
              onChange={(e) => setDraftDiscrepancyOnly(e.target.checked)}
              className="font-semibold text-status-error"
            >
              Chỉ xem các chuyến có chênh lệch tồn kho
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
                  {drawerTransfer?.code}
                </span>
                {drawerTransfer && (
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-semibold ${
                      drawerTransfer.status === 'discrepancy_pending'
                        ? 'bg-brand-light text-brand border border-border-brand/30'
                        : drawerTransfer.status === 'completed'
                        ? 'bg-brand-light text-brand border border-border-brand/30'
                        : 'bg-status-error/10 text-status-error border border-status-error/30'
                    }`}
                  >
                    {drawerTransfer.status === 'discrepancy_pending'
                      ? 'Chênh lệch chờ duyệt'
                      : drawerTransfer.status === 'completed'
                      ? 'Đã hoàn tất'
                      : 'Yêu cầu đếm lại'}
                  </span>
                )}
              </div>
              <div className="text-xs font-semibold text-text-secondary mt-0.5 flex items-center gap-1.5">
                <span>{drawerTransfer?.fromWarehouse}</span>
                <SwapOutlined className="text-brand" />
                <span>{drawerTransfer?.toWarehouse}</span>
              </div>
            </div>

            {drawerTransfer?.discrepancy && (
              <span className="px-2 py-1 rounded bg-status-error/15 text-status-error border border-status-error/30 text-xs font-bold flex items-center gap-1">
                <AlertOutlined /> Thiệt hại: {formatVND(drawerTransfer.discrepancy.diffValue)}
              </span>
            )}
          </div>
        }
        width={680}
        footer={
          drawerTransfer?.status === 'discrepancy_pending' ? (
            <div className="flex items-center justify-between py-1">
              <Button
                variant="danger-outline"
                size="md"
                onClick={() => handleOpenReject(drawerTransfer)}
              >
                Yêu cầu đếm lại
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
                  Phê duyệt hướng xử lý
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
        {drawerTransfer && (
          <div className="space-y-4">
            {/* Discrepancy Banner */}
            {drawerTransfer.discrepancy && (
              <div className="rounded-xl border border-status-error/30 bg-status-error/5 p-3.5 space-y-1 text-xs">
                <div className="font-bold text-status-error flex items-center gap-1.5">
                  <WarningOutlined />
                  Phát hiện chênh lệch {Math.abs(drawerTransfer.discrepancy.diffQty)} hộp gạch trên chuyến vận chuyển
                </div>
                <p className="text-text-secondary leading-relaxed text-[11px]">
                  Nguyên nhân báo cáo: {drawerTransfer.discrepancy.reason}. Store Owner cần chỉ đạo hướng ghi nhận tổn thất tài chính và điều chỉnh sổ kho.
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
                      <TruckOutlined /> 1. Chuyến Hàng & Gạch Lô
                    </span>
                  ),
                },
                {
                  key: 'evidence',
                  label: (
                    <span className="flex items-center gap-1.5">
                      <CameraOutlined /> 2. Hiện Trường Vỡ Gạch
                    </span>
                  ),
                },
                {
                  key: 'resolution',
                  label: (
                    <span className="flex items-center gap-1.5">
                      <SwapOutlined /> 3. Phân Trách Nhiệm & Sổ Kho
                    </span>
                  ),
                },
                {
                  key: 'audit_log',
                  label: (
                    <span className="flex items-center gap-1.5">
                      <FileDoneOutlined /> 4. Nhật Ký Điều Vận
                    </span>
                  ),
                },
              ]}
            />

            {/* TAB 1: OVERVIEW */}
            {drawerTab === 'overview' && (
              <div className="space-y-4 text-xs">
                {/* Logistics Info Card */}
                <div className="grid grid-cols-2 gap-3 p-3.5 bg-bg-neutral/40 rounded-xl border border-border-divider">
                  <div>
                    <span className="text-text-muted">Phương tiện vận chuyển:</span>
                    <p className="font-semibold text-text-main text-sm">{drawerTransfer.vehiclePlate || '29C-842.15'}</p>
                    <p className="text-[11px] text-text-secondary">{drawerTransfer.vehicleType || 'Xe tải Isuzu 2.5T'}</p>
                  </div>
                  <div>
                    <span className="text-text-muted">Tài xế phụ trách:</span>
                    <p className="font-semibold text-text-main text-sm">{drawerTransfer.driverName || 'Nguyễn Văn Hùng'}</p>
                    <p className="text-[11px] text-text-secondary">SĐT: {drawerTransfer.driverPhone || '0912.834.567'}</p>
                  </div>
                  <div>
                    <span className="text-text-muted">Giờ xuất phát - Giờ đến:</span>
                    <p className="font-semibold text-text-main flex items-center">
                      {drawerTransfer.departureTime || '08:30'} <ArrowRightOutlined className="text-[10px] mx-1 text-text-muted" /> {drawerTransfer.arrivalTime || '09:45'} ({drawerTransfer.distanceKm || 24} km)
                    </p>
                  </div>
                  <div>
                    <span className="text-text-muted">Lịch sử tuyến 90 ngày:</span>
                    <p className="font-semibold text-text-main">
                      Lệch: {drawerTransfer.discrepancyHistoryCount90d} lần • Lũy kế: {formatVND(drawerTransfer.cumulativeDiscrepancyValue)}
                    </p>
                  </div>
                </div>

                {/* Items in transfer */}
                <div>
                  <h4 className="font-bold text-text-main mb-2">Danh sách gạch điều chuyển trên chuyến xe:</h4>
                  <div className="space-y-3">
                    {(drawerTransfer.items || [
                      {
                        id: 'demo-1',
                        productSku: drawerTransfer.discrepancy?.productSku || 'GK-PRI-8080-A1',
                        productName: drawerTransfer.discrepancy?.productName || 'Gạch Lát Nền Prime Khắc Kim 80x80',
                        lotNumber: drawerTransfer.discrepancy?.lotNumber || 'LOT-PRI-202608-B08',
                        colorTone: drawerTransfer.discrepancy?.colorTone || 'B08',
                        calibre: drawerTransfer.discrepancy?.calibre || 'C2',
                        sqmPerBox: 1.92,
                        exportBoxes: drawerTransfer.discrepancy?.exportQty || 100,
                        importBoxes: drawerTransfer.discrepancy?.importQty || 96,
                        diffBoxes: drawerTransfer.discrepancy?.diffQty || -4,
                        totalSqm: 192.0,
                        unitPrice: 470400,
                        diffValue: drawerTransfer.discrepancy?.diffValue || 1881600,
                        palletNo: 'PL-PRI-08',
                        reason: drawerTransfer.discrepancy?.reason || 'Vỡ 4 hộp trên sàn xe',
                      },
                    ]).map((item) => (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-xl border border-border-divider bg-white space-y-2.5 shadow-2xs"
                      >
                        <div className="flex justify-between items-start gap-2">
                          <div>
                            <span className="font-bold text-text-main text-sm">{item.productName}</span>
                            <div className="text-text-muted font-mono text-[11px]">SKU: {item.productSku}</div>
                          </div>
                          {item.diffBoxes !== 0 && (
                            <span className="font-mono font-bold text-status-error text-sm">
                              Lệch: {formatVND(item.diffValue)}
                            </span>
                          )}
                        </div>

                        {/* Spec strip */}
                        <div className="grid grid-cols-4 gap-2 p-2 bg-bg-neutral/40 rounded-lg text-[11px]">
                          <div>
                            <span className="text-text-muted block">Mã lô:</span>
                            <span className="font-mono font-bold text-brand">{item.lotNumber}</span>
                          </div>
                          <div>
                            <span className="text-text-muted block">Tone màu:</span>
                            <span className="font-semibold text-text-main">{item.colorTone || 'B08'}</span>
                          </div>
                          <div>
                            <span className="text-text-muted block">Cỡ Calibre:</span>
                            <span className="font-mono font-bold text-text-main">{item.calibre || 'C2'}</span>
                          </div>
                          <div>
                            <span className="text-text-muted block">Pallet:</span>
                            <span className="font-mono text-text-secondary">{item.palletNo || 'PL-01'}</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs pt-1 border-t border-border-divider/50">
                          <div className="flex items-center gap-3">
                            <span>Xuất: <strong>{item.exportBoxes} hộp</strong></span>
                            <span>Nhận: <strong>{item.importBoxes} hộp</strong></span>
                            <span className={`font-mono font-bold ${item.diffBoxes < 0 ? 'text-status-error' : 'text-brand'}`}>
                              ({item.diffBoxes < 0 ? `Thiếu ${Math.abs(item.diffBoxes)}` : `Thừa ${item.diffBoxes}`} hộp)
                            </span>
                          </div>
                          <div className="text-text-muted">
                            Đơn giá: <span className="font-mono text-text-main">{formatVND(item.unitPrice)}</span>/hộp
                          </div>
                        </div>

                        {item.reason && (
                          <div className="text-[11px] p-2 bg-red-50/50 rounded border border-red-100 text-status-error">
                            <strong>Biên bản:</strong> {item.reason}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: EVIDENCE PHOTOS */}
            {drawerTab === 'evidence' && (
              <div className="space-y-4 text-xs">
                <div className="p-3 bg-brand-light/30 rounded-xl border border-border-brand space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-brand">
                    <CameraOutlined /> Ảnh Chụp Biên Bản Đồng Kiểm Hiện Trường
                  </div>
                  <p className="text-text-secondary">
                    Biên bản do thủ kho giao nhận và lái xe {drawerTransfer.driverName} đồng kiểm xác nhận lúc mở cửa bạt thùng xe.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(drawerTransfer.evidencePhotos || [
                    {
                      id: 'demo-p-1',
                      title: 'Đổ thùng vỡ góc pallet tại sàn xe',
                      description: 'Dây đai đứt làm đổ 4 hộp gạch xuống sàn xe vỡ nát góc',
                      tag: 'Vỡ do vận chuyển',
                    },
                    {
                      id: 'demo-p-2',
                      title: 'Biên bản đồng kiểm giao nhận',
                      description: 'Chữ ký của tài xế và thủ kho nhận hàng xác nhận thiếu 4 hộp',
                      tag: 'Biên bản hiện trường',
                    },
                  ]).map((photo, idx) => (
                    <Button
                      key={photo.id}
                      variant="ghost"
                      onClick={() => {
                        setEvidenceList(drawerTransfer.evidencePhotos || []);
                        setEvidenceContext({
                          code: drawerTransfer.code,
                          route: `${drawerTransfer.fromWarehouse} -> ${drawerTransfer.toWarehouse}`,
                          driver: drawerTransfer.driverName,
                        });
                        setSelectedEvidenceIndex(idx);
                        setEvidenceModalOpen(true);
                      }}
                      className="!h-auto !p-3 !block group rounded-xl border border-border-divider bg-white hover:!border-brand hover:shadow-md transition-all text-left whitespace-normal w-full"
                    >
                      <div>
                        <div className="h-28 rounded-lg bg-bg-neutral flex flex-col items-center justify-center p-2 text-center group-hover:bg-brand-light/30 transition-colors">
                          <PictureOutlined className="text-3xl text-brand mb-1.5" />
                          <span className="text-[10px] text-text-muted font-mono">IMG-TRANSFER-00{idx + 1}.JPG</span>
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
                        <span>Phóng to xem chi tiết</span>
                        <CameraOutlined />
                      </div>
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 3: RESOLUTION & ADJUSTMENT */}
            {drawerTab === 'resolution' && (
              <div className="space-y-4 text-xs">
                {/* Financial Impact */}
                <div className="p-4 rounded-xl border border-border-divider bg-white space-y-3 shadow-xs">
                  <div className="font-bold text-text-main text-sm flex items-center justify-between border-b border-border-divider pb-2">
                    <span className="flex items-center gap-1.5">
                      <DollarOutlined className="text-brand" /> Dự Toán Tổn Thất & Hạch Toán Sổ Kho
                    </span>
                    <span className="text-text-muted text-xs font-normal">Đơn vị: VNĐ</span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between text-text-secondary">
                      <span>Tổng giá trị chuyến hàng chuyển kho:</span>
                      <span className="font-mono font-bold text-text-main">
                        {formatVND(drawerTransfer.totalValue || 56400000)}
                      </span>
                    </div>

                    <div className="flex justify-between text-status-error font-semibold">
                      <span>Giá trị chênh lệch hư hao / thiếu (-):</span>
                      <span className="font-mono font-bold">
                        -{formatVND(drawerTransfer.discrepancy?.diffValue || 0)}
                      </span>
                    </div>

                    <div className="pt-2 border-t border-border-divider flex justify-between items-baseline">
                      <div>
                        <span className="font-bold text-brand text-sm">Mã phiếu điều chỉnh kho sinh tự động:</span>
                        <p className="text-[10px] text-text-muted">Hệ thống tự động đồng bộ sang module Điều Chỉnh Kho sau khi duyệt</p>
                      </div>
                      <span className="font-mono font-black text-brand text-base">
                        {drawerTransfer.createdAdjustmentCode || 'ĐCK-2026-TỰ ĐỘNG'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Resolution Selector */}
                {drawerTransfer.status === 'discrepancy_pending' && (
                  <div className="space-y-3 p-3.5 rounded-xl border border-brand/30 bg-brand-light/20">
                    <label className="block font-bold text-brand text-sm">
                      Hướng phân định trách nhiệm cuối cùng (Store Owner):
                    </label>

                    <Select
                      value={resolutionChoice}
                      onChange={(v) =>
                        setResolutionChoice(
                          v as 'source_loss' | 'dest_excess' | 'transit_damage' | 'tone_calibre_mismatch' | 'recount',
                        )
                      }
                      options={[
                        {
                          value: 'transit_damage',
                          label: 'Ghi nhận vỡ do vận chuyển (chuyển phần vỡ sang Khu Hàng Hư Hỏng, tài xế hỗ trợ 50%)',
                        },
                        {
                          value: 'source_loss',
                          label: 'Ghi nhận thất thoát kho nguồn (Kho xuất bốc thiếu, thủ kho xuất chịu phạt)',
                        },
                        {
                          value: 'dest_excess',
                          label: 'Ghi nhận thừa tại kho đích (nhập thêm vào tồn kho chi nhánh)',
                        },
                        {
                          value: 'tone_calibre_mismatch',
                          label: 'Sai Tone/Calibre (yêu cầu xe chuyển trả ngược lại kho tổng để đúng lô dự án)',
                        },
                        {
                          value: 'recount',
                          label: 'Yêu cầu kiểm đếm lại lần 2 (soi camera bốc dỡ)',
                        },
                      ]}
                      className="w-full"
                    />

                    <div>
                      <label className="block font-semibold text-text-main mb-1">
                        Ghi chú chỉ đạo Store Owner:
                      </label>
                      <Input.TextArea
                        value={drawerNotes}
                        onChange={(e) => setDrawerNotes(e.target.value)}
                        placeholder="VD: Lập biên bản tài xế hỗ trợ 50% chi phí, chuyển 4 hộp vào kho hàng hỏng..."
                        rows={2}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: AUDIT LOG */}
            {drawerTab === 'audit_log' && (
              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-xl border border-border-divider bg-white space-y-4">
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-brand-light text-brand flex items-center justify-center font-bold text-xs shrink-0">
                      1
                    </span>
                    <div>
                      <span className="font-bold text-text-main">Lập lệnh điều chuyển kho</span>
                      <p className="text-text-muted text-[11px]">Thủ kho lập phiếu điều chuyển {drawerTransfer.code} từ {drawerTransfer.fromWarehouse}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-brand-light text-brand flex items-center justify-center font-bold text-xs shrink-0">
                      2
                    </span>
                    <div>
                      <span className="font-bold text-text-main">Bốc xếp lên xe & Vận chuyển trên đường</span>
                      <p className="text-text-muted text-[11px]">Tài xế {drawerTransfer.driverName} điều khiển xe {drawerTransfer.vehiclePlate} ({drawerTransfer.distanceKm || 24} km)</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-brand-light text-brand flex items-center justify-center font-bold text-xs shrink-0">
                      3
                    </span>
                    <div>
                      <span className="font-bold text-text-main">Giao nhận & Phát hiện chênh lệch</span>
                      <p className="text-text-muted text-[11px]">{drawerTransfer.arrivalTime || '09:45'} • Thủ kho {drawerTransfer.toWarehouse} lập biên bản chênh lệch</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                        drawerTransfer.status === 'completed'
                          ? 'bg-brand text-white'
                          : drawerTransfer.status === 'rejected'
                          ? 'bg-status-error text-white'
                          : 'bg-brand-light text-brand border border-border-brand/30'
                      }`}
                    >
                      4
                    </span>
                    <div>
                      <span className="font-bold text-text-main">Phê duyệt của Store Owner</span>
                      <p className="text-text-muted text-[11px]">
                        {drawerTransfer.status === 'discrepancy_pending'
                          ? 'Đang chờ Store Owner phê duyệt phương án xử lý chênh lệch'
                          : drawerTransfer.status === 'completed'
                          ? `Đã hoàn tất xử lý: ${drawerTransfer.discrepancy?.resolvedType || 'Khớp 100%'}`
                          : `Đã yêu cầu đếm lại: ${drawerTransfer.rejectionReason}`}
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
        title="Duyệt nhanh xử lý chênh lệch chuyển kho"
        width={500}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setQuickApproveModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="primary" onClick={handleConfirmQuickApprove}>
              Xác nhận hướng xử lý
            </Button>
          </div>
        }
      >
        {quickTransfer && quickTransfer.discrepancy && (
          <div className="space-y-3 py-2 text-xs">
            <div className="p-3 bg-brand-light/30 rounded-xl border border-border-brand space-y-1">
              <div className="flex justify-between items-center">
                <span className="font-mono font-bold text-brand">{quickTransfer.code}</span>
                <span className="font-mono font-bold text-status-error">
                  {formatVND(quickTransfer.discrepancy.diffValue)}
                </span>
              </div>
              <p className="font-semibold text-text-main flex items-center">
                {quickTransfer.fromWarehouse} <ArrowRightOutlined className="text-[10px] mx-1 text-text-muted" /> {quickTransfer.toWarehouse}
              </p>
              <p className="text-text-muted text-[11px]">
                {quickTransfer.discrepancy.productName} • Lệch: <strong>{quickTransfer.discrepancy.diffQty} hộp</strong>
              </p>
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">
                Hướng phân định trách nhiệm:
              </label>
              <Select
                value={quickResolution}
                onChange={(v) =>
                  setQuickResolution(
                    v as 'source_loss' | 'dest_excess' | 'transit_damage' | 'tone_calibre_mismatch' | 'recount',
                  )
                }
                options={[
                  { value: 'transit_damage', label: 'Ghi nhận vỡ do vận chuyển (chuyển hàng hư hỏng)' },
                  { value: 'source_loss', label: 'Thất thoát kho nguồn (kho xuất chịu chi phí)' },
                  { value: 'dest_excess', label: 'Nhận thừa kho đích (nhập thêm vào tồn kho)' },
                  { value: 'tone_calibre_mismatch', label: 'Sai Tone/Calibre (chuyển trả kho tổng)' },
                  { value: 'recount', label: 'Yêu cầu kiểm đếm lại lần 2' },
                ]}
                className="w-full"
              />
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">Ghi chú quyết định:</label>
              <Input.TextArea
                value={quickNotes}
                onChange={(e) => setQuickNotes(e.target.value)}
                placeholder="VD: Duyệt chuyển 4 hộp vào kho hàng hỏng..."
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
        title={`Phê duyệt đồng loạt ${selectedPendingItems.length} chuyến chuyển kho`}
        width={550}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setBatchModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="primary" onClick={handleConfirmBatchApprove} leftIcon={<CheckCircleOutlined />}>
              Xác nhận duyệt ({formatVND(selectedTotalLoss)})
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <p className="text-text-secondary">
            Bạn đang phê duyệt hướng xử lý cho <strong>{selectedPendingItems.length}</strong> chuyến chuyển kho có chênh lệch:
          </p>

          <div className="max-h-40 overflow-y-auto space-y-1.5 p-2 bg-bg-neutral/40 rounded-xl border border-border-divider">
            {selectedPendingItems.map((item) => (
              <div key={item.id} className="flex justify-between items-center text-xs p-1.5 bg-white rounded border border-border-divider/50">
                <span className="font-mono font-bold text-brand">{item.code}</span>
                <span className="text-text-main truncate max-w-[200px] flex items-center">
                  {item.fromWarehouse} <ArrowRightOutlined className="text-[10px] mx-1 text-text-muted" /> {item.toWarehouse}
                </span>
                <span className="font-mono font-bold text-status-error">
                  {formatVND(item.discrepancy?.diffValue || 0)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex justify-between items-center p-2.5 bg-brand-light/30 rounded-lg border border-brand/20">
            <span className="font-bold text-brand">Tổng giá trị chênh lệch:</span>
            <span className="font-mono font-black text-brand text-base">{formatVND(selectedTotalLoss)}</span>
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">
              Hướng áp dụng cho tất cả chuyến:
            </label>
            <Select
              value={batchResolution}
              onChange={(v) =>
                setBatchResolution(
                  v as 'source_loss' | 'dest_excess' | 'transit_damage' | 'tone_calibre_mismatch' | 'recount',
                )
              }
              options={[
                { value: 'transit_damage', label: 'Ghi nhận vỡ do vận chuyển (chuyển hàng hư hỏng)' },
                { value: 'source_loss', label: 'Thất thoát kho nguồn (kho xuất chịu chi phí)' },
                { value: 'dest_excess', label: 'Nhận thừa kho đích (nhập thêm vào tồn kho)' },
                { value: 'tone_calibre_mismatch', label: 'Sai Tone/Calibre (chuyển trả kho tổng)' },
              ]}
              className="w-full"
            />
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">Ghi chú quyết định:</label>
            <Input.TextArea
              value={batchNotes}
              onChange={(e) => setBatchNotes(e.target.value)}
              placeholder="VD: Duyệt đồng loạt chuyển gạch vỡ sang kho hàng hỏng..."
              rows={2}
            />
          </div>
        </div>
      </Dialog>

      {/* 9. Reject Modal (Yêu cầu đếm lại) */}
      <Dialog
        open={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title="Yêu cầu kiểm đếm lại chuyển kho"
        width={450}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setRejectModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="danger" onClick={handleConfirmReject}>
              Xác nhận trả về đếm lại
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <p className="text-text-secondary">
            Bắt buộc phải nhập lý do yêu cầu đếm lại để thủ kho hai đầu đối soát camera và kiểm đếm thùng hàng.
          </p>

          <div>
            <span className="text-[11px] text-text-muted block mb-1">Gợi ý lý do từ chối nhanh:</span>
            <div className="flex flex-wrap gap-1">
              {[
                'Không có biên bản đồng kiểm của lái xe',
                'Số lượng chênh lệch lớn bất thường',
                'Yêu cầu kiểm tra camera bãi xe bốc hàng',
              ].map((reason) => (
                <Tag
                  key={reason}
                  onClick={() => setRejectReason(reason)}
                  className="cursor-pointer px-2 py-0.5 rounded bg-bg-neutral hover:bg-brand-light text-[11px] text-text-secondary border border-border-divider hover:text-brand hover:border-brand"
                >
                  {reason}
                </Tag>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">
              Lý do yêu cầu đếm lại <span className="text-status-error">*</span>:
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
        title="Biên Bản Đồng Kiểm & Ảnh Hiện Trường Vỡ Gạch"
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
                <span className="text-text-secondary">{evidenceContext.route}</span>
              </div>
              <span className="text-text-muted text-[11px]">
                Lái xe: {evidenceContext.driver || 'Nguyễn Văn Hùng'}
              </span>
            </div>
          )}

          {/* Active Photo */}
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
                    Hiện trường xác thực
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
              Xác nhận: Có biên bản ký nhận đồng kiểm giữa tài xế và thủ kho đích, đủ cơ sở xử lý điều chỉnh sổ kho.
            </span>
          </div>
        </div>
      </Dialog>
    </div>
  );
};
