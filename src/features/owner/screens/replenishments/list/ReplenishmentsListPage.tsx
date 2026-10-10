import React, { useState, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  DownloadOutlined,
  EyeOutlined,
  FieldTimeOutlined,
  RightOutlined,
  SafetyCertificateOutlined,
  ThunderboltOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  SearchFilterInput,
  Table,
  Tabs,
  Tag,
  message,
} from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { ownerStore } from '@features/owner/ownerStore';
import type { ReplenishmentOrder } from '@features/owner/ownerTypes';
import { ReplenishmentMetricCards } from './components/ReplenishmentMetricCards';
import { ReplenishmentSearchDrawer } from './components/ReplenishmentSearchDrawer';
import { ReplenishmentReviewDrawer } from './components/ReplenishmentReviewDrawer';
import { ReplenishmentRejectModal } from './components/ReplenishmentRejectModal';
import { ReplenishmentBatchModal } from './components/ReplenishmentBatchModal';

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
  const formatVND = useCallback((num: number) => {
    return new Intl.NumberFormat('vi-VN').format(Math.round(num)) + ' đ';
  }, []);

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

  const handleOpenAdvancedSearch = useCallback(() => {
    setDraftWarehouse(warehouseFilter);
    setDraftPriority(priorityFilter);
    setDraftSupplier(supplierFilter);
    setDraftOverdueOnly(overdueOnly);
    setDraftUrgentOnly(urgentOnly);
    setDraftHighValueOnly(highValueOnly);
    setAdvancedSearchOpen(true);
  }, [warehouseFilter, priorityFilter, supplierFilter, overdueOnly, urgentOnly, highValueOnly]);

  const handleApplyAdvancedSearch = useCallback(() => {
    setWarehouseFilter(draftWarehouse);
    setPriorityFilter(draftPriority);
    setSupplierFilter(draftSupplier);
    setOverdueOnly(draftOverdueOnly);
    setUrgentOnly(draftUrgentOnly);
    setHighValueOnly(draftHighValueOnly);
    setAdvancedSearchOpen(false);
  }, [draftWarehouse, draftPriority, draftSupplier, draftOverdueOnly, draftUrgentOnly, draftHighValueOnly]);

  const clearAllFilters = useCallback(() => {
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
  }, []);

  const clearAdvancedFilters = useCallback(() => {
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
  }, []);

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
  const handleOpenReview = useCallback((order: ReplenishmentOrder) => {
    setSelectedOrder(order);
    const initialQtys: Record<string, number> = {};
    order.items.forEach((item) => {
      initialQtys[item.id] = item.approvedQty ?? item.requestedQty;
    });
    setDrawerApprovedQtys(initialQtys);
    setDrawerNotes(order.approvalNotes || order.notes || '');
    setReviewDrawerOpen(true);
  }, []);

  const handleQtyChange = useCallback((itemId: string, qty: number) => {
    setDrawerApprovedQtys((prev) => ({ ...prev, [itemId]: qty }));
  }, []);

  // Auto-fill suggested quantities in drawer
  const handleFillAllSuggested = useCallback(() => {
    if (!selectedOrder) return;
    const filled: Record<string, number> = {};
    selectedOrder.items.forEach((item) => {
      filled[item.id] = item.requestedQty;
    });
    setDrawerApprovedQtys(filled);
    message.success('Đã áp dụng số lượng đề xuất ban đầu cho toàn bộ mặt hàng!');
  }, [selectedOrder]);

  // Confirm approve from drawer
  const handleConfirmApproveFromDrawer = useCallback(() => {
    if (!selectedOrder) return;
    ownerStore.approveReplenishment(selectedOrder.id, drawerNotes.trim(), drawerApprovedQtys);
    setReplenishments(ownerStore.getReplenishments());
    setReviewDrawerOpen(false);
    message.success(
      `Đã phê duyệt thành công yêu cầu ${selectedOrder.code}! Đã chuyển lệnh sang Kế toán lập PO nhà máy.`,
    );
  }, [selectedOrder, drawerNotes, drawerApprovedQtys]);

  // Open reject modal
  const handleOpenReject = useCallback((order: ReplenishmentOrder) => {
    setRejectOrder(order);
    setRejectionReason('');
    setRejectModalOpen(true);
  }, []);

  // Confirm reject
  const handleConfirmReject = useCallback(() => {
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
  }, [rejectOrder, rejectionReason, reviewDrawerOpen, selectedOrder]);

  // Batch approve selected rows
  const handleBatchApprove = useCallback(() => {
    if (selectedRowKeys.length === 0) return;
    selectedRowKeys.forEach((key) => {
      ownerStore.approveReplenishment(String(key), 'Duyệt hàng loạt bởi Store Owner');
    });
    setReplenishments(ownerStore.getReplenishments());
    const count = selectedRowKeys.length;
    setSelectedRowKeys([]);
    setBatchModalOpen(false);
    message.success(`Đã phê duyệt hàng loạt thành công ${count} yêu cầu bổ sung hàng!`);
  }, [selectedRowKeys]);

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

  const columns: ColumnsType<ReplenishmentOrder> = useMemo(() => [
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
                <span className="font-semibold text-[10px] px-1.5 py-0.2 rounded bg-brand-light text-brand border border-border-brand/30">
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
                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-semibold bg-brand-light text-brand border border-border-brand/30">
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
  ], [formatVND, handleOpenReview, handleOpenReject, navigate]);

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
      <ReplenishmentMetricCards
        stats={stats}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        formatVND={formatVND}
      />

      {/* Main Table Card */}
      <Card className="border-border-divider p-0 overflow-hidden shadow-xs">
        {/* Search & Filter Header */}
        <div className="p-3 border-b border-border-divider flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white">
          <div className="flex items-center gap-3">
            <span className="text-xs text-text-muted whitespace-nowrap">
              Tìm thấy <strong className="text-brand font-bold">{filtered.length}</strong> / {replenishments.length} phiếu bổ sung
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
            <div className="w-full sm:w-[400px]">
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
        {(activeAdvancedCount > 0 || (activeTab !== 'pending' && activeTab !== 'all')) && (
          <div className="flex flex-wrap items-center gap-1.5 px-4 py-2 border-b border-border-divider/50 bg-bg-neutral/20">
            <span className="text-[11px] font-semibold text-text-muted mr-1">Đang lọc theo:</span>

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
                className="rounded-full bg-status-error/10 border-status-error/30 text-status-error text-[11px] px-2.5 py-0.5 font-semibold"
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
                className="rounded-full bg-brand-light border-border-brand/30 text-brand text-[11px] px-2.5 py-0.5 font-semibold"
              >
                Giá trị lớn (&gt;100 triệu)
              </Tag>
            )}
          </div>
        )}

        {/* Standard Segment Tabs */}
        <div className="px-4 pt-2 border-b border-border-divider bg-bg-neutral/10">
          <Tabs
            activeKey={activeTab}
            onChange={(k) => setActiveTab(k)}
            items={[
              { key: 'pending', label: `Chờ duyệt (${stats.pendingCount})` },
              { key: 'urgent', label: `Cấp bách / Đứt hàng (${stats.urgentCount})` },
              { key: 'overdue', label: `Quá hạn 48h (${stats.overdueCount})` },
              { key: 'approved', label: `Đã phê duyệt (${stats.approvedCount})` },
              { key: 'rejected', label: `Đã từ chối (${stats.rejectedCount})` },
              { key: 'all', label: `Tất cả (${stats.totalCount})` },
            ]}
          />
        </div>

        {/* Main Table */}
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

      {/* Advanced Search Drawer */}
      <ReplenishmentSearchDrawer
        open={advancedSearchOpen}
        onClose={() => setAdvancedSearchOpen(false)}
        onApply={handleApplyAdvancedSearch}
        onReset={clearAdvancedFilters}
        draftWarehouse={draftWarehouse}
        setDraftWarehouse={setDraftWarehouse}
        draftPriority={draftPriority}
        setDraftPriority={setDraftPriority}
        draftSupplier={draftSupplier}
        setDraftSupplier={setDraftSupplier}
        draftUrgentOnly={draftUrgentOnly}
        setDraftUrgentOnly={setDraftUrgentOnly}
        draftOverdueOnly={draftOverdueOnly}
        setDraftOverdueOnly={setDraftOverdueOnly}
        draftHighValueOnly={draftHighValueOnly}
        setDraftHighValueOnly={setDraftHighValueOnly}
        overdueCount={stats.overdueCount}
      />

      {/* REPLENISHMENT QUICK REVIEW & APPROVAL DRAWER (660px) */}
      <ReplenishmentReviewDrawer
        open={reviewDrawerOpen}
        onClose={() => setReviewDrawerOpen(false)}
        selectedOrder={selectedOrder}
        drawerApprovedQtys={drawerApprovedQtys}
        onQtyChange={handleQtyChange}
        drawerNotes={drawerNotes}
        onNotesChange={setDrawerNotes}
        drawerEstimatedCost={drawerEstimatedCost}
        onFillAllSuggested={handleFillAllSuggested}
        onOpenReject={handleOpenReject}
        onConfirmApprove={handleConfirmApproveFromDrawer}
        formatVND={formatVND}
      />

      {/* REJECT MODAL */}
      <ReplenishmentRejectModal
        open={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        order={rejectOrder}
        rejectionReason={rejectionReason}
        onReasonChange={setRejectionReason}
        onConfirm={handleConfirmReject}
      />

      {/* BATCH APPROVAL CONFIRMATION MODAL */}
      <ReplenishmentBatchModal
        open={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        selectedCount={selectedRowKeys.length}
        onConfirm={handleBatchApprove}
      />
    </div>
  );
};

