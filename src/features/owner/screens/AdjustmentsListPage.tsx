import React, { useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AuditOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  ExclamationCircleOutlined,
  EyeOutlined,
  FileDoneOutlined,
  SwapOutlined,
  SyncOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  AdvancedSearchDrawer,
  Alert,
  Button,
  Card,
  Checkbox,
  Dialog,
  Drawer,
  Input,
  SearchFilterInput,
  Select,
  Table,
  Tabs,
  Tag,
  message,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { ownerStore } from '../ownerStore';
import type { AdjustmentItem, StockAdjustment } from '../ownerTypes';

export const AdjustmentsListPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [adjustments, setAdjustments] = useState<StockAdjustment[]>(() => ownerStore.getAdjustments());
  const [activeTab, setActiveTab] = useState<string>(() => {
    return searchParams.get('status') || 'pending';
  });

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWarehouse, setSelectedWarehouse] = useState('all');
  const [selectedSourceType, setSelectedSourceType] = useState('all');
  const [lossOnly, setLossOnly] = useState(false);

  // Row selection for batch actions
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  // Advanced Search Drawer state
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [draftWarehouse, setDraftWarehouse] = useState('all');
  const [draftSourceType, setDraftSourceType] = useState('all');
  const [draftLossOnly, setDraftLossOnly] = useState(false);

  // Inline Review / Approval Drawer state (680px)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerAdjustment, setDrawerAdjustment] = useState<StockAdjustment | null>(null);
  const [drawerTab, setDrawerTab] = useState('items');
  const [drawerAccount, setDrawerAccount] = useState<StockAdjustment['accountingAccount']>('Hao hụt định mức');
  const [drawerNotes, setDrawerNotes] = useState('');

  // Quick Approve Modal
  const [quickApproveModalOpen, setQuickApproveModalOpen] = useState(false);
  const [quickAdjustment, setQuickAdjustment] = useState<StockAdjustment | null>(null);
  const [quickAccount, setQuickAccount] = useState<StockAdjustment['accountingAccount']>('Hao hụt định mức');
  const [quickNotes, setQuickNotes] = useState('');

  // Reject Modal
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectAdjustment, setRejectAdjustment] = useState<StockAdjustment | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Batch Approve Modal
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchAccount, setBatchAccount] = useState<StockAdjustment['accountingAccount']>('Hao hụt định mức');
  const [batchNotes, setBatchNotes] = useState('');

  const refreshList = () => {
    setAdjustments([...ownerStore.getAdjustments()]);
  };

  const warehouseOptions = useMemo(() => {
    return Array.from(new Set(adjustments.map((a) => a.warehouseName)));
  }, [adjustments]);

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (selectedWarehouse !== 'all') count++;
    if (selectedSourceType !== 'all') count++;
    if (lossOnly) count++;
    return count;
  }, [selectedWarehouse, selectedSourceType, lossOnly]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || activeAdvancedCount > 0;

  const handleOpenAdvancedSearch = () => {
    setDraftWarehouse(selectedWarehouse);
    setDraftSourceType(selectedSourceType);
    setDraftLossOnly(lossOnly);
    setAdvancedSearchOpen(true);
  };

  const handleApplyAdvancedSearch = () => {
    setSelectedWarehouse(draftWarehouse);
    setSelectedSourceType(draftSourceType);
    setLossOnly(draftLossOnly);
    setAdvancedSearchOpen(false);
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedWarehouse('all');
    setSelectedSourceType('all');
    setLossOnly(false);
    setDraftWarehouse('all');
    setDraftSourceType('all');
    setDraftLossOnly(false);
  };

  const clearAdvancedFilters = () => {
    setSelectedWarehouse('all');
    setSelectedSourceType('all');
    setLossOnly(false);
    setDraftWarehouse('all');
    setDraftSourceType('all');
    setDraftLossOnly(false);
  };

  // Open Drawer for an adjustment
  const handleOpenDrawer = (item: StockAdjustment, tab = 'items') => {
    setDrawerAdjustment(item);
    setDrawerTab(tab);
    setDrawerAccount(item.accountingAccount || 'Hao hụt định mức');
    setDrawerNotes(item.notes || '');
    setDrawerOpen(true);
  };

  // Confirm Drawer Approval
  const handleDrawerConfirmApprove = () => {
    if (!drawerAdjustment) return;
    ownerStore.approveAdjustment(drawerAdjustment.id, drawerAccount || 'Hao hụt định mức', drawerNotes);
    message.success(`Đã duyệt và áp dụng thẻ kho phiếu điều chỉnh ${drawerAdjustment.code}!`);
    refreshList();
    const updated = ownerStore.getAdjustmentById(drawerAdjustment.id);
    if (updated) setDrawerAdjustment(updated);
  };

  // Open Quick Approve Modal
  const handleOpenQuickApprove = (item: StockAdjustment) => {
    setQuickAdjustment(item);
    setQuickAccount(item.accountingAccount || 'Hao hụt định mức');
    setQuickNotes('');
    setQuickApproveModalOpen(true);
  };

  const handleConfirmQuickApprove = () => {
    if (!quickAdjustment) return;
    ownerStore.approveAdjustment(quickAdjustment.id, quickAccount || 'Hao hụt định mức', quickNotes);
    message.success(`Đã phê duyệt điều chỉnh ${quickAdjustment.code}!`);
    setQuickApproveModalOpen(false);
    refreshList();
  };

  // Open Reject Modal
  const handleOpenReject = (item: StockAdjustment) => {
    setRejectAdjustment(item);
    setRejectionReason('');
    setRejectModalOpen(true);
  };

  const handleConfirmReject = () => {
    if (!rejectAdjustment) return;
    if (!rejectionReason.trim()) {
      message.error('Vui lòng nhập lý do từ chối phiếu điều chỉnh!');
      return;
    }
    ownerStore.rejectAdjustment(rejectAdjustment.id, rejectionReason.trim());
    message.warning(`Đã từ chối phiếu điều chỉnh ${rejectAdjustment.code}. Tồn kho giữ nguyên.`);
    setRejectModalOpen(false);
    refreshList();
    if (drawerAdjustment && drawerAdjustment.id === rejectAdjustment.id) {
      const updated = ownerStore.getAdjustmentById(rejectAdjustment.id);
      if (updated) setDrawerAdjustment(updated);
    }
  };

  // Batch Approval
  const handleBatchApprove = () => {
    if (selectedRowKeys.length === 0) return;
    const ids = selectedRowKeys.map((k) => String(k));
    ownerStore.batchApproveAdjustments(ids, batchAccount, batchNotes);
    message.success(`Đã duyệt đồng loạt ${ids.length} phiếu điều chỉnh và cân đối thẻ kho!`);
    setSelectedRowKeys([]);
    setBatchModalOpen(false);
    refreshList();
  };

  // Filtered List
  const filtered = useMemo(() => {
    return adjustments.filter((a) => {
      // Tab filter
      if (activeTab === 'pending' && a.status !== 'pending') return false;
      if (activeTab === 'applied' && a.status !== 'applied' && a.status !== 'approved') return false;
      if (activeTab === 'rejected' && a.status !== 'rejected') return false;
      if (activeTab === 'loss_only' && a.totalImpactValue >= 0) return false;
      if (activeTab === 'stocktake_source' && a.sourceDocType !== 'stocktake') return false;
      if (activeTab === 'transfer_source' && a.sourceDocType !== 'transfer_discrepancy') return false;

      // Warehouse filter
      if (selectedWarehouse !== 'all' && a.warehouseName !== selectedWarehouse) return false;

      // Source type filter
      if (selectedSourceType !== 'all' && a.sourceDocType !== selectedSourceType) return false;

      // Loss only filter
      if (lossOnly && a.totalImpactValue >= 0) return false;

      // Text query
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchCode = a.code.toLowerCase().includes(q);
        const matchSource = a.sourceDoc.toLowerCase().includes(q);
        const matchWh = a.warehouseName.toLowerCase().includes(q);
        const matchItems = a.items.some(
          (i) =>
            i.productName.toLowerCase().includes(q) ||
            i.productSku.toLowerCase().includes(q) ||
            i.lotNumber.toLowerCase().includes(q),
        );
        if (!matchCode && !matchSource && !matchWh && !matchItems) return false;
      }
      return true;
    });
  }, [adjustments, activeTab, selectedWarehouse, selectedSourceType, lossOnly, searchQuery]);

  // Aggregate KPI stats
  const stats = useMemo(() => {
    const pendingItems = adjustments.filter((a) => a.status === 'pending');
    const pendingCount = pendingItems.length;
    const pendingLossValue = pendingItems.reduce(
      (acc, a) => (a.totalImpactValue < 0 ? acc + a.totalImpactValue : acc),
      0,
    );
    const pendingNetSqm = pendingItems.reduce(
      (acc, a) => acc + (a.totalImpactSqm || 0),
      0,
    );
    const appliedCount = adjustments.filter((a) => a.status === 'applied' || a.status === 'approved').length;
    const rejectedCount = adjustments.filter((a) => a.status === 'rejected').length;
    const lossCount = adjustments.filter((a) => a.totalImpactValue < 0).length;
    const stocktakeSourceCount = adjustments.filter((a) => a.sourceDocType === 'stocktake').length;
    const transferSourceCount = adjustments.filter((a) => a.sourceDocType === 'transfer_discrepancy').length;

    return {
      pendingCount,
      pendingLossValue,
      pendingNetSqm,
      appliedCount,
      rejectedCount,
      lossCount,
      stocktakeSourceCount,
      transferSourceCount,
    };
  }, [adjustments]);

  const formatVND = (num: number) => {
    return new Intl.NumberFormat('vi-VN').format(Math.round(num)) + ' đ';
  };

  // Helper source doc badge
  const renderSourceDocBadge = (type: StockAdjustment['sourceDocType']) => {
    switch (type) {
      case 'stocktake':
        return (
          <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-brand-light text-brand">
            <AuditOutlined className="text-[10px]" /> Kiểm kê định kỳ
          </span>
        );
      case 'transfer_discrepancy':
        return (
          <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <SwapOutlined className="text-[10px]" /> Lệch chuyển kho
          </span>
        );
      case 'defect_note':
        return (
          <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-red-50 text-status-error border border-red-200">
            <WarningOutlined className="text-[10px]" /> Biên bản hàng hỏng
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold bg-gray-100 text-text-muted">
            <FileDoneOutlined className="text-[10px]" /> Thủ công
          </span>
        );
    }
  };

  // Columns for main table
  const columns: ColumnsType<StockAdjustment> = [
    {
      title: 'Mã Phiếu & Nguồn',
      key: 'code',
      width: 190,
      render: (_, r) => (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <span
              onClick={() => handleOpenDrawer(r)}
              className="font-mono font-bold text-brand hover:underline cursor-pointer text-sm"
            >
              {r.code}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <span className="font-mono text-xs text-text-main font-medium">{r.sourceDoc}</span>
          </div>
          <div>{renderSourceDocBadge(r.sourceDocType)}</div>
        </div>
      ),
    },
    {
      title: 'Kho & Khu Vực Kệ',
      key: 'warehouse',
      width: 170,
      render: (_, r) => (
        <div>
          <span className="font-semibold text-text-main text-xs block">{r.warehouseName}</span>
          {r.warehouseZone ? (
            <span className="inline-block mt-1 text-[11px] text-text-secondary bg-bg-neutral/70 px-1.5 py-0.5 rounded border border-border-divider/50">
              {r.warehouseZone}
            </span>
          ) : (
            <span className="text-[11px] text-text-muted italic">Toàn bộ kho</span>
          )}
        </div>
      ),
    },
    {
      title: 'Chi Tiết Gạch & Lô',
      key: 'itemsSummary',
      width: 240,
      render: (_, r) => {
        if (!r.items || r.items.length === 0) {
          return <span className="text-xs text-text-muted italic">Chưa có dòng gạch</span>;
        }
        const firstItem = r.items[0];
        const remainingCount = r.items.length - 1;
        return (
          <div className="space-y-1">
            <div className="font-medium text-xs text-text-main line-clamp-1" title={firstItem.productName}>
              {firstItem.productName}
            </div>
            <div className="text-[11px] text-text-muted flex flex-wrap gap-1">
              <span className="font-mono text-brand font-semibold">{firstItem.productSku}</span>
              {firstItem.lotNumber && (
                <span className="font-mono bg-bg-neutral px-1 rounded text-text-secondary">
                  Lô {firstItem.lotNumber}
                </span>
              )}
              {firstItem.colorTone && (
                <span className="bg-brand-light text-brand px-1 rounded font-semibold text-[10px]">
                  Tone {firstItem.colorTone}
                </span>
              )}
            </div>
            {remainingCount > 0 && (
              <span className="text-[11px] text-brand font-medium">
                +{remainingCount} mã gạch khác
              </span>
            )}
          </div>
        );
      },
    },
    {
      title: 'Biến Động Tồn (Hộp & m²)',
      key: 'diffVariance',
      width: 160,
      render: (_, r) => {
        const netBoxes = r.totalIncreaseQty - r.totalDecreaseQty;
        const isNegative = netBoxes < 0;
        const sqm = r.totalImpactSqm ?? Math.round(netBoxes * 1.44 * 100) / 100;
        return (
          <div>
            <div className={`font-mono font-bold text-sm ${isNegative ? 'text-status-error' : 'text-status-success'}`}>
              {netBoxes > 0 ? `+${netBoxes}` : netBoxes} hộp
            </div>
            <div className="text-[11px] text-text-secondary">
              {sqm > 0 ? `+${sqm}` : sqm} m²
            </div>
            {r.totalIncreaseQty > 0 && r.totalDecreaseQty > 0 && (
              <div className="text-[10px] text-text-muted mt-0.5">
                (+{r.totalIncreaseQty} / -{r.totalDecreaseQty})
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Tác Động Tài Chính',
      dataIndex: 'totalImpactValue',
      key: 'totalImpactValue',
      width: 170,
      sorter: (a, b) => a.totalImpactValue - b.totalImpactValue,
      render: (val: number, r) => {
        const isNeg = val < 0;
        return (
          <div className="space-y-1">
            <div className={`font-bold font-mono text-sm ${isNeg ? 'text-status-error' : 'text-brand'}`}>
              {formatVND(val)}
            </div>
            {r.accountingAccount ? (
              <span className="inline-block text-[10px] font-semibold bg-bg-brand-soft text-brand px-1.5 py-0.5 rounded border border-border-brand/30">
                {r.accountingAccount}
              </span>
            ) : (
              <span className="inline-block text-[10px] text-text-muted bg-bg-neutral px-1.5 py-0.5 rounded">
                Chưa định khoản
              </span>
            )}
          </div>
        );
      },
    },
    {
      title: 'Ngày Tạo & Trạng Thái',
      key: 'status',
      width: 150,
      render: (_, r) => (
        <div className="space-y-1">
          <span className="text-[11px] text-text-muted block">{r.createdAt}</span>
          {r.status === 'pending' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-brand-light text-brand">
              <ClockCircleOutlined className="text-[10px]" /> Chờ duyệt
            </span>
          )}
          {(r.status === 'approved' || r.status === 'applied') && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-status-success/10 text-status-success">
              <CheckCircleOutlined className="text-[10px]" /> Đã áp dụng
            </span>
          )}
          {r.status === 'rejected' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-status-error/10 text-status-error">
              <CloseCircleOutlined className="text-[10px]" /> Từ chối
            </span>
          )}
        </div>
      ),
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      width: 170,
      render: (_, r) => (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleOpenDrawer(r)}
            className="text-xs !px-2 font-medium"
            leftIcon={<EyeOutlined />}
          >
            {r.status === 'pending' ? 'Duyệt' : 'Xem'}
          </Button>
          {r.status === 'pending' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleOpenQuickApprove(r)}
              className="text-xs !px-1.5 border-brand text-brand hover:bg-brand-light"
            >
              Duyệt nhanh
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/adjustments/${r.id}`)}
            className="text-xs !px-1.5 text-text-muted hover:text-brand"
            title="Mở toàn trang chi tiết"
          >
            Chi tiết
          </Button>
        </div>
      ),
    },
  ];

  // Drawer items table columns
  const drawerItemColumns: ColumnsType<AdjustmentItem> = [
    {
      title: 'Sản Phẩm & Lô Gạch',
      key: 'product',
      width: 200,
      render: (_, item) => (
        <div className="space-y-0.5">
          <div className="font-semibold text-text-main text-xs">{item.productName}</div>
          <div className="text-[11px] text-text-muted flex items-center gap-1.5">
            SKU: <span className="font-mono text-brand font-bold">{item.productSku}</span>
            &bull; Lô: <span className="font-mono text-text-main font-semibold">{item.lotNumber}</span>
          </div>
          <div className="flex items-center gap-1 text-[10px]">
            {item.colorTone && (
              <span className="bg-brand-light text-brand px-1 rounded font-semibold">
                Tone: {item.colorTone}
              </span>
            )}
            {item.calibre && (
              <span className="bg-bg-neutral text-text-secondary px-1 rounded font-mono">
                Cal: {item.calibre}
              </span>
            )}
            {item.sqmPerBox && (
              <span className="text-text-muted">({item.sqmPerBox} m²/hộp)</span>
            )}
          </div>
          {item.reason && (
            <div className="mt-1 text-[11px] text-status-error bg-red-50 p-1 rounded border border-red-100">
              Lý do: {item.reason}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Tồn Sổ Sách',
      dataIndex: 'bookQty',
      key: 'bookQty',
      width: 100,
      render: (v, item) => (
        <div className="text-xs">
          <div className="font-mono">{v} hộp</div>
          <div className="text-[10px] text-text-muted">
            {Math.round(v * (item.sqmPerBox || 1.44) * 100) / 100} m²
          </div>
        </div>
      ),
    },
    {
      title: 'Thực Tế',
      dataIndex: 'actualQty',
      key: 'actualQty',
      width: 100,
      render: (v, item) => (
        <div className="text-xs">
          <div className="font-mono font-bold text-text-main">{v} hộp</div>
          <div className="text-[10px] text-text-secondary">
            {Math.round(v * (item.sqmPerBox || 1.44) * 100) / 100} m²
          </div>
        </div>
      ),
    },
    {
      title: 'Lệch Điều Chỉnh',
      dataIndex: 'diffQty',
      key: 'diffQty',
      width: 110,
      render: (diff: number, item) => {
        const isNeg = diff < 0;
        const sqm = item.diffSqm ?? Math.round(diff * (item.sqmPerBox || 1.44) * 100) / 100;
        return (
          <div className="text-xs">
            <div className={`font-mono font-bold ${isNeg ? 'text-status-error' : 'text-status-success'}`}>
              {diff > 0 ? `+${diff}` : diff} hộp
            </div>
            <div className="text-[10px] text-text-muted">
              {sqm > 0 ? `+${sqm}` : sqm} m²
            </div>
          </div>
        );
      },
    },
    {
      title: 'Giá Vốn & Thành Tiền',
      key: 'impact',
      width: 130,
      render: (_, item) => (
        <div className="text-xs space-y-0.5">
          <div className="text-[10px] text-text-muted font-mono">{formatVND(item.costPrice)}/hộp</div>
          <div className={`font-mono font-bold ${item.impactValue < 0 ? 'text-status-error' : 'text-brand'}`}>
            {formatVND(item.impactValue)}
          </div>
          {item.diffHistory90d && (
            <div className="text-[10px] text-amber-700 bg-amber-50 px-1 rounded inline-block">
              {item.diffHistory90d}
            </div>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="w-full max-w-full space-y-4 px-4 sm:px-6 py-4">
      {/* Header Section */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
              <AuditOutlined /> Quản lý tồn kho gạch &bull; Cân đối thẻ kho
            </span>
            <span className="text-xs text-text-muted">Phê duyệt chênh lệch &amp; hạch toán chi phí</span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Yêu Cầu Điều Chỉnh Tồn Kho (Stock Adjustments)
          </h1>
          <p className="text-xs text-text-secondary">
            Cân đối số dư sổ sách và thực tế do hao hụt định mức, nứt vỡ khi bốc dỡ/vận chuyển, hoặc sai số kiểm kê định kỳ. Phê duyệt sẽ ghi thẻ kho và định khoản kế toán ngay lập tức.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {selectedRowKeys.length > 0 && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setBatchModalOpen(true)}
              className="font-bold text-xs shadow-xs"
              leftIcon={<CheckCircleOutlined />}
            >
              Duyệt {selectedRowKeys.length} phiếu đã chọn
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={refreshList}
            leftIcon={<SyncOutlined />}
            className="text-xs text-text-secondary"
          >
            Làm mới
          </Button>
        </div>
      </div>

      {/* 5 KPI Metric Cards Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {/* Card 1: Pending Count */}
        <div className="rounded-xl border border-border-divider bg-white p-3 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-text-muted">
            <span>Chờ Duyệt Cân Đối</span>
            <ClockCircleOutlined className="text-brand text-xs" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.pendingCount}</span>
            <span className="text-xs text-text-muted">phiếu phát sinh</span>
          </div>
          <span className="mt-1 block text-[11px] text-text-muted truncate">
            Cần Store Owner chọn TK chi phí
          </span>
        </div>

        {/* Card 2: Pending Loss Value */}
        <div className="rounded-xl border border-border-divider bg-white p-3 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-status-error">
            <span>Tổng Giảm Tồn Chờ Duyệt</span>
            <WarningOutlined className="text-status-error text-xs" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-lg font-black text-status-error">{formatVND(stats.pendingLossValue)}</span>
          </div>
          <span className="mt-1 block text-[11px] text-text-muted truncate">
            Ảnh hưởng trực tiếp đến kết quả kinh doanh
          </span>
        </div>

        {/* Card 3: Net Area Impact */}
        <div className="rounded-xl border border-border-divider bg-white p-3 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-text-muted">
            <span>Tác Động m² Ròng</span>
            <SwapOutlined className="text-brand text-xs" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-text-main font-mono">
              {stats.pendingNetSqm > 0 ? `+${stats.pendingNetSqm.toFixed(2)}` : stats.pendingNetSqm.toFixed(2)}
            </span>
            <span className="text-xs text-text-muted">m² quy đổi</span>
          </div>
          <span className="mt-1 block text-[11px] text-text-muted truncate">
            Quy chuẩn theo diện tích lát nền
          </span>
        </div>

        {/* Card 4: Applied Count */}
        <div className="rounded-xl border border-border-divider bg-white p-3 shadow-xs">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-status-success">
            <span>Đã Vào Thẻ Kho</span>
            <CheckCircleOutlined className="text-status-success text-xs" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-status-success">{stats.appliedCount}</span>
            <span className="text-xs text-text-muted">phiếu hoàn tất</span>
          </div>
          <span className="mt-1 block text-[11px] text-text-muted truncate">
            Đã đồng bộ sang sổ cái kế toán
          </span>
        </div>

        {/* Card 5: Sources Breakdown */}
        <div className="rounded-xl border border-border-divider bg-white p-3 shadow-xs col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase text-text-muted">
            <span>Nguồn Phát Sinh</span>
            <AuditOutlined className="text-text-muted text-xs" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-lg font-black text-text-main">
              {stats.stocktakeSourceCount} <span className="text-xs font-normal text-text-muted">KK</span> &bull; {stats.transferSourceCount} <span className="text-xs font-normal text-text-muted">CK</span>
            </span>
          </div>
          <span className="mt-1 block text-[11px] text-text-muted truncate">
            Từ đợt kiểm kê &amp; chuyển kho
          </span>
        </div>
      </div>

      {/* Main Table Card */}
      <Card className="border-border-divider p-0 overflow-hidden shadow-xs">
        {/* Search & Filter Header */}
        <div className="p-3 border-b border-border-divider flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white">
          <div className="flex items-center gap-3">
            <span className="text-xs text-text-muted whitespace-nowrap">
              Tìm thấy <strong className="text-brand font-bold">{filtered.length}</strong> / {adjustments.length} phiếu điều chỉnh
            </span>
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearAllFilters}
                className="text-text-muted hover:text-status-error text-xs font-medium !px-2"
              >
                Xoá tất cả bộ lọc
              </Button>
            )}
          </div>

          <div className="flex items-center justify-end">
            <div className="w-full sm:w-[380px]">
              <SearchFilterInput
                placeholder="Tìm mã phiếu, chứng từ, SKU, lô..."
                value={searchQuery}
                onChange={setSearchQuery}
                onOpenFilter={handleOpenAdvancedSearch}
                hasActiveFilter={activeAdvancedCount > 0}
                width="100%"
              />
            </div>
          </div>
        </div>

        {/* Active Filter Tags */}
        {activeAdvancedCount > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-4 py-2 border-b border-border-divider/50 bg-bg-neutral/20">
            <span className="text-[11px] font-semibold text-text-muted mr-1">Đang lọc theo:</span>
            {selectedWarehouse !== 'all' && (
              <Tag
                closable
                onClose={() => setSelectedWarehouse('all')}
                className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
              >
                Kho: {selectedWarehouse}
              </Tag>
            )}
            {selectedSourceType !== 'all' && (
              <Tag
                closable
                onClose={() => setSelectedSourceType('all')}
                className="rounded-full bg-bg-neutral border-border-divider text-text-main text-[11px] px-2.5 py-0.5"
              >
                Nguồn: {selectedSourceType === 'stocktake' ? 'Kiểm kê định kỳ' : selectedSourceType === 'transfer_discrepancy' ? 'Lệch chuyển kho' : 'Hàng hỏng'}
              </Tag>
            )}
            {lossOnly && (
              <Tag
                closable
                onClose={() => setLossOnly(false)}
                className="rounded-full bg-status-error/10 border-status-error/30 text-status-error text-[11px] px-2.5 py-0.5 font-semibold"
              >
                Giảm tồn kho (Hao hụt/Hỏng)
              </Tag>
            )}
          </div>
        )}

        {/* Segment Tabs */}
        <div className="px-4 pt-2 border-b border-border-divider bg-bg-neutral/10">
          <Tabs
            activeKey={activeTab}
            onChange={(k) => setActiveTab(k)}
            items={[
              { key: 'pending', label: `Chờ duyệt (${stats.pendingCount})` },
              { key: 'applied', label: `Đã áp dụng (${stats.appliedCount})` },
              { key: 'loss_only', label: `Hao hụt & Vỡ nứt (${stats.lossCount})` },
              { key: 'stocktake_source', label: `Từ kiểm kê (${stats.stocktakeSourceCount})` },
              { key: 'transfer_source', label: `Từ chuyển kho (${stats.transferSourceCount})` },
              { key: 'rejected', label: `Từ chối (${stats.rejectedCount})` },
              { key: 'all', label: `Tất cả (${adjustments.length})` },
            ]}
          />
        </div>

        {/* Table with Row Selection */}
        <Table<StockAdjustment>
          columns={columns}
          dataSource={filtered}
          rowKey="id"
          pagination={false}
          rowSelection={{
            selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys(keys),
            getCheckboxProps: (record) => ({
              disabled: record.status !== 'pending',
            }),
          }}
        />
      </Card>

      {/* Advanced Search Drawer */}
      <AdvancedSearchDrawer
        open={advancedSearchOpen}
        onClose={() => setAdvancedSearchOpen(false)}
        onApply={handleApplyAdvancedSearch}
        onReset={clearAdvancedFilters}
        title="Tìm kiếm nâng cao Điều chỉnh kho"
        width={400}
      >
        <div className="flex flex-col gap-4">
          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Kho phát sinh điều chỉnh
            </label>
            <Select
              value={draftWarehouse}
              onChange={(v) => setDraftWarehouse(v as string)}
              options={[
                { value: 'all', label: 'Tất cả kho hàng' },
                ...warehouseOptions.map((w) => ({ value: w, label: w })),
              ]}
              className="w-full !h-10"
            />
          </div>

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Chứng từ nguồn phát sinh
            </label>
            <Select
              value={draftSourceType}
              onChange={(v) => setDraftSourceType(v as string)}
              options={[
                { value: 'all', label: 'Tất cả nguồn phát sinh' },
                { value: 'stocktake', label: 'Đợt kiểm kê kho định kỳ' },
                { value: 'transfer_discrepancy', label: 'Biên bản lệch chuyển kho' },
                { value: 'defect_note', label: 'Biên bản phát hiện hàng hỏng bãi' },
              ]}
              className="w-full !h-10"
            />
          </div>

          <div className="pt-2 border-t border-border-divider">
            <label className="block mb-2 text-xs font-semibold text-text-muted">
              Loại biến động tồn kho
            </label>
            <div className="rounded-lg border border-border-divider bg-bg-neutral/40 p-3">
              <Checkbox
                checked={draftLossOnly}
                onChange={(e) => setDraftLossOnly(e.target.checked)}
              >
                <span className="text-xs font-semibold text-status-error flex items-center gap-1.5">
                  <ExclamationCircleOutlined /> Chỉ hiện phiếu giảm tồn (Hao hụt / Bể vỡ)
                </span>
              </Checkbox>
            </div>
          </div>
        </div>
      </AdvancedSearchDrawer>

      {/* 680px Inline Review / Approval Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={
          drawerAdjustment ? (
            <div className="flex items-center gap-2">
              <span className="font-mono text-base font-black text-brand">
                {drawerAdjustment.code}
              </span>
              <span
                className={`px-2 py-0.5 text-xs font-bold rounded ${
                  drawerAdjustment.status === 'pending'
                    ? 'bg-brand-light text-brand'
                    : drawerAdjustment.status === 'applied' || drawerAdjustment.status === 'approved'
                    ? 'bg-status-success/10 text-status-success'
                    : 'bg-status-error/10 text-status-error'
                }`}
              >
                {drawerAdjustment.status === 'pending'
                  ? 'Chờ duyệt'
                  : drawerAdjustment.status === 'applied' || drawerAdjustment.status === 'approved'
                  ? 'Đã áp dụng thẻ kho'
                  : 'Từ chối'}
              </span>
            </div>
          ) : (
            'Chi tiết phiếu điều chỉnh'
          )
        }
        width={680}
        footer={
          drawerAdjustment && drawerAdjustment.status === 'pending' ? (
            <div className="flex items-center justify-between py-2 border-t border-border-divider">
              <Button
                variant="danger-outline"
                size="sm"
                onClick={() => handleOpenReject(drawerAdjustment)}
                leftIcon={<CloseCircleOutlined />}
              >
                Từ chối phiếu
              </Button>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setDrawerOpen(false)}>
                  Đóng
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleDrawerConfirmApprove}
                  leftIcon={<CheckCircleOutlined />}
                  className="font-bold"
                >
                  Duyệt &amp; Cập nhật thẻ kho
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex justify-end py-2 border-t border-border-divider">
              <Button variant="outline" size="sm" onClick={() => setDrawerOpen(false)}>
                Đóng
              </Button>
            </div>
          )
        }
      >
        {drawerAdjustment && (
          <div className="space-y-4">
            {/* Context Summary Banner */}
            <div className="bg-bg-neutral/40 rounded-xl p-3 border border-border-divider space-y-2">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-bold text-text-main text-sm">
                    Kho: {drawerAdjustment.warehouseName}
                  </div>
                  <div className="text-xs text-text-secondary mt-0.5">
                    Phân khu: <strong className="text-text-main">{drawerAdjustment.warehouseZone || 'Toàn kho'}</strong>
                  </div>
                  <div className="text-xs text-text-muted mt-0.5">
                    Chứng từ nguồn: <strong className="font-mono text-brand">{drawerAdjustment.sourceDoc}</strong> &bull; Ngày tạo: {drawerAdjustment.createdAt}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-text-muted uppercase">Tác động tài chính ròng</div>
                  <div className={`text-lg font-mono font-black ${drawerAdjustment.totalImpactValue < 0 ? 'text-status-error' : 'text-brand'}`}>
                    {formatVND(drawerAdjustment.totalImpactValue)}
                  </div>
                  <div className="text-[11px] text-text-secondary font-mono">
                    {drawerAdjustment.totalImpactSqm} m² ({drawerAdjustment.totalIncreaseQty - drawerAdjustment.totalDecreaseQty} hộp)
                  </div>
                </div>
              </div>

              {drawerAdjustment.notes && (
                <div className="text-xs bg-white p-2 rounded border border-border-divider text-text-secondary">
                  <strong>Ghi chú từ thủ kho:</strong> {drawerAdjustment.notes}
                </div>
              )}
            </div>

            {/* Drawer Tabs */}
            <Tabs
              activeKey={drawerTab}
              onChange={(k) => setDrawerTab(k)}
              items={[
                { key: 'items', label: `Dòng gạch điều chỉnh (${drawerAdjustment.items.length})` },
                { key: 'accounting', label: 'Định khoản kế toán' },
                { key: 'source', label: 'Chứng từ nguồn & Hiện trường' },
                { key: 'audit', label: 'Nhật ký phê duyệt' },
              ]}
            />

            {/* Tab 1: Items Table */}
            {drawerTab === 'items' && (
              <div className="space-y-3">
                <Table<AdjustmentItem>
                  columns={drawerItemColumns}
                  dataSource={drawerAdjustment.items}
                  rowKey="id"
                  pagination={false}
                />
              </div>
            )}

            {/* Tab 2: Accounting Entries */}
            {drawerTab === 'accounting' && (
              <div className="space-y-4">
                <Alert
                  type="info"
                  message="Quy tắc kế toán phân bổ chi phí tồn kho gạch"
                  description="Khi Store Owner duyệt phiếu, hệ thống tự động ghi sổ tài khoản chi phí tương ứng và giảm trực tiếp số dư giá trị hàng hoá gạch ốp lát trên Bảng cân đối thử."
                />

                <div className="p-3.5 rounded-xl border border-border-divider bg-bg-neutral/40 space-y-2">
                  <div className="font-bold text-text-main text-xs uppercase">
                    Bút toán định khoản tự động dự kiến:
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between p-2 rounded bg-white border border-border-divider/60">
                      <div>
                        <strong className="text-brand">Nợ TK 632 / 811</strong>: Chi phí hao hụt / Hỏng hàng tồn kho
                      </div>
                      <span className="font-mono font-bold text-status-error">
                        {formatVND(Math.abs(drawerAdjustment.totalImpactValue))}
                      </span>
                    </div>
                    <div className="flex justify-between p-2 rounded bg-white border border-border-divider/60">
                      <div>
                        <strong className="text-text-main">Có TK 1561</strong>: Giảm giá vốn hàng gạch ốp lát tại kho
                      </div>
                      <span className="font-mono font-bold text-status-error">
                        {formatVND(Math.abs(drawerAdjustment.totalImpactValue))}
                      </span>
                    </div>
                  </div>
                </div>

                {drawerAdjustment.status === 'pending' ? (
                  <div className="space-y-3 p-3.5 rounded-xl border border-brand/30 bg-bg-brand-soft/30">
                    <div>
                      <label className="block text-xs font-bold text-text-main mb-1">
                        Lựa chọn tài khoản chi phí hạch toán <span className="text-status-error">*</span>:
                      </label>
                      <Select
                        value={drawerAccount}
                        onChange={(v) => setDrawerAccount(v as StockAdjustment['accountingAccount'])}
                        options={[
                          {
                            value: 'Hao hụt định mức',
                            label: 'Hao hụt định mức (Vỡ vụn tự nhiên <= 1.5% - Ghi nhận TK 632 Giá vốn)',
                          },
                          {
                            value: 'Mất mát',
                            label: 'Mất mát tài sản kho (Thiếu hàng không rõ lý do - Tạm treo TK 1388 quy trách nhiệm)',
                          },
                          {
                            value: 'Hư hỏng',
                            label: 'Hư hỏng nứt vỡ bốc xếp/ẩm mốc (Ghi nhận TK 811 Chi phí khác)',
                          },
                          {
                            value: 'Sai lệch nhập liệu',
                            label: 'Sai lệch nhập liệu (Điều chỉnh trực tiếp giá trị tồn kho TK 1561)',
                          },
                        ]}
                        className="w-full"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-text-main mb-1">
                        Ghi chú quyết định của Store Owner:
                      </label>
                      <Input.TextArea
                        value={drawerNotes}
                        onChange={(e) => setDrawerNotes(e.target.value)}
                        placeholder="VD: Hao hụt nứt vỡ nằm trong tỷ lệ cho phép của quý..."
                        rows={2}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="p-3 bg-white rounded-xl border border-border-divider space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-text-muted">Tài khoản đã hạch toán:</span>
                      <strong className="text-brand font-semibold">{drawerAdjustment.accountingAccount || 'Chưa định khoản'}</strong>
                    </div>
                    {drawerAdjustment.approvedBy && (
                      <div className="flex justify-between">
                        <span className="text-text-muted">Người phê duyệt:</span>
                        <strong className="text-text-main">{drawerAdjustment.approvedBy} ({drawerAdjustment.approvalDate})</strong>
                      </div>
                    )}
                    {drawerAdjustment.approvalNotes && (
                      <div className="flex justify-between">
                        <span className="text-text-muted">Ghi chú duyệt:</span>
                        <span className="text-text-secondary">{drawerAdjustment.approvalNotes}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Tab 3: Source Document */}
            {drawerTab === 'source' && (
              <div className="space-y-3">
                <div className="p-3.5 bg-bg-neutral/40 rounded-xl border border-border-divider space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-text-muted">Loại chứng từ nguồn:</span>
                    <strong className="text-text-main">
                      {drawerAdjustment.sourceDocType === 'stocktake'
                        ? 'Đợt kiểm kê định kỳ'
                        : drawerAdjustment.sourceDocType === 'transfer_discrepancy'
                        ? 'Biên bản chênh lệch chuyển kho'
                        : 'Biên bản kiểm tra hàng lỗi'}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-text-muted">Mã chứng từ:</span>
                    <span className="font-mono font-bold text-brand">{drawerAdjustment.sourceDoc}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-text-muted">Kho áp dụng:</span>
                    <span className="font-semibold text-text-main">{drawerAdjustment.warehouseName}</span>
                  </div>
                </div>

                <div className="p-3 rounded-lg border border-border-divider bg-white text-xs space-y-1">
                  <div className="font-semibold text-text-main">Ghi nhận từ nhân sự kho:</div>
                  <p className="text-text-secondary">
                    {drawerAdjustment.notes || 'Không có ghi nhận bổ sung từ nhân viên lập biên bản.'}
                  </p>
                </div>
              </div>
            )}

            {/* Tab 4: Audit Trail */}
            {drawerTab === 'audit' && (
              <div className="space-y-3 text-xs">
                <div className="p-3 bg-white rounded-xl border border-border-divider space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-brand" />
                    <strong>Tạo yêu cầu điều chỉnh:</strong>
                    <span className="text-text-muted">{drawerAdjustment.createdAt}</span>
                  </div>
                  <p className="text-text-secondary pl-4">
                    Khởi tạo từ chứng từ nguồn {drawerAdjustment.sourceDoc} tại {drawerAdjustment.warehouseName}.
                  </p>
                </div>

                {drawerAdjustment.approvalDate && (
                  <div className="p-3 bg-white rounded-xl border border-border-divider space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-status-success" />
                      <strong>Đã phê duyệt &amp; hạch toán thẻ kho:</strong>
                      <span className="text-text-muted">{drawerAdjustment.approvalDate}</span>
                    </div>
                    <p className="text-text-secondary pl-4">
                      Phê duyệt bởi: <strong>{drawerAdjustment.approvedBy}</strong> &bull; Tài khoản: {drawerAdjustment.accountingAccount}
                    </p>
                  </div>
                )}

                {drawerAdjustment.rejectionReason && (
                  <div className="p-3 bg-red-50 rounded-xl border border-red-200 space-y-2 text-status-error">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-status-error" />
                      <strong>Đã từ chối phiếu điều chỉnh:</strong>
                    </div>
                    <p className="pl-4">
                      Lý do: <strong>{drawerAdjustment.rejectionReason}</strong>
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* Quick Approve Modal */}
      <Dialog
        open={quickApproveModalOpen}
        onClose={() => setQuickApproveModalOpen(false)}
        title="Duyệt nhanh phiếu điều chỉnh tồn kho"
        width={480}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" size="sm" onClick={() => setQuickApproveModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="primary" size="sm" onClick={handleConfirmQuickApprove}>
              Xác nhận duyệt
            </Button>
          </div>
        }
      >
        {quickAdjustment && (
          <div className="space-y-3 py-2 text-xs">
            <p className="text-text-secondary">
              Bạn đang phê duyệt phiếu <strong className="font-mono text-brand">{quickAdjustment.code}</strong> với tác động tài chính{' '}
              <strong className="text-status-error font-mono">{formatVND(quickAdjustment.totalImpactValue)}</strong> ({quickAdjustment.totalImpactSqm} m²).
            </p>

            <div>
              <label className="block font-semibold text-text-main mb-1">
                Tài khoản hạch toán chi phí <span className="text-status-error">*</span>:
              </label>
              <Select
                value={quickAccount}
                onChange={(v) => setQuickAccount(v as StockAdjustment['accountingAccount'])}
                options={[
                  { value: 'Hao hụt định mức', label: 'Hao hụt định mức kho (vỡ vụn tự nhiên <= 1.5%)' },
                  { value: 'Mất mát', label: 'Mất mát tài sản (tạm treo TK 1388)' },
                  { value: 'Hư hỏng', label: 'Hư hỏng nứt vỡ do bốc dỡ kho' },
                  { value: 'Sai lệch nhập liệu', label: 'Sai lệch nhập liệu kiểm đếm' },
                ]}
                className="w-full"
              />
            </div>

            <div>
              <label className="block font-semibold text-text-main mb-1">Ghi chú (tuỳ chọn):</label>
              <Input.TextArea
                value={quickNotes}
                onChange={(e) => setQuickNotes(e.target.value)}
                placeholder="Ghi chú phê duyệt..."
                rows={2}
              />
            </div>
          </div>
        )}
      </Dialog>

      {/* Reject Modal */}
      <Dialog
        open={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title="Từ chối yêu cầu điều chỉnh tồn kho"
        width={480}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" size="sm" onClick={() => setRejectModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="danger" size="sm" onClick={handleConfirmReject}>
              Xác nhận từ chối
            </Button>
          </div>
        }
      >
        {rejectAdjustment && (
          <div className="space-y-3 py-2 text-xs">
            <p className="text-text-secondary">
              Từ chối phiếu <strong className="font-mono text-brand">{rejectAdjustment.code}</strong> sẽ giữ nguyên số dư tồn kho sổ sách và yêu cầu thủ kho kiểm tra lại hiện trường.
            </p>

            <div>
              <label className="block font-semibold text-text-main mb-1">
                Lý do từ chối <span className="text-status-error">*</span>:
              </label>
              <Input.TextArea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="VD: Số lượng hao hụt vượt dung sai, yêu cầu kiểm đếm lại pallet tầng 2..."
                rows={3}
              />
            </div>
          </div>
        )}
      </Dialog>

      {/* Batch Approve Modal */}
      <Dialog
        open={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        title={`Duyệt đồng loạt ${selectedRowKeys.length} phiếu điều chỉnh`}
        width={500}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" size="sm" onClick={() => setBatchModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="primary" size="sm" onClick={handleBatchApprove}>
              Xác nhận duyệt đồng loạt
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <Alert
            type="info"
            message={`Xác nhận phê duyệt ${selectedRowKeys.length} phiếu điều chỉnh`}
            description="Toàn bộ các phiếu được chọn sẽ chuyển sang trạng thái Đã áp dụng, trừ tồn kho và hạch toán vào tài khoản chi phí đã chọn."
          />

          <div>
            <label className="block font-semibold text-text-main mb-1">
              Phân bổ vào tài khoản chi phí <span className="text-status-error">*</span>:
            </label>
            <Select
              value={batchAccount}
              onChange={(v) => setBatchAccount(v as StockAdjustment['accountingAccount'])}
              options={[
                { value: 'Hao hụt định mức', label: 'Hao hụt định mức (Tỷ lệ cho phép <= 1.5%)' },
                { value: 'Hư hỏng', label: 'Hư hỏng nứt vỡ trong lưu kho và bốc dỡ' },
                { value: 'Mất mát', label: 'Mất mát hàng hoá kho' },
                { value: 'Sai lệch nhập liệu', label: 'Sai lệch nhập liệu ban đầu' },
              ]}
              className="w-full"
            />
          </div>

          <div>
            <label className="block font-semibold text-text-main mb-1">Ghi chú đợt duyệt:</label>
            <Input.TextArea
              value={batchNotes}
              onChange={(e) => setBatchNotes(e.target.value)}
              placeholder="VD: Duyệt cân đối sau đợt kiểm kê định kỳ tháng 10..."
              rows={2}
            />
          </div>
        </div>
      </Dialog>
    </div>
  );
};
