import React, { useMemo, useState } from 'react';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  DollarOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  TruckOutlined,
} from '@ant-design/icons';
import { PageHeader } from '@shared/components/PageHeader';
import { Button, Card, Input, Select, message } from '@shared/ui';
import { useDebounce } from '@shared/hooks';
import { formatCurrency } from '@shared/lib';
import {
  useCreateOrderMutation,
  useGetOrdersQuery,
  useUpdateOrderStatusMutation,
} from '../api/ordersApi';
import type { Order, OrderStatus } from '../types';
import { OrderTable } from './OrderTable';
import { OrderDetail } from './OrderDetail';
import { CreateOrderModal } from './CreateOrderModal';
import { DEFAULT_PAGE_SIZE } from '../constants';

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

  const handleResetFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
    setDateFrom('');
    setDateTo('');
    setCurrentPage(1);
  };

  const rawOrders = data?.data ?? [];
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

  const hasActiveFilters = Boolean(searchTerm || statusFilter !== 'all' || dateFrom || dateTo);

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
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600 border border-amber-200">
              <ClockCircleOutlined className="text-base" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-amber-600 tracking-tight">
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
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-200">
              <CheckCircleOutlined className="text-base" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-emerald-600 tracking-tight">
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
          <button
            type="button"
            onClick={() => {
              setStatusFilter('all');
              setCurrentPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-brand text-white shadow-xs'
                : 'bg-bg-app text-text-secondary hover:bg-bg-neutral-pill hover:text-brand'
            }`}
          >
            Tất Cả ({kpis.totalCount})
          </button>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('processing');
              setCurrentPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
              statusFilter === 'processing'
                ? 'bg-brand text-white shadow-xs'
                : 'bg-bg-app text-text-secondary hover:bg-bg-neutral-pill hover:text-brand'
            }`}
          >
            Đang Giao Hàng ({kpis.processingCount})
          </button>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('pending');
              setCurrentPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
              statusFilter === 'pending'
                ? 'bg-brand text-white shadow-xs'
                : 'bg-bg-app text-text-secondary hover:bg-bg-neutral-pill hover:text-brand'
            }`}
          >
            Chờ Tiếp Nhận ({kpis.pendingCount})
          </button>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('completed');
              setCurrentPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
              statusFilter === 'completed'
                ? 'bg-brand text-white shadow-xs'
                : 'bg-bg-app text-text-secondary hover:bg-bg-neutral-pill hover:text-brand'
            }`}
          >
            Đã Hoàn Tất ({kpis.completedCount})
          </button>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('cancelled');
              setCurrentPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
              statusFilter === 'cancelled'
                ? 'bg-brand text-white shadow-xs'
                : 'bg-bg-app text-text-secondary hover:bg-bg-neutral-pill hover:text-brand'
            }`}
          >
            Đã Hủy Đơn ({kpis.cancelledCount})
          </button>
        </div>

        {/* Filter Inputs Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* Search Input */}
          <div className="md:col-span-5">
            <Input
              prefix={<SearchOutlined className="text-text-muted" />}
              placeholder="Tìm theo mã đơn (DH-...), tên khách, SĐT, loại gạch..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="!h-9"
              allowClear
            />
          </div>

          {/* Status Dropdown */}
          <div className="md:col-span-3">
            <Select
              value={statusFilter}
              onChange={(v) => {
                setStatusFilter(v as OrderStatus | 'all');
                setCurrentPage(1);
              }}
              className="w-full !h-9"
              options={[
                { value: 'all', label: 'Tất cả trạng thái' },
                { value: 'pending', label: 'Chờ duyệt tiếp nhận' },
                { value: 'processing', label: 'Đang vận chuyển' },
                { value: 'completed', label: 'Đã hoàn tất đơn' },
                { value: 'cancelled', label: 'Đã hủy đơn hàng' },
              ]}
            />
          </div>

          {/* Date range inputs */}
          <div className="md:col-span-3 flex items-center gap-1.5">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setCurrentPage(1);
              }}
              className="h-9 w-full px-2 rounded-lg border border-border-divider text-xs bg-white text-text-main shadow-2xs"
              title="Từ ngày"
            />
            <span className="text-xs text-text-muted">-</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setCurrentPage(1);
              }}
              className="h-9 w-full px-2 rounded-lg border border-border-divider text-xs bg-white text-text-main shadow-2xs"
              title="Đến ngày"
            />
          </div>

          {/* Reset button */}
          <div className="md:col-span-1 flex justify-end">
            {hasActiveFilters && (
              <Button
                variant="outline"
                onClick={handleResetFilters}
                className="text-xs px-2.5 !h-9 w-full md:w-auto"
                title="Xóa bộ lọc"
              >
                Xóa lọc
              </Button>
            )}
          </div>
        </div>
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
    </div>
  );
};
export default OrderPage;
