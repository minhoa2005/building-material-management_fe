import React, { useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  DollarOutlined,
  DownloadOutlined,
  EyeOutlined,
  FieldTimeOutlined,
  RightOutlined,
  SafetyCertificateOutlined,
  ShopOutlined,
  ThunderboltOutlined,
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
  Tag,
  message,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { ownerStore } from '../ownerStore';
import type { ReplenishmentOrder } from '../ownerTypes';

export const ReplenishmentsListPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Load replenishment orders
  const [replenishments, setReplenishments] = useState<ReplenishmentOrder[]>(() =>
    ownerStore.getReplenishments(),
  );

  // Quick segment tab filter
  const [activeTab, setActiveTab] = useState<string>(() => {
    return searchParams.get('status') || 'pending';
  });

  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [supplierFilter, setSupplierFilter] = useState('all');
  const [overdueOnly, setOverdueOnly] = useState<boolean>(() => searchParams.get('overdue') === 'true');
  const [urgentOnly, setUrgentOnly] = useState<boolean>(() => searchParams.get('urgent') === 'true');
  const [highValueOnly, setHighValueOnly] = useState<boolean>(false);

  // Advanced Search Drawer state
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [draftWarehouse, setDraftWarehouse] = useState('all');
  const [draftPriority, setDraftPriority] = useState('all');
  const [draftSupplier, setDraftSupplier] = useState('all');
  const [draftOverdueOnly, setDraftOverdueOnly] = useState(false);
  const [draftUrgentOnly, setDraftUrgentOnly] = useState(false);
  const [draftHighValueOnly, setDraftHighValueOnly] = useState(false);

  // Drawer review state
  const [reviewDrawerOpen, setReviewDrawerOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<ReplenishmentOrder | null>(null);
  const [drawerApprovedQtys, setDrawerApprovedQtys] = useState<Record<string, number>>({});
  const [drawerNotes, setDrawerNotes] = useState('');

  // Reject Modal state
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectOrder, setRejectOrder] = useState<ReplenishmentOrder | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Batch Approval Modal state
  const [batchModalOpen, setBatchModalOpen] = useState(false);

  // Format VND currency
  const formatVND = (num: number) => {
    return new Intl.NumberFormat('vi-VN').format(Math.round(num)) + ' đ';
  };

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (warehouseFilter !== 'all') count++;
    if (priorityFilter !== 'all') count++;
    if (supplierFilter !== 'all') count++;
    if (overdueOnly) count++;
    if (urgentOnly) count++;
    if (highValueOnly) count++;
    return count;
  }, [warehouseFilter, priorityFilter, supplierFilter, overdueOnly, urgentOnly, highValueOnly]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || activeAdvancedCount > 0 || activeTab !== 'pending';

  const handleOpenAdvancedSearch = () => {
    setDraftWarehouse(warehouseFilter);
    setDraftPriority(priorityFilter);
    setDraftSupplier(supplierFilter);
    setDraftOverdueOnly(overdueOnly);
    setDraftUrgentOnly(urgentOnly);
    setDraftHighValueOnly(highValueOnly);
    setAdvancedSearchOpen(true);
  };

  const handleApplyAdvancedSearch = () => {
    setWarehouseFilter(draftWarehouse);
    setPriorityFilter(draftPriority);
    setSupplierFilter(draftSupplier);
    setOverdueOnly(draftOverdueOnly);
    setUrgentOnly(draftUrgentOnly);
    setHighValueOnly(draftHighValueOnly);
    setAdvancedSearchOpen(false);
  };

  const clearAllFilters = () => {
    setActiveTab('pending');
    setSearchQuery('');
    setWarehouseFilter('all');
    setPriorityFilter('all');
    setSupplierFilter('all');
    setOverdueOnly(false);
    setUrgentOnly(false);
    setHighValueOnly(false);
    setDraftWarehouse('all');
    setDraftPriority('all');
    setDraftSupplier('all');
    setDraftOverdueOnly(false);
    setDraftUrgentOnly(false);
    setDraftHighValueOnly(false);
  };

  const clearAdvancedFilters = () => {
    setWarehouseFilter('all');
    setPriorityFilter('all');
    setSupplierFilter('all');
    setOverdueOnly(false);
    setUrgentOnly(false);
    setHighValueOnly(false);
    setDraftWarehouse('all');
    setDraftPriority('all');
    setDraftSupplier('all');
    setDraftOverdueOnly(false);
    setDraftUrgentOnly(false);
    setDraftHighValueOnly(false);
  };

  // Filtered orders
  const filtered = useMemo(() => {
    return replenishments.filter((r) => {
      // 1. Tab filter
      if (activeTab === 'pending' && r.status !== 'pending') return false;
      if (activeTab === 'urgent') {
        if (r.status !== 'pending' || (r.priority !== 'urgent' && !r.items.some((i) => i.urgency === 'critical'))) {
          return false;
        }
      }
      if (activeTab === 'overdue') {
        if (r.status !== 'pending' || r.daysPending <= 2) return false;
      }
      if (activeTab === 'approved' && r.status !== 'approved') return false;
      if (activeTab === 'rejected' && r.status !== 'rejected') return false;

      // 2. Warehouse
      if (warehouseFilter !== 'all' && !r.warehouseName.toLowerCase().includes(warehouseFilter.toLowerCase())) {
        return false;
      }

      // 3. Priority
      if (priorityFilter !== 'all' && r.priority !== priorityFilter) return false;

      // 4. Supplier
      if (supplierFilter !== 'all' && !r.supplierName?.toLowerCase().includes(supplierFilter.toLowerCase())) {
        return false;
      }

      // 5. Overdue checkbox
      if (overdueOnly && (r.status !== 'pending' || r.daysPending <= 2)) return false;

      // 6. Urgent checkbox
      if (urgentOnly && (r.priority !== 'urgent' && !r.items.some((i) => i.urgency === 'critical'))) return false;

      // 7. High value checkbox (> 100M VND)
      if (highValueOnly && (r.estimatedTotalBudget || 0) < 100000000) return false;

      // 8. Search query
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchCode = r.code.toLowerCase().includes(q);
        const matchWh = r.warehouseName.toLowerCase().includes(q);
        const matchSupplier = (r.supplierName || '').toLowerCase().includes(q);
        const matchCreator = r.createdBy.toLowerCase().includes(q);
        const matchItems = r.items.some(
          (i) =>
            i.productSku.toLowerCase().includes(q) ||
            i.productName.toLowerCase().includes(q) ||
            (i.colorTone || '').toLowerCase().includes(q),
        );
        if (!matchCode && !matchWh && !matchSupplier && !matchCreator && !matchItems) return false;
      }

      return true;
    });
  }, [
    replenishments,
    activeTab,
    warehouseFilter,
    priorityFilter,
    supplierFilter,
    overdueOnly,
    urgentOnly,
    highValueOnly,
    searchQuery,
  ]);

  // Aggregate stats for KPI cards
  const stats = useMemo(() => {
    const totalCount = replenishments.length;
    const pendingOrders = replenishments.filter((r) => r.status === 'pending');
    const pendingCount = pendingOrders.length;
    const pendingItemsCount = pendingOrders.reduce((acc, r) => acc + r.items.length, 0);
    const pendingBudget = pendingOrders.reduce((acc, r) => acc + (r.estimatedTotalBudget || 0), 0);

    const urgentOrders = pendingOrders.filter(
      (r) => r.priority === 'urgent' || r.items.some((i) => i.urgency === 'critical'),
    );
    const urgentCount = urgentOrders.length;
    const urgentItemsCount = urgentOrders.reduce((acc, r) => acc + r.items.length, 0);

    const overdueCount = pendingOrders.filter((r) => r.daysPending > 2).length;
    const approvedCount = replenishments.filter((r) => r.status === 'approved').length;
    const rejectedCount = replenishments.filter((r) => r.status === 'rejected').length;
    const totalBudget = replenishments.reduce((acc, r) => acc + (r.estimatedTotalBudget || 0), 0);

    return {
      totalCount,
      pendingCount,
      pendingItemsCount,
      pendingBudget,
      urgentCount,
      urgentItemsCount,
      overdueCount,
      approvedCount,
      rejectedCount,
      totalBudget,
    };
  }, [replenishments]);

  // Open Review Drawer
  const handleOpenReview = (order: ReplenishmentOrder) => {
    setSelectedOrder(order);
    const initialQtys: Record<string, number> = {};
    order.items.forEach((item) => {
      initialQtys[item.id] = item.approvedQty ?? item.requestedQty;
    });
    setDrawerApprovedQtys(initialQtys);
    setDrawerNotes(order.approvalNotes || order.notes || '');
    setReviewDrawerOpen(true);
  };

  // Auto-fill suggested quantities in drawer
  const handleFillAllSuggested = () => {
    if (!selectedOrder) return;
    const filled: Record<string, number> = {};
    selectedOrder.items.forEach((item) => {
      filled[item.id] = item.requestedQty;
    });
    setDrawerApprovedQtys(filled);
    message.success('Đã áp dụng số lượng đề xuất ban đầu cho toàn bộ mặt hàng!');
  };

  // Confirm approve from drawer
  const handleConfirmApproveFromDrawer = () => {
    if (!selectedOrder) return;
    ownerStore.approveReplenishment(selectedOrder.id, drawerNotes.trim(), drawerApprovedQtys);
    setReplenishments(ownerStore.getReplenishments());
    setReviewDrawerOpen(false);
    message.success(
      `Đã phê duyệt thành công yêu cầu ${selectedOrder.code}! Đã chuyển lệnh sang Kế toán lập PO nhà máy.`,
    );
  };

  // Open reject modal
  const handleOpenReject = (order: ReplenishmentOrder) => {
    setRejectOrder(order);
    setRejectionReason('');
    setRejectModalOpen(true);
  };

  // Confirm reject
  const handleConfirmReject = () => {
    if (!rejectOrder) return;
    if (!rejectionReason.trim()) {
      message.error('Bắt buộc phải nhập lý do từ chối yêu cầu bổ sung hàng!');
      return;
    }
    ownerStore.rejectReplenishment(rejectOrder.id, rejectionReason.trim());
    setReplenishments(ownerStore.getReplenishments());
    setRejectModalOpen(false);
    if (reviewDrawerOpen && selectedOrder?.id === rejectOrder.id) {
      setReviewDrawerOpen(false);
    }
    message.warning(`Đã từ chối yêu cầu bổ sung ${rejectOrder.code}`);
  };

  // Batch approve selected rows
  const handleBatchApprove = () => {
    if (selectedRowKeys.length === 0) return;
    selectedRowKeys.forEach((key) => {
      ownerStore.approveReplenishment(String(key), 'Duyệt hàng loạt bởi Store Owner');
    });
    setReplenishments(ownerStore.getReplenishments());
    const count = selectedRowKeys.length;
    setSelectedRowKeys([]);
    setBatchModalOpen(false);
    message.success(`Đã phê duyệt hàng loạt thành công ${count} yêu cầu bổ sung hàng!`);
  };

  // Calculate drawer total budget
  const drawerEstimatedCost = useMemo(() => {
    if (!selectedOrder) return 0;
    return selectedOrder.items.reduce((acc, item) => {
      const qty = drawerApprovedQtys[item.id] ?? item.requestedQty;
      const price = item.estUnitPrice || 200000;
      const sqm = item.sqmPerBox || 1.44;
      return acc + qty * sqm * price;
    }, 0);
  }, [selectedOrder, drawerApprovedQtys]);

  const columns: ColumnsType<ReplenishmentOrder> = [
    {
      title: 'Mã Yêu Cầu & Ưu Tiên',
      dataIndex: 'code',
      key: 'code',
      fixed: 'left',
      width: 195,
      render: (code: string, record) => {
        const isUrgent = record.priority === 'urgent' || record.items.some((i) => i.urgency === 'critical');
        const isHigh = record.priority === 'high';
        return (
          <div className="space-y-1">
            <div className="flex items-center gap-1.5">
              <span
                onClick={() => handleOpenReview(record)}
                className="font-mono font-bold text-brand hover:underline cursor-pointer text-sm"
                title="Nhấn để xem nhanh và duyệt đơn"
              >
                {code}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {isUrgent ? (
                <span className="font-bold text-[10px] px-1.5 py-0.2 rounded bg-status-error/10 text-status-error border border-status-error/30 flex items-center gap-0.5">
                  <ThunderboltOutlined className="text-[9px]" /> Cấp bách (Đứt hàng)
                </span>
              ) : isHigh ? (
                <span className="font-bold text-[10px] px-1.5 py-0.2 rounded bg-amber-50 text-amber-800 border border-amber-300">
                  Ưu tiên cao
                </span>
              ) : (
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-bg-neutral-pill text-text-secondary border border-border-divider">
                  Tiêu chuẩn
                </span>
              )}

              {record.status === 'pending' && record.daysPending > 2 && (
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-status-error text-white flex items-center gap-0.5">
                  <WarningOutlined /> Trễ 48h
                </span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      title: 'Kho & Người Đề Xuất',
      key: 'warehouse',
      width: 220,
      render: (_, r) => (
        <div className="space-y-0.5">
          <span className="font-bold text-text-main text-xs block leading-snug">{r.warehouseName}</span>
          <div className="text-[11px] text-text-muted">
            Người tạo: <span className="text-text-main font-medium">{r.createdBy}</span>
          </div>
          <div className="text-[10px] font-mono text-text-secondary flex items-center gap-1">
            <ClockCircleOutlined className="text-[9px]" /> {r.createdAt}
          </div>
        </div>
      ),
    },
    {
      title: 'Danh Mục Mặt Hàng Gạch',
      key: 'itemsSummary',
      width: 260,
      render: (_, r) => {
        const totalRequestedBoxes = r.items.reduce((acc, i) => acc + i.requestedQty, 0);
        const totalRequestedSqm = Number(
          r.items.reduce((acc, i) => acc + i.requestedQty * (i.sqmPerBox || 1.44), 0).toFixed(1),
        );
        return (
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-bold text-brand text-xs">
                {r.items.length} dòng SKU gạch
              </span>
              <span className="text-[11px] font-mono font-semibold text-text-main">
                {totalRequestedBoxes} hộp ({totalRequestedSqm} m²)
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              {r.items.slice(0, 2).map((item) => (
                <div
                  key={item.id}
                  className="text-[11px] text-text-secondary truncate flex items-center justify-between bg-bg-neutral/40 px-1.5 py-0.5 rounded border border-border-divider/60"
                  title={`${item.productName} (${item.productSku})`}
                >
                  <span className="truncate max-w-[150px] font-medium text-text-main">
                    {item.productName}
                  </span>
                  <span className="font-mono text-brand font-bold shrink-0 ml-1">
                    {item.requestedQty}h
                  </span>
                </div>
              ))}
              {r.items.length > 2 && (
                <span className="text-[10px] text-text-muted italic">
                  + {r.items.length - 2} dòng SKU khác...
                </span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      title: 'Cảnh Báo Điểm Tồn & Dự Báo',
      key: 'stockStatus',
      width: 190,
      render: (_, r) => {
        const criticalItem = r.items.find((i) => (i.daysUntilStockout || 99) <= 7);
        const minDays = Math.min(...r.items.map((i) => i.daysUntilStockout || 99));
        return (
          <div className="space-y-1">
            {minDays <= 5 ? (
              <div className="space-y-0.5">
                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-bold bg-status-error/10 text-status-error border border-status-error/30">
                  <WarningOutlined /> Cạn tồn trong {minDays} ngày
                </span>
                <span className="block text-[10px] text-text-muted truncate">
                  {criticalItem ? `SKU: ${criticalItem.productSku}` : 'Chạm đáy an toàn ROP'}
                </span>
              </div>
            ) : minDays <= 14 ? (
              <div className="space-y-0.5">
                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300">
                  <FieldTimeOutlined /> Dự kiến cạn: {minDays} ngày
                </span>
                <span className="block text-[10px] text-text-muted">Dưới mức tồn an toàn</span>
              </div>
            ) : (
              <div className="space-y-0.5">
                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-medium bg-status-success/10 text-status-success border border-status-success/30">
                  <CheckCircleOutlined /> Tồn duy trì &gt; 15 ngày
                </span>
                <span className="block text-[10px] text-text-muted">Bổ sung định kỳ tuần</span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Dự Toán Ngân Sách Mua',
      key: 'budget',
      width: 180,
      render: (_, r) => (
        <div className="space-y-0.5">
          <span className="font-mono font-bold text-brand text-xs block">
            {formatVND(r.estimatedTotalBudget || 80000000)}
          </span>
          <span className="text-[11px] text-text-muted block truncate" title={r.supplierName}>
            NCC: <strong>{r.supplierName || 'Nhà máy Prime'}</strong>
          </span>
          {r.expectedDeliveryDate && (
            <span className="text-[10px] text-text-secondary block font-mono">
              Dự kiến về: {r.expectedDeliveryDate}
            </span>
          )}
        </div>
      ),
    },
    {
      title: 'Trạng Thái & Tiến Độ',
      dataIndex: 'status',
      key: 'status',
      width: 160,
      render: (st: string, r) => {
        if (st === 'pending') {
          return (
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold bg-brand-light text-brand border border-border-brand">
                Chờ duyệt
              </span>
              <span className="block text-[10px] text-text-muted font-mono">
                Đã chờ: {r.daysPending} ngày
              </span>
            </div>
          );
        }
        if (st === 'approved') {
          return (
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold bg-status-success/10 text-status-success border border-status-success/30">
                <CheckCircleOutlined /> Đã duyệt
              </span>
              {r.accountingPOCode ? (
                <span className="block text-[10px] font-mono text-brand font-semibold truncate" title={r.accountingPOCode}>
                  PO: {r.accountingPOCode}
                </span>
              ) : (
                <span className="block text-[10px] text-text-muted">Chuyển Kế toán lập PO</span>
              )}
            </div>
          );
        }
        return (
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold bg-status-error/10 text-status-error border border-status-error/30">
              <CloseCircleOutlined /> Đã từ chối
            </span>
            <span className="block text-[10px] text-status-error line-clamp-1" title={r.rejectionReason}>
              {r.rejectionReason || 'Không chấp thuận'}
            </span>
          </div>
        );
      },
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      width: 220,
      fixed: 'right',
      render: (_, record) => (
        <div className="flex items-center gap-1 flex-wrap">
          {record.status === 'pending' ? (
            <>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<CheckCircleOutlined />}
                onClick={() => handleOpenReview(record)}
                className="!px-2 text-xs"
              >
                Duyệt
              </Button>
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<CloseCircleOutlined />}
                onClick={() => handleOpenReject(record)}
                className="!px-2 text-status-error hover:!text-status-error hover:bg-status-error/5 text-xs"
              >
                Từ chối
              </Button>
            </>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={<EyeOutlined />}
              onClick={() => handleOpenReview(record)}
              className="!px-2 text-brand hover:bg-brand-light text-xs"
            >
              Xem xét
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(`/replenishments/${record.id}`)}
            className="!px-1.5 text-text-muted hover:text-text-main text-xs"
            title="Mở toàn màn hình chi tiết"
          >
            <RightOutlined className="text-[10px]" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="w-full max-w-full space-y-5 px-4 sm:px-6 py-4">
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light px-3 py-1 text-xs font-semibold text-brand">
              <SafetyCertificateOutlined /> Quản Lý Mua Hàng &amp; Phân Bổ Tồn Kho
            </span>
            <span className="text-xs text-text-muted">Phê duyệt độc quyền của Store Owner &bull; SLA phản hồi: 48h</span>
          </div>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-text-main">
            Yêu Cầu Bổ Sung Hàng Tồn Kho (Replenishment Approval)
          </h1>
          <p className="text-xs text-text-secondary">
            Cân đối hạn mức ngân sách mua hàng, kiểm soát điểm đặt hàng lại (ROP), cảnh báo nguy cơ đứt hàng dự án và phê duyệt chuyển tiếp Kế toán lập PO nhà máy.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            leftIcon={<DownloadOutlined />}
            onClick={() => message.success('Đã xuất báo cáo danh sách yêu cầu bổ sung ra Excel!')}
          >
            Xuất Excel
          </Button>
          {activeTab === 'pending' && selectedRowKeys.length > 0 && (
            <Button
              variant="primary"
              leftIcon={<CheckCircleOutlined />}
              onClick={() => setBatchModalOpen(true)}
            >
              Duyệt hàng loạt ({selectedRowKeys.length} phiếu)
            </Button>
          )}
        </div>
      </div>

      {/* KPI METRIC STRIP (5 Interactive Cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* Card 1: Chờ duyệt */}
        <div
          onClick={() => setActiveTab('pending')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            activeTab === 'pending'
              ? 'border-brand bg-white ring-2 ring-brand/20'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-text-muted uppercase">Yêu cầu chờ duyệt</span>
            <ShopOutlined className="text-brand text-sm" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.pendingCount}</span>
            <span className="text-xs text-text-muted">phiếu ({stats.pendingItemsCount} SKU)</span>
          </div>
          <div className="mt-1 text-[11px] text-text-secondary truncate">
            Dự toán: <strong className="text-brand font-mono">{formatVND(stats.pendingBudget)}</strong>
          </div>
        </div>

        {/* Card 2: Nguy cơ đứt hàng */}
        <div
          onClick={() => setActiveTab('urgent')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            activeTab === 'urgent'
              ? 'border-status-error bg-status-error/5 ring-2 ring-status-error/20'
              : 'border-border-divider bg-white hover:border-status-error/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-status-error uppercase flex items-center gap-1">
              <ThunderboltOutlined /> Cấp bách / Đứt hàng
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-status-error">{stats.urgentCount}</span>
            <span className="text-xs text-text-muted">phiếu ({stats.urgentItemsCount} SKU)</span>
          </div>
          <div className="mt-1 text-[11px] text-status-error font-medium truncate">
            Cạn tồn trong 4 - 7 ngày tới
          </div>
        </div>

        {/* Card 3: Cảnh báo quá hạn 48h */}
        <div
          onClick={() => setActiveTab('overdue')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            activeTab === 'overdue'
              ? 'border-amber-600 bg-amber-50/50 ring-2 ring-amber-600/20'
              : 'border-border-divider bg-white hover:border-amber-500/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-amber-800 uppercase flex items-center gap-1">
              <WarningOutlined /> Quá hạn SLA 48h
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-amber-800">{stats.overdueCount}</span>
            <span className="text-xs text-text-muted">phiếu tồn đọng</span>
          </div>
          <div className="mt-1 text-[11px] text-amber-700 font-medium">
            Cần phản hồi khẩn cấp
          </div>
        </div>

        {/* Card 4: Đã duyệt */}
        <div
          onClick={() => setActiveTab('approved')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            activeTab === 'approved'
              ? 'border-status-success bg-status-success/5 ring-2 ring-status-success/20'
              : 'border-border-divider bg-white hover:border-status-success/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-status-success uppercase flex items-center gap-1">
              <CheckCircleOutlined /> Đã phê duyệt
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-status-success">{stats.approvedCount}</span>
            <span className="text-xs text-text-muted">phiếu PO</span>
          </div>
          <div className="mt-1 text-[11px] text-text-secondary">
            Đã chuyển sang Kế toán
          </div>
        </div>

        {/* Card 5: Tổng ngân sách mua */}
        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-text-muted uppercase">Tổng ngân sách tháng</span>
            <DollarOutlined className="text-brand text-sm" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-black text-brand truncate">{formatVND(stats.totalBudget)}</span>
          </div>
          <div className="mt-1 text-[11px] text-text-muted">
            Tổng {stats.totalCount} yêu cầu phát sinh
          </div>
        </div>
      </div>

      {/* Quick Segment Filter Tabs */}
      <div className="flex items-center gap-1 p-1 bg-bg-neutral-pill rounded-xl border border-border-divider w-full sm:w-max overflow-x-auto">
        <Button
          variant={activeTab === 'pending' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('pending')}
          className="rounded-lg !text-xs !py-1 whitespace-nowrap"
        >
          Chờ duyệt ({stats.pendingCount})
        </Button>
        <Button
          variant={activeTab === 'urgent' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('urgent')}
          className="rounded-lg !text-xs !py-1 whitespace-nowrap text-status-error hover:!text-status-error"
        >
          Cấp bách / Đứt hàng ({stats.urgentCount})
        </Button>
        <Button
          variant={activeTab === 'overdue' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('overdue')}
          className="rounded-lg !text-xs !py-1 whitespace-nowrap text-amber-800 hover:!text-amber-800"
        >
          Quá hạn 48h ({stats.overdueCount})
        </Button>
        <Button
          variant={activeTab === 'approved' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('approved')}
          className="rounded-lg !text-xs !py-1 whitespace-nowrap text-status-success hover:!text-status-success"
        >
          Đã phê duyệt ({stats.approvedCount})
        </Button>
        <Button
          variant={activeTab === 'rejected' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('rejected')}
          className="rounded-lg !text-xs !py-1 whitespace-nowrap"
        >
          Đã từ chối ({stats.rejectedCount})
        </Button>
        <Button
          variant={activeTab === 'all' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('all')}
          className="rounded-lg !text-xs !py-1 whitespace-nowrap"
        >
          Tất cả ({stats.totalCount})
        </Button>
      </div>

      {/* Filter Card & Standard Search Input */}
      <Card className="border-border-divider">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-xs text-text-muted whitespace-nowrap">
                Hiển thị <strong className="text-brand font-bold">{filtered.length}</strong> / {replenishments.length} phiếu bổ sung
              </span>
              {hasActiveFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearAllFilters}
                  className="text-text-muted hover:text-status-danger text-xs font-medium !px-2"
                >
                  Xoá tất cả bộ lọc
                </Button>
              )}
            </div>

            <div className="flex items-center justify-end">
              <div className="w-full sm:w-[420px]">
                <SearchFilterInput
                  placeholder="Mã phiếu, kho, mã SKU, tên gạch, NCC..."
                  value={searchQuery}
                  onChange={setSearchQuery}
                  onOpenFilter={handleOpenAdvancedSearch}
                  hasActiveFilter={activeAdvancedCount > 0}
                  width="100%"
                />
              </div>
            </div>
          </div>

          {/* Active Filter Chips / Tags */}
          {(activeAdvancedCount > 0 || activeTab !== 'pending') && (
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border-divider/50">
              <span className="text-[11px] font-semibold text-text-muted mr-1">Đang lọc theo:</span>

              {activeTab !== 'pending' && (
                <Tag
                  closable
                  onClose={() => setActiveTab('pending')}
                  className="rounded-full bg-brand-light border-border-brand text-brand text-[11px] px-2.5 py-0.5 font-semibold"
                >
                  Trạng thái: {
                    activeTab === 'urgent'
                      ? 'Cấp bách (Đứt hàng)'
                      : activeTab === 'overdue'
                        ? 'Quá hạn 48h'
                        : activeTab === 'approved'
                          ? 'Đã duyệt'
                          : activeTab === 'rejected'
                            ? 'Đã từ chối'
                            : 'Tất cả'
                  }
                </Tag>
              )}

              {warehouseFilter !== 'all' && (
                <Tag
                  closable
                  onClose={() => setWarehouseFilter('all')}
                  className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                >
                  Kho: {warehouseFilter}
                </Tag>
              )}

              {priorityFilter !== 'all' && (
                <Tag
                  closable
                  onClose={() => setPriorityFilter('all')}
                  className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                >
                  Ưu tiên: {priorityFilter === 'urgent' ? 'Cấp bách' : priorityFilter === 'high' ? 'Cao' : 'Tiêu chuẩn'}
                </Tag>
              )}

              {supplierFilter !== 'all' && (
                <Tag
                  closable
                  onClose={() => setSupplierFilter('all')}
                  className="rounded-full bg-bg-brand-soft border-border-brand text-brand text-[11px] px-2.5 py-0.5"
                >
                  Nhà cung cấp: {supplierFilter}
                </Tag>
              )}

              {overdueOnly && (
                <Tag
                  closable
                  onClose={() => setOverdueOnly(false)}
                  className="rounded-full bg-amber-50 border-amber-300 text-amber-800 text-[11px] px-2.5 py-0.5 font-semibold"
                >
                  Quá hạn 48h
                </Tag>
              )}

              {urgentOnly && (
                <Tag
                  closable
                  onClose={() => setUrgentOnly(false)}
                  className="rounded-full bg-status-error/10 border-status-error/30 text-status-error text-[11px] px-2.5 py-0.5 font-semibold"
                >
                  Nguy cơ đứt hàng
                </Tag>
              )}

              {highValueOnly && (
                <Tag
                  closable
                  onClose={() => setHighValueOnly(false)}
                  className="rounded-full bg-blue-50 border-blue-300 text-blue-800 text-[11px] px-2.5 py-0.5 font-semibold"
                >
                  Giá trị lớn (&gt;100 triệu)
                </Tag>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* Advanced Search Drawer */}
      <AdvancedSearchDrawer
        open={advancedSearchOpen}
        onClose={() => setAdvancedSearchOpen(false)}
        onApply={handleApplyAdvancedSearch}
        onReset={clearAdvancedFilters}
        title="Tìm kiếm nâng cao Yêu cầu bổ sung"
        width={420}
      >
        <div className="flex flex-col gap-4">
          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Kho yêu cầu bổ sung
            </label>
            <Select
              value={draftWarehouse}
              onChange={(v) => setDraftWarehouse(v as string)}
              options={[
                { value: 'all', label: 'Tất cả các kho hàng' },
                { value: 'Hà Nội', label: 'Kho Hà Nội (Kho Tổng)' },
                { value: 'Đông Anh', label: 'Kho Đông Anh' },
                { value: 'Cầu Giấy', label: 'Kho Phân Phối Cầu Giấy' },
                { value: 'Miền Nam', label: 'Kho Miền Nam (Bình Dương)' },
              ]}
              className="w-full !h-10"
            />
          </div>

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Mức độ ưu tiên
            </label>
            <Select
              value={draftPriority}
              onChange={(v) => setDraftPriority(v as string)}
              options={[
                { value: 'all', label: 'Tất cả mức độ' },
                { value: 'urgent', label: 'Cấp bách (Nguy cơ đứt hàng)' },
                { value: 'high', label: 'Ưu tiên cao' },
                { value: 'normal', label: 'Tiêu chuẩn (Định kỳ)' },
              ]}
              className="w-full"
            />
          </div>

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Nhà máy cung ứng mục tiêu
            </label>
            <Select
              value={draftSupplier}
              onChange={(v) => setDraftSupplier(v as string)}
              options={[
                { value: 'all', label: 'Tất cả nhà máy' },
                { value: 'Prime', label: 'Tập đoàn Prime Group' },
                { value: 'Taicera', label: 'Gạch Taicera' },
                { value: 'Viglacera', label: 'Tổng công ty Viglacera' },
                { value: 'Đồng Tâm', label: 'Gạch Đồng Tâm' },
                { value: 'Catalan', label: 'Catalan Ceramics' },
              ]}
              className="w-full"
            />
          </div>

          <div className="pt-2 border-t border-border-divider">
            <label className="block mb-2 text-xs font-semibold text-text-muted">
              Tiêu chí lọc khẩn cấp &amp; Ngân sách
            </label>
            <div className="space-y-2.5 rounded-lg border border-border-divider bg-bg-neutral/40 p-3">
              <div>
                <Checkbox
                  checked={draftUrgentOnly}
                  onChange={(e) => setDraftUrgentOnly(e.target.checked)}
                >
                  <span className="text-xs font-semibold text-status-error flex items-center gap-1.5">
                    <ThunderboltOutlined /> Chỉ hiện yêu cầu cấp bách (cạn tồn &lt; 7 ngày)
                  </span>
                </Checkbox>
              </div>

              <div>
                <Checkbox
                  checked={draftOverdueOnly}
                  onChange={(e) => setDraftOverdueOnly(e.target.checked)}
                >
                  <span className="text-xs font-semibold text-amber-800 flex items-center gap-1.5">
                    <WarningOutlined /> Quá hạn cảnh báo 48h ({stats.overdueCount} phiếu)
                  </span>
                </Checkbox>
              </div>

              <div>
                <Checkbox
                  checked={draftHighValueOnly}
                  onChange={(e) => setDraftHighValueOnly(e.target.checked)}
                >
                  <span className="text-xs font-medium text-text-main">
                    Dự toán ngân sách lớn (&gt; 100 triệu VNĐ)
                  </span>
                </Checkbox>
              </div>
            </div>
          </div>
        </div>
      </AdvancedSearchDrawer>

      {/* Main Table Card */}
      <Card className="border-border-divider p-0 overflow-hidden">
        <Table<ReplenishmentOrder>
          columns={columns}
          dataSource={filtered}
          rowKey="id"
          rowSelection={
            activeTab === 'pending'
              ? {
                  selectedRowKeys,
                  onChange: (keys) => setSelectedRowKeys(keys),
                }
              : undefined
          }
          pagination={{
            pageSize: 10,
            showTotal: (t) => `Tổng cộng ${t} phiếu bổ sung`,
          }}
          scroll={{ x: 1380 }}
        />
      </Card>

      {/* REPLENISHMENT QUICK REVIEW & APPROVAL DRAWER (640px) */}
      <Drawer
        open={reviewDrawerOpen}
        onClose={() => setReviewDrawerOpen(false)}
        width={660}
        title={
          selectedOrder ? (
            <div className="flex items-center justify-between gap-3 w-full pr-6">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-base font-black text-brand">
                    {selectedOrder.code}
                  </span>
                  {selectedOrder.priority === 'urgent' ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-status-error/10 text-status-error border border-status-error/30">
                      Cấp bách (Đứt hàng)
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-light text-brand">
                      {selectedOrder.priority === 'high' ? 'Ưu tiên cao' : 'Tiêu chuẩn'}
                    </span>
                  )}
                </div>
                <div className="text-xs font-semibold text-text-muted">
                  {selectedOrder.warehouseName} &bull; Tạo bởi: {selectedOrder.createdBy} ({selectedOrder.createdAt})
                </div>
              </div>
            </div>
          ) : (
            'Chi tiết yêu cầu bổ sung'
          )
        }
        footer={
          selectedOrder && (
            <div className="flex items-center justify-between gap-2">
              <div>
                {selectedOrder.status === 'pending' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    leftIcon={<ThunderboltOutlined />}
                    onClick={handleFillAllSuggested}
                    className="text-xs text-brand hover:bg-brand-light"
                  >
                    Áp dụng đề xuất
                  </Button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {selectedOrder.status === 'pending' ? (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenReject(selectedOrder)}
                      className="text-status-error hover:!text-status-error border-status-error/40 text-xs"
                    >
                      Từ chối
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<CheckCircleOutlined />}
                      onClick={handleConfirmApproveFromDrawer}
                      className="text-xs"
                    >
                      Duyệt &amp; Chuyển PO ({formatVND(drawerEstimatedCost)})
                    </Button>
                  </>
                ) : (
                  <Button variant="outline" size="sm" onClick={() => setReviewDrawerOpen(false)}>
                    Đóng
                  </Button>
                )}
              </div>
            </div>
          )
        }
      >
        {selectedOrder && (
          <div className="space-y-4 text-xs">
            {/* Top Alert */}
            {selectedOrder.status === 'pending' && selectedOrder.daysPending > 2 && (
              <Alert
                type="warning"
                showIcon
                message={`Yêu cầu đã chờ phê duyệt ${selectedOrder.daysPending} ngày (Quá hạn SLA 48h)`}
                description="Kho hàng đang có nguy cơ cạn kiệt lượng gạch khả dụng. Đề nghị Store Owner phê duyệt sớm để kịp tiến độ đặt nhà máy."
              />
            )}

            {selectedOrder.status === 'approved' && (
              <Alert
                type="success"
                showIcon
                message="Yêu cầu bổ sung ĐÃ ĐƯỢC PHÊ DUYỆT"
                description={
                  <div>
                    <p className="mt-0.5">
                      Mã PO kế toán: <strong>{selectedOrder.accountingPOCode || 'PO-2026-CHỜ-LẬP'}</strong>
                    </p>
                    {selectedOrder.approvalNotes && (
                      <p className="mt-0.5 text-text-secondary">
                        Ý kiến chỉ đạo: {selectedOrder.approvalNotes}
                      </p>
                    )}
                  </div>
                }
              />
            )}

            {selectedOrder.status === 'rejected' && (
              <Alert
                type="error"
                showIcon
                message="Yêu cầu bổ sung ĐÃ BỊ TỪ CHỐI"
                description={`Lý do: ${selectedOrder.rejectionReason || 'Không chấp thuận'}`}
              />
            )}

            {/* Warehouse & Order Overview Strip */}
            <div className="rounded-xl border border-border-divider p-3.5 bg-bg-neutral/40 grid grid-cols-3 gap-3">
              <div>
                <span className="text-[10px] uppercase font-semibold text-text-muted block">Nhà máy cung ứng:</span>
                <span className="font-bold text-brand text-xs block mt-0.5">
                  {selectedOrder.supplierName || 'Prime Group'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-semibold text-text-muted block">Dự kiến giao hàng:</span>
                <span className="font-bold text-text-main text-xs block mt-0.5">
                  {selectedOrder.expectedDeliveryDate || 'Sau 5-7 ngày'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-semibold text-text-muted block">Dự toán kinh phí:</span>
                <span className="font-bold text-status-success text-xs font-mono block mt-0.5">
                  {formatVND(drawerEstimatedCost)}
                </span>
              </div>
            </div>

            {/* Note from Warehouse */}
            {selectedOrder.notes && (
              <div className="bg-amber-50/60 p-3 rounded-lg border border-amber-200 text-amber-900 text-xs">
                <strong>Ghi chú từ kho:</strong> {selectedOrder.notes}
              </div>
            )}

            {/* Items Breakdown Table */}
            <div className="space-y-2">
              <span className="font-bold text-text-main text-sm block">
                Danh Sách Mặt Hàng Gạch Đề Xuất Bổ Sung ({selectedOrder.items.length} SKU)
              </span>

              <div className="space-y-3">
                {selectedOrder.items.map((item, idx) => {
                  const approvedQty = drawerApprovedQtys[item.id] ?? item.requestedQty;
                  const itemCost = approvedQty * (item.sqmPerBox || 1.44) * (item.estUnitPrice || 200000);
                  const isCritical = (item.daysUntilStockout || 99) <= 7;

                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2 border-b border-border-divider/60 pb-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-text-main text-xs">
                              {idx + 1}. {item.productName}
                            </span>
                            {isCritical && (
                              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-status-error text-white">
                                Cạn tồn trong {item.daysUntilStockout} ngày
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-[11px] text-text-muted font-mono">
                            <span>SKU: {item.productSku}</span>
                            <span>&bull;</span>
                            <span>Quy cách: {item.unit}</span>
                            {item.colorTone && (
                              <>
                                <span>&bull;</span>
                                <span className="text-brand font-sans">{item.colorTone}</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="text-[11px] text-text-muted block">Đơn giá dự kiến:</span>
                          <span className="font-mono font-bold text-text-main text-xs">
                            {formatVND(item.estUnitPrice || 200000)}/m²
                          </span>
                        </div>
                      </div>

                      {/* Stats Strip for this SKU */}
                      <div className="grid grid-cols-4 gap-2 text-center bg-bg-neutral/30 p-2 rounded-lg border border-border-divider/50 text-[11px]">
                        <div>
                          <span className="text-text-muted block text-[10px]">Tồn hiện tại:</span>
                          <strong className="text-text-main font-mono">{item.currentStockSqm} m²</strong>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[10px]">Tồn an toàn (ROP):</span>
                          <strong className="text-brand font-mono">{item.minStockSqm} m²</strong>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[10px]">Đang về (PO):</span>
                          <strong className="text-text-secondary font-mono">{item.incomingPOQty} m²</strong>
                        </div>
                        <div>
                          <span className="text-text-muted block text-[10px]">Bán 30 ngày:</span>
                          <strong className="text-text-main font-mono">{item.avgSale30Days} m²</strong>
                        </div>
                      </div>

                      {/* Approval input controls */}
                      <div className="flex items-center justify-between pt-1">
                        <div className="text-xs">
                          <span className="text-text-muted">Kho đề xuất: </span>
                          <strong className="text-text-main font-mono">{item.requestedQty} hộp</strong>{' '}
                          <span className="text-text-muted font-mono">
                            ({Number((item.requestedQty * (item.sqmPerBox || 1.44)).toFixed(1))} m²)
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-brand">SL Store Owner duyệt:</span>
                          {selectedOrder.status === 'pending' ? (
                            <div className="w-24">
                              <Input
                                type="number"
                                min={0}
                                max={item.requestedQty * 2}
                                value={approvedQty}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value, 10) || 0;
                                  setDrawerApprovedQtys((prev) => ({ ...prev, [item.id]: val }));
                                }}
                                className="!text-right !font-mono !font-bold"
                              />
                            </div>
                          ) : (
                            <span className="font-mono font-bold text-status-success text-sm">
                              {approvedQty} hộp
                            </span>
                          )}
                          <span className="text-xs text-text-muted">hộp</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] pt-1 border-t border-border-divider/50 text-text-secondary">
                        <span>
                          Quy đổi diện tích:{' '}
                          <strong className="text-text-main font-mono">
                            {Number((approvedQty * (item.sqmPerBox || 1.44)).toFixed(1))} m²
                          </strong>
                        </span>
                        <span>
                          Thành tiền dự kiến:{' '}
                          <strong className="text-brand font-mono font-bold">
                            {formatVND(itemCost)}
                          </strong>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Store Owner Direction / Notes */}
            {selectedOrder.status === 'pending' && (
              <div className="space-y-1.5 pt-2">
                <label className="block text-xs font-bold text-text-main">
                  Ý kiến chỉ đạo / Ghi chú cho Kế toán lập PO &amp; Thủ kho:
                </label>
                <Input.TextArea
                  value={drawerNotes}
                  onChange={(e) => setDrawerNotes(e.target.value)}
                  placeholder="VD: Duyệt đúng số lượng để gom đủ tải xe; Lưu ý yêu cầu nhà máy giao trước ngày 12/10..."
                  rows={3}
                />
              </div>
            )}
          </div>
        )}
      </Drawer>

      {/* REJECT MODAL */}
      <Dialog
        open={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title="Từ Chối Yêu Cầu Bổ Sung Hàng"
        width={480}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setRejectModalOpen(false)}>
              Huỷ
            </Button>
            <Button
              variant="primary"
              onClick={handleConfirmReject}
              className="!bg-status-error hover:!bg-status-error/90 !border-status-error text-white"
            >
              Xác Nhận Từ Chối
            </Button>
          </div>
        }
      >
        {rejectOrder && (
          <div className="space-y-3 py-2 text-xs">
            <p className="text-text-secondary">
              Bạn đang từ chối yêu cầu bổ sung{' '}
              <strong className="text-brand font-mono">{rejectOrder.code}</strong> từ kho{' '}
              <strong>{rejectOrder.warehouseName}</strong>.
            </p>
            <div>
              <label className="block font-semibold text-text-main mb-1">
                Lý do từ chối <span className="text-status-error">*</span>:
              </label>
              <Input.TextArea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="VD: Tồn kho dự án sắp hoàn trả 150 hộp; Ưu tiên cân đối dòng tiền sang tuần sau; Tốc độ bán thực tế đang chững..."
                rows={4}
              />
            </div>
          </div>
        )}
      </Dialog>

      {/* BATCH APPROVAL CONFIRMATION MODAL */}
      <Dialog
        open={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        title="Xác Nhận Phê Duyệt Hàng Loạt"
        width={460}
        footer={
          <div className="flex justify-end gap-2 pt-2 border-t border-border-divider">
            <Button variant="outline" onClick={() => setBatchModalOpen(false)}>
              Huỷ
            </Button>
            <Button variant="primary" onClick={handleBatchApprove}>
              Xác Nhận Duyệt ({selectedRowKeys.length} phiếu)
            </Button>
          </div>
        }
      >
        <div className="space-y-3 py-2 text-xs">
          <p className="text-text-main">
            Bạn đã chọn <strong className="text-brand">{selectedRowKeys.length}</strong> yêu cầu bổ sung hàng tồn kho.
          </p>
          <p className="text-text-secondary">
            Hệ thống sẽ tự động duyệt toàn bộ số lượng đề xuất ban đầu và chuyển lệnh cho bộ phận Kế toán để liên hệ nhà cung cấp lập PO đặt hàng.
          </p>
        </div>
      </Dialog>
    </div>
  );
};
