import React, { useState } from 'react';
import { PageContainer, PageHeader, SectionCard } from '@shared/components';
import { Input, Select, Button, Space } from '@shared/ui';
import { useDebounce } from '@shared/hooks';
import { useGetOrdersQuery, useUpdateOrderStatusMutation } from '../api/ordersApi';
import type { Order, OrderStatus } from '../types';
import { OrderTable } from './OrderTable';
import { OrderDetail } from './OrderDetail';
import { DEFAULT_PAGE_SIZE } from '../constants';

export const OrderPage: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | undefined>(undefined);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const debouncedSearch = useDebounce(searchTerm, 350);

  const { data, isLoading, isFetching, refetch } = useGetOrdersQuery({
    search: debouncedSearch || undefined,
    status: statusFilter,
    page: currentPage,
    pageSize: DEFAULT_PAGE_SIZE,
  });

  const [updateStatus] = useUpdateOrderStatusMutation();

  const handleStatusChange = async (id: string, nextStatus: OrderStatus) => {
    try {
      setUpdatingId(id);
      await updateStatus({ id, status: nextStatus }).unwrap();
    } catch {
      // Handled globally by errorMiddleware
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

  const orders = data?.data ?? [];
  const total = data?.total ?? 0;

  return (
    <PageContainer>
      <PageHeader
        title="Orders"
        subtitle="Manage and track customer purchase orders"
        extra={
          <Button onClick={() => refetch()} loading={isFetching}>
            Refresh
          </Button>
        }
      />

      <SectionCard>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Space className="w-full sm:w-auto" wrap>
            <Input.Search
              placeholder="Search by order # or customer"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              style={{ width: 280 }}
              allowClear
            />
            <Select
              placeholder="Filter by Status"
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setCurrentPage(1);
              }}
              style={{ width: 160 }}
              allowClear
              options={[
                { label: 'All Statuses', value: undefined },
                { label: 'Pending', value: 'pending' },
                { label: 'Processing', value: 'processing' },
                { label: 'Completed', value: 'completed' },
                { label: 'Cancelled', value: 'cancelled' },
              ]}
            />
          </Space>
          <span className="text-sm text-gray-500">
            Total {total} orders
          </span>
        </div>

        <OrderTable
          orders={orders}
          loading={isLoading}
          onViewDetail={handleOpenDetail}
          onStatusChange={handleStatusChange}
          statusUpdatingId={updatingId}
        />
      </SectionCard>

      <OrderDetail
        order={selectedOrder}
        open={isDetailOpen}
        onClose={handleCloseDetail}
      />
    </PageContainer>
  );
};
