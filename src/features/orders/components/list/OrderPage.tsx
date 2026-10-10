import React, { useMemo, useState } from 'react';
import {
  AppstoreOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  DollarOutlined,
  PlusOutlined,
  ReloadOutlined,
  TruckOutlined,
} from '@ant-design/icons';
import {
  AdvancedSearchDrawer,
  Button,
  Card,
  Input,
  PageHeader,
  SearchFilterInput,
  Select,
  Tag,
  message,
} from '@shared/ui';
import { useDebounce } from '@shared/hooks';
import { formatCurrency } from '@shared/lib';
import {
  useCreateOrderMutation,
  useGetOrdersQuery,
  useUpdateOrderStatusMutation,
} from '@features/orders/api/ordersApi';
import type { Order, OrderStatus } from '@features/orders/types';
import { OrderTable } from './OrderTable';
import { OrderDetail } from '../detail/OrderDetail';
import { CreateOrderModal } from '../step/CreateOrderModal';
import { DEFAULT_PAGE_SIZE } from '@features/orders/constants';

export const OrderPage: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const debouncedSearch = useDebounce(searchTerm, 300);

  // Query orders
  const { data, isLoading, isFetching, refetch } = useGetOrdersQuery({
    search: debouncedSearch || undefined,
    status: statusFilter === 'all' ? undefined : statusFilter,
    page: currentPage,
    pageSize: DEFAULT_PAGE_SIZE,
  });

  const [updateStatus] = useUpdateOrderStatusMutation();
  const [createOrderMutation, { isLoading: isCreating }] = useCreateOrderMutation();

  const handleStatusChange = async (id: string, nextStatus: OrderStatus) => {
    try {
      setUpdatingId(id);
      await updateStatus({ id, status: nextStatus }).unwrap();
      message.success(`Đã cập nhật đơn hàng sang trạng thái "${nextStatus}" thành công!`);
    } catch {
      message.error('Không thể cập nhật trạng thái đơn hàng. Vui lòng thử lại!');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleOpenDetail = (order: Order) => {
    setSelectedOrder(order);
    setIsDetailOpen(true);
  };

  const handleCloseDetail = () => {
    setIsDetailOpen(false);
    setSelectedOrder(null);
  };

  const handleCreateOrder = async (orderData: Partial<Order>) => {
    await createOrderMutation(orderData).unwrap();
    refetch();
  };

  // Advanced Search Drawer state
  const [advancedSearchOpen, setAdvancedSearchOpen] = useState(false);
  const [draftStatusFilter, setDraftStatusFilter] = useState<OrderStatus | 'all'>('all');
  const [draftDateFrom, setDraftDateFrom] = useState('');
  const [draftDateTo, setDraftDateTo] = useState('');

  const activeAdvancedCount = useMemo(() => {
    let count = 0;
    if (statusFilter !== 'all') count++;
    if (dateFrom || dateTo) count++;
    return count;
  }, [statusFilter, dateFrom, dateTo]);

  const handleOpenAdvancedSearch = () => {
    setDraftStatusFilter(statusFilter);
    setDraftDateFrom(dateFrom);
    setDraftDateTo(dateTo);
    setAdvancedSearchOpen(true);
  };

  const handleApplyAdvancedSearch = () => {
    setStatusFilter(draftStatusFilter);
    setDateFrom(draftDateFrom);
    setDateTo(draftDateTo);
    setCurrentPage(1);
    setAdvancedSearchOpen(false);
  };

  const handleClearAdvancedFilters = () => {
    setStatusFilter('all');
    setDateFrom('');
    setDateTo('');
    setDraftStatusFilter('all');
    setDraftDateFrom('');
    setDraftDateTo('');
    setCurrentPage(1);
  };

  const handleResetAllFilters = () => {
    setSearchTerm('');
    handleClearAdvancedFilters();
  };

  const rawOrders = useMemo(() => data?.data ?? [], [data?.data]);
  const total = data?.total ?? 0;

  // Filter client-side by date if provided
  const orders = useMemo(() => {
    if (!dateFrom && !dateTo) return rawOrders;
    return rawOrders.filter((ord) => {
      const orderDate = new Date(ord.createdAt);
      if (dateFrom && orderDate < new Date(dateFrom)) return false;
      if (dateTo) {
        const toEnd = new Date(dateTo);
        toEnd.setHours(23, 59, 59, 999);
        if (orderDate > toEnd) return false;
      }
      return true;
    });
  }, [rawOrders, dateFrom, dateTo]);

  // Dynamic KPI calculations
  const kpis = useMemo(() => {
    const all = rawOrders;
    const totalRev = all.reduce((sum, o) => sum + (o.status !== 'cancelled' ? o.totalAmount : 0), 0);
    const processingCount = all.filter((o) => o.status === 'processing').length;
    const pendingCount = all.filter((o) => o.status === 'pending').length;
    const completedCount = all.filter((o) => o.status === 'completed').length;
    const cancelledCount = all.filter((o) => o.status === 'cancelled').length;

    return {
      totalRev,
      totalCount: all.length,
      processingCount,
      pendingCount,
      completedCount,
      cancelledCount,
    };
  }, [rawOrders]);

  return (
    <div className="p-6 space-y-6 w-full max-w-[1600px] mx-auto">
      {/* 1. PAGE HEADER */}
      <PageHeader
        title="Đơn Hàng & Giao Nhận"
        subtitle="Giám sát đơn đặt hàng, điều phối vận tải nhiều đợt và theo dõi công nợ giao nhận"
        extra={
          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              icon={<ReloadOutlined />}
              onClick={() => refetch()}
              loading={isFetching}
              className="!h-9"
            >
              Làm Mới
            </Button>
            <Button
              variant="primary"
              icon={<PlusOutlined />}
              onClick={() => setIsCreateOpen(true)}
              className="!h-9"
            >
              + Tạo Đơn Hàng Mới
            </Button>
          </div>
        }
      />

      {/* 2. STATS / KPI CARDS (4 CARDS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Tổng Doanh Số */}
        <Card className="p-4 border border-border-divider bg-white rounded-xl shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-bold text-text-muted uppercase tracking-wider">
              Tổng Doanh Số Đơn
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-light text-brand">
              <DollarOutlined className="text-base" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-text-main tracking-tight">
            {formatCurrency(kpis.totalRev)}
          </div>
          <div className="mt-1 text-[11px] text-text-muted flex items-center justify-between">
            <span>Tổng cộng {kpis.totalCount} đơn phát sinh</span>
            <span className="text-brand font-semibold">100% ERP</span>
          </div>
        </Card>

        {/* Card 2: Đang Xử Lý & Giao Hàng */}
        <Card className="p-4 border border-border-divider bg-white rounded-xl shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-bold text-text-muted uppercase tracking-wider">
              Đang Giao Hàng
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-light text-brand">
              <TruckOutlined className="text-base" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-brand tracking-tight">
            {kpis.processingCount} <span className="text-xs font-normal text-text-secondary">đơn xe tải</span>
          </div>
          <div className="mt-1 text-[11px] text-text-muted">
            Đang điều xe &amp; giao nhiều đợt tại công trình
          </div>
        </Card>

        {/* Card 3: Chờ Tiếp Nhận / Duyệt */}
        <Card className="p-4 border border-border-divider bg-white rounded-xl shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-bold text-text-muted uppercase tracking-wider">
              Chờ Tiếp Nhận (Mới)
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-light text-brand">
              <ClockCircleOutlined className="text-base" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-brand tracking-tight">
            {kpis.pendingCount} <span className="text-xs font-normal text-text-secondary">đơn chờ duyệt</span>
          </div>
          <div className="mt-1 text-[11px] text-text-muted">
            Cần kiểm tra tồn kho &amp; phân bổ xe xuất hàng
          </div>
        </Card>

        {/* Card 4: Đã Hoàn Tất */}
        <Card className="p-4 border border-border-divider bg-white rounded-xl shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-bold text-text-muted uppercase tracking-wider">
              Giao Thành Công
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-light text-brand">
              <CheckCircleOutlined className="text-base" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-text-main tracking-tight">
            {kpis.completedCount} <span className="text-xs font-normal text-text-secondary">đơn hoàn tất</span>
          </div>
          <div className="mt-1 text-[11px] text-text-muted">
            Khách đã nhận đủ và ký biên bản giao nhận
          </div>
        </Card>
      </div>

      {/* 3. FILTER CARD & QUICK STATUS TABS */}
      <Card className="p-4 border border-border-divider bg-white rounded-xl shadow-2xs space-y-3.5">
        {/* Quick Filter Status Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-border-divider/70 pb-3 text-xs">
          <Button
            variant={statusFilter === 'all' ? 'primary' : 'outline'}
            size="sm"
            icon={<AppstoreOutlined />}
            onClick={() => {
              setStatusFilter('all');
              setCurrentPage(1);
            }}
            className="!h-8 !px-3 font-semibold !text-xs"
          >
            Tất Cả ({kpis.totalCount})
          </Button>
          <Button
            variant={statusFilter === 'processing' ? 'primary' : 'outline'}
            size="sm"
            icon={<TruckOutlined />}
            onClick={() => {
              setStatusFilter('processing');
              setCurrentPage(1);
            }}
            className="!h-8 !px-3 font-semibold !text-xs"
          >
            Đang Giao Hàng ({kpis.processingCount})
          </Button>
          <Button
            variant={statusFilter === 'pending' ? 'primary' : 'outline'}
            size="sm"
            icon={<ClockCircleOutlined />}
            onClick={() => {
              setStatusFilter('pending');
              setCurrentPage(1);
            }}
            className="!h-8 !px-3 font-semibold !text-xs"
          >
            Chờ Tiếp Nhận ({kpis.pendingCount})
          </Button>
          <Button
            variant={statusFilter === 'completed' ? 'primary' : 'outline'}
            size="sm"
            icon={<CheckCircleOutlined />}
            onClick={() => {
              setStatusFilter('completed');
              setCurrentPage(1);
            }}
            className="!h-8 !px-3 font-semibold !text-xs"
          >
            Đã Hoàn Tất ({kpis.completedCount})
          </Button>
          <Button
            variant={statusFilter === 'cancelled' ? 'primary' : 'outline'}
            size="sm"
            icon={<CloseCircleOutlined />}
            onClick={() => {
              setStatusFilter('cancelled');
              setCurrentPage(1);
            }}
            className="!h-8 !px-3 font-semibold !text-xs"
          >
            Đã Hủy Đơn ({kpis.cancelledCount})
          </Button>
        </div>

        {/* Search Toolbar Row */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-text-muted">
              Tìm thấy <strong className="text-brand">{orders.length}</strong> / {rawOrders.length} đơn hàng
            </span>
            {(searchTerm || activeAdvancedCount > 0) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetAllFilters}
                className="text-status-error hover:bg-status-error/10 !h-7 !px-2 text-xs"
              >
                Xoá tất cả bộ lọc
              </Button>
            )}
          </div>

          <div className="w-full sm:w-[380px]">
            <SearchFilterInput
              placeholder="Tìm theo mã đơn (DH-...), tên khách, SĐT..."
              value={searchTerm}
              onChange={(val) => {
                setSearchTerm(val);
                setCurrentPage(1);
              }}
              onOpenFilter={handleOpenAdvancedSearch}
              hasActiveFilter={activeAdvancedCount > 0}
              width="100%"
            />
          </div>
        </div>

        {/* Active Filter Tags */}
        {activeAdvancedCount > 0 && (
          <div className="pt-2 border-t border-border-divider/60 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-text-muted mr-1 font-medium">Đang lọc theo:</span>
            {statusFilter !== 'all' && (
              <Tag
                className="bg-brand-light text-brand border border-border-brand/30 font-medium"
                closable
                onClose={() => {
                  setStatusFilter('all');
                  setCurrentPage(1);
                }}
              >
                Trạng thái:{' '}
                {statusFilter === 'pending'
                  ? 'Chờ duyệt tiếp nhận'
                  : statusFilter === 'processing'
                  ? 'Đang vận chuyển'
                  : statusFilter === 'completed'
                  ? 'Đã hoàn tất'
                  : 'Đã hủy'}
              </Tag>
            )}
            {(dateFrom || dateTo) && (
              <Tag
                className="bg-brand-light text-brand border border-border-brand/30 font-medium"
                closable
                onClose={() => {
                  setDateFrom('');
                  setDateTo('');
                  setCurrentPage(1);
                }}
              >
                Thời gian: {dateFrom || '...'} ~ {dateTo || '...'}
              </Tag>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearAdvancedFilters}
              className="text-xs text-text-muted hover:text-status-error !h-6 !px-1.5"
            >
              Đặt lại
            </Button>
          </div>
        )}
      </Card>

      {/* 4. ORDERS DATA TABLE */}
      <OrderTable
        orders={orders}
        loading={isLoading || isFetching}
        onViewDetail={handleOpenDetail}
        onStatusChange={handleStatusChange}
        statusUpdatingId={updatingId}
        total={total}
      />

      {/* 5. MODAL CHI TIẾT ĐƠN HÀNG */}
      <OrderDetail
        order={selectedOrder}
        open={isDetailOpen}
        onClose={handleCloseDetail}
        onStatusChange={handleStatusChange}
      />

      {/* 6. MODAL TẠO ĐƠN HÀNG MỚI */}
      <CreateOrderModal
        open={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSubmit={handleCreateOrder}
        loading={isCreating}
      />

      {/* ADVANCED SEARCH DRAWER */}
      <AdvancedSearchDrawer
        open={advancedSearchOpen}
        onClose={() => setAdvancedSearchOpen(false)}
        title="Tìm Kiếm Nâng Cao - Đơn Hàng"
        onApply={handleApplyAdvancedSearch}
        onReset={() => {
          setDraftStatusFilter('all');
          setDraftDateFrom('');
          setDraftDateTo('');
        }}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-text-main mb-1.5">
              Trạng Thái Đơn Hàng:
            </label>
            <Select
              value={draftStatusFilter}
              onChange={(v) => setDraftStatusFilter(v as OrderStatus | 'all')}
              className="w-full"
              options={[
                { value: 'all', label: 'Tất cả trạng thái' },
                { value: 'pending', label: 'Chờ duyệt tiếp nhận' },
                { value: 'processing', label: 'Đang vận chuyển' },
                { value: 'completed', label: 'Đã hoàn tất đơn' },
                { value: 'cancelled', label: 'Đã hủy đơn hàng' },
              ]}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-text-main mb-1.5">
              Thời Gian Phát Sinh Đơn:
            </label>
            <div className="space-y-2">
              <div>
                <span className="text-[11px] text-text-muted block mb-0.5">Từ ngày:</span>
                <Input
                  type="date"
                  value={draftDateFrom}
                  onChange={(e) => setDraftDateFrom(e.target.value)}
                  className="w-full"
                />
              </div>
              <div>
                <span className="text-[11px] text-text-muted block mb-0.5">Đến ngày:</span>
                <Input
                  type="date"
                  value={draftDateTo}
                  onChange={(e) => setDraftDateTo(e.target.value)}
                  className="w-full"
                />
              </div>
            </div>
          </div>
        </div>
      </AdvancedSearchDrawer>
    </div>
  );
};
export default OrderPage;
