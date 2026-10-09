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
  ReloadOutlined,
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

  type AccountingAccount = NonNullable<StockAdjustment['accountingAccount']>;

  // Inline Review / Approval Drawer state (680px)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerAdjustment, setDrawerAdjustment] = useState<StockAdjustment | null>(null);
  const [drawerTab, setDrawerTab] = useState('items');
  const [drawerAccount, setDrawerAccount] = useState<AccountingAccount>('Hao hụt định mức');
  const [drawerNotes, setDrawerNotes] = useState('');

  // Quick Approve Modal
  const [quickApproveModalOpen, setQuickApproveModalOpen] = useState(false);
  const [quickAdjustment, setQuickAdjustment] = useState<StockAdjustment | null>(null);
  const [quickAccount, setQuickAccount] = useState<AccountingAccount>('Hao hụt định mức');
  const [quickNotes, setQuickNotes] = useState('');

  // Reject Modal
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectAdjustment, setRejectAdjustment] = useState<StockAdjustment | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Batch Approve Modal
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchAccount, setBatchAccount] = useState<AccountingAccount>('Hao hụt định mức');
  const [batchNotes, setBatchNotes] = useState('');

  const refreshList = () => {
    setAdjustments([...ownerStore.getAdjustments()]);
  };

  const handleResetMockData = () => {
    const list = ownerStore.resetAdjustments();
    setAdjustments(list);
    setSelectedRowKeys([]);
    message.success('Đã khôi phục dữ liệu mẫu 6 phiếu điều chỉnh tồn kho!');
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

  const hasActiveFilters = Boolean(searchQuery.trim()) || activeAdvancedCount > 0 || activeTab !== 'pending';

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
    setActiveTab('pending');
  };

  const clearAdvancedFilters = () => {
    setSelectedWarehouse('all');
    setSelectedSourceType('all');
    setLossOnly(false);
    setDraftWarehouse('all');
    setDraftSourceType('all');
    setDraftLossOnly(false);
  };

  // Filtered List
  const filtered = useMemo(() => {
    return adjustments.filter((item) => {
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
      if (lossOnly && item.totalImpactValue >= 0) return false;

      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchCode = item.code.toLowerCase().includes(q);
        const matchSource = item.sourceDoc.toLowerCase().includes(q);
        const matchWh = item.warehouseName.toLowerCase().includes(q);
        const matchNotes = (item.notes || '').toLowerCase().includes(q);
        const matchItems = item.items?.some(
          (i) =>
            i.productName.toLowerCase().includes(q) ||
            i.productSku.toLowerCase().includes(q) ||
            i.lotNumber.toLowerCase().includes(q),
        );
        if (!matchCode && !matchSource && !matchWh && !matchNotes && !matchItems) return false;
      }

      return true;
    });
  }, [adjustments, activeTab, selectedWarehouse, selectedSourceType, lossOnly, searchQuery]);

  // Aggregate Stats
  const stats = useMemo(() => {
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

  // Handlers for Drawer & Actions
  const handleOpenDrawer = (item: StockAdjustment) => {
    setDrawerAdjustment(item);
    setDrawerTab('items');
    setDrawerAccount((item.accountingAccount as AccountingAccount) || 'Hao hụt định mức');
    setDrawerNotes(item.approvalNotes || '');
    setDrawerOpen(true);
  };

  const handleOpenQuickApprove = (item: StockAdjustment) => {
    setQuickAdjustment(item);
    setQuickAccount((item.accountingAccount as AccountingAccount) || 'Hao hụt định mức');
    setQuickNotes('');
    setQuickApproveModalOpen(true);
  };

  const handleConfirmQuickApprove = () => {
    if (!quickAdjustment) return;
    ownerStore.approveAdjustment(quickAdjustment.id, quickAccount, quickNotes.trim() || undefined);
    message.success(`Đã phê duyệt phiếu ${quickAdjustment.code} và định khoản vào TK [${quickAccount}]!`);
    setQuickApproveModalOpen(false);
    refreshList();
  };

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
    message.warning(`Đã từ chối phiếu điều chỉnh ${rejectAdjustment.code}!`);
    setRejectModalOpen(false);
    if (drawerAdjustment?.id === rejectAdjustment.id) {
      setDrawerOpen(false);
    }
    refreshList();
  };

  const handleBatchApprove = () => {
    if (selectedRowKeys.length === 0) return;
    ownerStore.batchApproveAdjustments(
      selectedRowKeys as string[],
      batchAccount,
      batchNotes.trim() || undefined,
    );
    message.success(`Đã phê duyệt ${selectedRowKeys.length} phiếu điều chỉnh và định khoản vào TK [${batchAccount}]!`);
    setSelectedRowKeys([]);
    setBatchModalOpen(false);
    refreshList();
  };

  const handleDrawerConfirmApprove = () => {
    if (!drawerAdjustment) return;
    ownerStore.approveAdjustment(drawerAdjustment.id, drawerAccount, drawerNotes.trim() || undefined);
    message.success(`Đã phê duyệt phiếu ${drawerAdjustment.code} và đồng bộ thẻ kho thành công!`);
    setDrawerOpen(false);
    refreshList();
  };

  const formatVND = (num: number) => {
    return new Intl.NumberFormat('vi-VN').format(Math.round(num)) + ' đ';
  };

  // Helper source doc badge
  const renderSourceDocBadge = (type: StockAdjustment['sourceDocType']) => {
    switch (type) {
      case 'stocktake':
        return (
          <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold bg-brand-light text-brand border border-border-brand/30">
            <AuditOutlined className="text-[10px]" /> Kiểm kê định kỳ
          </span>
        );
      case 'transfer_discrepancy':
        return (
          <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold bg-bg-neutral text-text-main border border-border-divider">
            <SwapOutlined className="text-[10px]" /> Lệch chuyển kho
          </span>
        );
      case 'defect_note':
        return (
          <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold bg-status-error/10 text-status-error border border-status-error/20">
            <WarningOutlined className="text-[10px]" /> Biên bản hàng hỏng
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold bg-bg-neutral text-text-muted border border-border-divider">
            <FileDoneOutlined className="text-[10px]" /> Khác
          </span>
        );
    }
  };

  // Columns for main table
  const columns: ColumnsType<StockAdjustment> = [
    {
      title: 'Mã Phiếu & Nguồn',
      key: 'code',
      width: 195,
      render: (_, r) => (
        <div className="space-y-1">
          <div>
            <Button
              variant="link"
              size="sm"
              onClick={() => handleOpenDrawer(r)}
              className="!p-0 !h-auto font-mono font-bold text-brand hover:underline text-sm"
            >
              {r.code}
            </Button>
          </div>
          <div>
            {r.sourceDocType === 'stocktake' ? (
              <Button
                variant="link"
                size="sm"
                onClick={() => navigate('/stocktakes')}
                className="!p-0 !h-auto font-mono text-xs text-brand font-semibold hover:underline"
              >
                {r.sourceDoc}
              </Button>
            ) : r.sourceDocType === 'transfer_discrepancy' ? (
              <Button
                variant="link"
                size="sm"
                onClick={() => navigate('/transfers')}
                className="!p-0 !h-auto font-mono text-xs text-brand font-semibold hover:underline"
              >
                {r.sourceDoc}
              </Button>
            ) : (
              <span className="font-mono text-xs text-text-main font-semibold">{r.sourceDoc}</span>
            )}
          </div>
          <div>{renderSourceDocBadge(r.sourceDocType)}</div>
        </div>
      ),
    },
    {
      title: 'Kho & Khu Vực Kệ',
      key: 'warehouse',
      width: 175,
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
      width: 250,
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
            <div className="text-[11px] text-text-muted flex flex-wrap items-center gap-1">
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
              <span className="text-[11px] text-brand font-medium block">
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
      width: 170,
      render: (_, r) => {
        const netBoxes = r.totalIncreaseQty - r.totalDecreaseQty;
        const isNegative = netBoxes < 0;
        const sqm = r.totalImpactSqm ?? Math.round(netBoxes * 1.44 * 100) / 100;
        return (
          <div>
            <div className={`font-mono font-bold text-sm ${isNegative ? 'text-status-error' : 'text-brand'}`}>
              {netBoxes > 0 ? `+${netBoxes}` : netBoxes} hộp
            </div>
            <div className="text-[11px] text-text-secondary font-mono">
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
      width: 175,
      sorter: (a, b) => a.totalImpactValue - b.totalImpactValue,
      render: (val: number, r) => {
        const isNeg = val < 0;
        return (
          <div className="space-y-1">
            <div className={`font-bold font-mono text-sm ${isNeg ? 'text-status-error' : 'text-brand'}`}>
              {formatVND(val)}
            </div>
            {r.accountingAccount ? (
              <span className="inline-block text-[10px] font-semibold bg-bg-neutral text-text-main px-1.5 py-0.5 rounded border border-border-divider">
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
      width: 155,
      render: (_, r) => (
        <div className="space-y-1">
          <span className="text-[11px] text-text-muted block">{r.createdAt}</span>
          {r.status === 'pending' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-brand-light text-brand border border-brand/20">
              <ClockCircleOutlined className="text-[10px]" /> Chờ duyệt
            </span>
          )}
          {(r.status === 'approved' || r.status === 'applied') && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-bg-neutral text-brand border border-border-brand/40">
              <CheckCircleOutlined className="text-[10px]" /> Đã áp dụng
            </span>
          )}
          {r.status === 'rejected' && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-status-error/10 text-status-error border border-status-error/20">
              <CloseCircleOutlined className="text-[10px]" /> Từ chối
            </span>
          )}
        </div>
      ),
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      width: 175,
      fixed: 'right',
      render: (_, r) => (
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleOpenDrawer(r)}
            className="text-xs"
            leftIcon={<EyeOutlined />}
          >
            {r.status === 'pending' ? 'Duyệt' : 'Xem'}
          </Button>
          {r.status === 'pending' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleOpenQuickApprove(r)}
              className="text-xs border-brand text-brand hover:bg-brand-light"
            >
              Duyệt nhanh
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/adjustments/${r.id}`)}
            className="text-xs text-text-muted hover:text-brand"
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
      width: 210,
      render: (_, item) => (
        <div className="space-y-0.5">
          <div className="font-semibold text-text-main text-xs">{item.productName}</div>
          <div className="text-[11px] text-text-muted flex items-center gap-1.5">
            SKU: <span className="font-mono text-brand font-bold">{item.productSku}</span>
            • Lô: <span className="font-mono text-text-main font-semibold">{item.lotNumber}</span>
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
            <div className="mt-1 text-[11px] text-status-error bg-status-error/5 p-1 rounded border border-status-error/20">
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
      width: 105,
      render: (v, item) => (
        <div className="text-xs">
          <div className="font-mono font-semibold text-text-main">{v} hộp</div>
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
      width: 105,
      render: (v, item) => (
        <div className="text-xs">
          <div className="font-mono font-bold text-brand">{v} hộp</div>
          <div className="text-[10px] text-text-muted">
            {Math.round(v * (item.sqmPerBox || 1.44) * 100) / 100} m²
          </div>
        </div>
      ),
    },
    {
      title: 'Chênh Lệch',
      dataIndex: 'diffQty',
      key: 'diffQty',
      width: 110,
      render: (v, item) => {
        const diffSqm = item.diffSqm ?? Math.round(v * (item.sqmPerBox || 1.44) * 100) / 100;
        return (
          <div className="text-xs">
            <div className={`font-mono font-bold ${v < 0 ? 'text-status-error' : 'text-brand'}`}>
              {v > 0 ? `+${v}` : v} hộp
            </div>
            <div className="text-[10px] font-mono text-text-secondary">
              {diffSqm > 0 ? `+${diffSqm}` : diffSqm} m²
            </div>
          </div>
        );
      },
    },
    {
      title: 'Trị Giá',
      dataIndex: 'impactValue',
      key: 'impactValue',
      width: 125,
      render: (v) => (
        <div className={`font-mono font-bold text-xs ${v < 0 ? 'text-status-error' : 'text-brand'}`}>
          {formatVND(v)}
        </div>
      ),
    },
  ];

  return (
    <div className="w-full max-w-full space-y-6 px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
      {/* 1. Header Section */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between pb-1">
        <div className="space-y-1.5 max-w-2xl xl:max-w-3xl">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
              <AuditOutlined /> Quản lý tồn kho gạch • Cân đối thẻ kho
            </span>
            <span className="text-xs font-semibold text-text-muted">
              Phê duyệt chênh lệch & hạch toán chi phí
            </span>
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
            variant="outline"
            size="md"
            leftIcon={<ReloadOutlined />}
            onClick={handleResetMockData}
            className="text-xs font-semibold"
          >
            Dữ liệu mẫu
          </Button>

          {selectedRowKeys.length > 0 && (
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

      {/* 2. Interactive KPI Metric Cards Strip (5 Cards) - 60-30-10 & 3-Tier Layout */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {/* Card 1: Pending Count */}
        <div
          onClick={() => setActiveTab('pending')}
          className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-brand ${
            activeTab === 'pending'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-brand uppercase tracking-wider">
              Chờ Duyệt Cân Đối
            </span>
            <span className="rounded-full bg-brand-light p-2 text-brand">
              <ClockCircleOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.pendingCount}</span>
            <span className="text-xs text-text-muted">phiếu phát sinh</span>
          </div>
          <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-text-muted truncate">
            Cần Store Owner chọn TK chi phí
          </div>
        </div>

        {/* Card 2: Pending Loss Value (Single status accent) */}
        <div
          onClick={() => setActiveTab('loss_only')}
          className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-status-error ${
            activeTab === 'loss_only'
              ? 'border-status-error bg-status-error/5 ring-1 ring-status-error'
              : 'border-border-divider bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-status-error uppercase tracking-wider">
              Giảm Tồn Chờ Duyệt
            </span>
            <span className="rounded-full bg-status-error/10 p-2 text-status-error">
              <WarningOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-lg sm:text-xl font-black text-status-error font-mono">
              {formatVND(stats.pendingLossValue)}
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-status-error truncate font-medium">
            Ảnh hưởng trực tiếp kết quả KD
          </div>
        </div>

        {/* Card 3: Net Area Impact */}
        <div
          onClick={() => setActiveTab('all')}
          className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-brand ${
            activeTab === 'all'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Tác Động m² Ròng
            </span>
            <span className="rounded-full bg-brand-light p-2 text-brand">
              <SwapOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-text-main font-mono">
              {stats.pendingNetSqm > 0 ? `+${stats.pendingNetSqm.toFixed(2)}` : stats.pendingNetSqm.toFixed(2)}
            </span>
            <span className="text-xs text-text-muted">m² quy đổi</span>
          </div>
          <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-text-muted truncate">
            Quy chuẩn theo diện tích lát nền
          </div>
        </div>

        {/* Card 4: Applied Count */}
        <div
          onClick={() => setActiveTab('applied')}
          className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-brand ${
            activeTab === 'applied'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Đã Vào Thẻ Kho
            </span>
            <span className="rounded-full bg-brand-light p-2 text-brand">
              <CheckCircleOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.appliedCount}</span>
            <span className="text-xs text-text-muted">phiếu hoàn tất</span>
          </div>
          <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-text-muted truncate">
            Đã đồng bộ sang sổ cái kế toán
          </div>
        </div>

        {/* Card 5: Sources Breakdown */}
        <div
          onClick={() => setActiveTab('stocktake_source')}
          className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-brand ${
            activeTab === 'stocktake_source' || activeTab === 'transfer_source'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Nguồn Phát Sinh
            </span>
            <span className="rounded-full bg-brand-light p-2 text-brand">
              <AuditOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-lg sm:text-xl font-black text-text-main">
              {stats.stocktakeSourceCount} <span className="text-xs font-normal text-text-muted">KK</span> • {stats.transferSourceCount} <span className="text-xs font-normal text-text-muted">CK</span>
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-text-muted truncate">
            Từ đợt kiểm kê & chuyển kho
          </div>
        </div>
      </div>

      {/* 3. Main Table Card with Search, Filter Drawer, and Tabs */}
      <Card className="border-border-divider p-0 overflow-hidden shadow-xs rounded-xl">
        {/* Search & Filter Header */}
        <div className="px-5 py-4 border-b border-border-divider flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white">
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
            <div className="w-full sm:w-[400px] lg:w-[440px]">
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
          <div className="flex flex-wrap items-center gap-1.5 px-5 py-2.5 border-b border-border-divider/50 bg-bg-neutral/40">
            <span className="text-[11px] font-semibold text-text-muted mr-1">Đang lọc theo:</span>
            {selectedWarehouse !== 'all' && (
              <Tag
                closable
                onClose={() => setSelectedWarehouse('all')}
                className="rounded-full bg-brand-light border-border-brand text-brand text-[11px] px-2.5 py-0.5"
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
        <div className="px-5 pt-2 border-b border-border-divider">
          <Tabs
            activeKey={activeTab}
            onChange={(k) => setActiveTab(k)}
            items={[
              {
                key: 'pending',
                label: (
                  <span className="flex items-center gap-1.5 font-semibold">
                    Chờ duyệt
                    <span className="rounded-full bg-brand-light px-2 py-0.5 text-[11px] font-bold text-brand">
                      {stats.pendingCount}
                    </span>
                  </span>
                ),
              },
              { key: 'applied', label: `Đã áp dụng (${stats.appliedCount})` },
              {
                key: 'loss_only',
                label: (
                  <span className="flex items-center gap-1.5 font-semibold">
                    Hao hụt & Vỡ nứt
                    {stats.lossCount > 0 && (
                      <span className="rounded-full bg-status-error/10 px-2 py-0.5 text-[11px] font-bold text-status-error">
                        {stats.lossCount}
                      </span>
                    )}
                  </span>
                ),
              },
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
          className="overflow-x-auto"
          rowSelection={{
            selectedRowKeys,
            onChange: (keys) => setSelectedRowKeys(keys),
            getCheckboxProps: (record) => ({
              disabled: record.status !== 'pending',
            }),
          }}
          locale={{
            emptyText: (
              <EmptyState
                variant="simple"
                description={
                  <div className="space-y-1 py-4">
                    <p className="text-sm font-semibold text-text-main">Không tìm thấy phiếu điều chỉnh phù hợp</p>
                    <p className="text-xs text-text-muted">
                      Vui lòng thử tìm kiếm với từ khóa khác hoặc điều chỉnh bộ lọc kho / trạng thái
                    </p>
                  </div>
                }
                action={
                  hasActiveFilters ? (
                    <Button variant="outline" size="sm" onClick={clearAllFilters}>
                      Xoá tất cả bộ lọc
                    </Button>
                  ) : undefined
                }
              />
            ),
          }}
        />
      </Card>

      {/* 4. Advanced Search Drawer */}
      <AdvancedSearchDrawer
        open={advancedSearchOpen}
        onClose={() => setAdvancedSearchOpen(false)}
        onApply={handleApplyAdvancedSearch}
        onReset={clearAdvancedFilters}
        title="Tìm kiếm nâng cao Điều chỉnh kho"
        width={400}
      >
        <div className="flex flex-col gap-4 text-xs">
          <div>
            <label className="block mb-1.5 font-semibold text-text-muted">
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
            <label className="block mb-1.5 font-semibold text-text-muted">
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
            <label className="block mb-2 font-semibold text-text-muted">
              Loại biến động tồn kho
            </label>
            <div className="rounded-lg border border-border-divider bg-bg-neutral/40 p-3">
              <Checkbox
                checked={draftLossOnly}
                onChange={(e) => setDraftLossOnly(e.target.checked)}
              >
                <span className="font-semibold text-status-error flex items-center gap-1.5 text-xs">
                  <ExclamationCircleOutlined /> Chỉ hiện phiếu giảm tồn (Hao hụt / Bể vỡ)
                </span>
              </Checkbox>
            </div>
          </div>
        </div>
      </AdvancedSearchDrawer>

      {/* 5. 680px Inline Review / Approval Drawer */}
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
                    ? 'bg-bg-neutral text-brand border border-border-divider'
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
                  Duyệt & Cập nhật thẻ kho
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
                    Chứng từ nguồn: <strong className="font-mono text-brand">{drawerAdjustment.sourceDoc}</strong> • Ngày tạo: {drawerAdjustment.createdAt}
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
              <div className="space-y-4 text-xs">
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
                  <div className="space-y-3 p-3.5 rounded-xl border border-border-brand/30 bg-brand-light/20">
                    <div>
                      <label className="block text-xs font-bold text-text-main mb-1">
                        Lựa chọn tài khoản chi phí hạch toán <span className="text-status-error">*</span>:
                      </label>
                      <Select
                        value={drawerAccount}
                        onChange={(v) => setDrawerAccount(v as AccountingAccount)}
                        options={[
                          {
                            value: 'Hao hụt định mức',
                            label: 'Hao hụt định mức (Vỡ vụn tự nhiên ≤ 1.5% - Ghi nhận TK 632 Giá vốn)',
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
              <div className="space-y-3 text-xs">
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
                      <span className="h-2 w-2 rounded-full bg-brand" />
                      <strong>Đã phê duyệt & hạch toán thẻ kho:</strong>
                      <span className="text-text-muted">{drawerAdjustment.approvalDate}</span>
                    </div>
                    <p className="text-text-secondary pl-4">
                      Phê duyệt bởi: <strong>{drawerAdjustment.approvedBy}</strong> • Tài khoản: {drawerAdjustment.accountingAccount}
                    </p>
                  </div>
                )}

                {drawerAdjustment.rejectionReason && (
                  <div className="p-3 bg-status-error/5 rounded-xl border border-status-error/20 space-y-2 text-status-error">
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

      {/* 6. Quick Approve Modal */}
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
                onChange={(v) => setQuickAccount(v as AccountingAccount)}
                options={[
                  { value: 'Hao hụt định mức', label: 'Hao hụt định mức kho (vỡ vụn tự nhiên ≤ 1.5%)' },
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

      {/* 7. Reject Modal */}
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

      {/* 8. Batch Approve Modal */}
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
              onChange={(v) => setBatchAccount(v as AccountingAccount)}
              options={[
                { value: 'Hao hụt định mức', label: 'Hao hụt định mức (Tỷ lệ cho phép ≤ 1.5%)' },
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
