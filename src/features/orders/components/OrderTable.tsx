import React from 'react';
import { Table, Tag, Button, Space, type TableColumnsType } from '@shared/ui';
import { formatCurrency, formatDate } from '@shared/lib';
import type { Order, OrderStatus } from '../types';
import {
  getOrderStatusColor,
  getOrderStatusLabel,
  canTransitionOrder,
} from '../lib/orderStatus';

export interface OrderTableProps {
  orders: Order[];
  loading: boolean;
  onViewDetail: (order: Order) => void;
  onStatusChange: (orderId: string, nextStatus: OrderStatus) => void;
  statusUpdatingId?: string | null;
}

export const OrderTable: React.FC<OrderTableProps> = ({
  orders,
  loading,
  onViewDetail,
  onStatusChange,
  statusUpdatingId,
}) => {
  const columns: TableColumnsType<Order> = [
    {
      title: 'Order #',
      dataIndex: 'orderNumber',
      key: 'orderNumber',
      render: (text: string, record) => (
        <button
          type="button"
          onClick={() => onViewDetail(record)}
          className="font-medium text-blue-600 hover:underline text-left cursor-pointer"
        >
          {text}
        </button>
      ),
    },
    {
      title: 'Customer',
      dataIndex: 'customerName',
      key: 'customerName',
      render: (name: string, record) => (
        <div>
          <div className="font-medium text-gray-900">{name}</div>
          <div className="text-xs text-gray-500">{record.customerEmail}</div>
        </div>
      ),
    },
    {
      title: 'Total Amount',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      align: 'right',
      render: (amount: number) => (
        <span className="font-semibold text-gray-900">
          {formatCurrency(amount)}
        </span>
      ),
    },
    {
      title: 'Items',
      dataIndex: 'itemsCount',
      key: 'itemsCount',
      align: 'center',
      render: (count: number) => <span>{count}</span>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status: OrderStatus) => (
        <Tag color={getOrderStatusColor(status)}>
          {getOrderStatusLabel(status)}
        </Tag>
      ),
    },
    {
      title: 'Created At',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date: string) => (
        <span className="text-xs text-gray-500">{formatDate(date)}</span>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      align: 'center',
      render: (_, record) => {
        const isUpdating = statusUpdatingId === record.id;

        return (
          <Space size="small">
            <Button
              size="small"
              onClick={() => onViewDetail(record)}
            >
              View
            </Button>
            {canTransitionOrder(record.status, 'processing') && (
              <Button
                size="small"
                type="primary"
                loading={isUpdating}
                onClick={() => onStatusChange(record.id, 'processing')}
              >
                Process
              </Button>
            )}
            {canTransitionOrder(record.status, 'completed') && (
              <Button
                size="small"
                type="primary"
                loading={isUpdating}
                onClick={() => onStatusChange(record.id, 'completed')}
              >
                Complete
              </Button>
            )}
            {canTransitionOrder(record.status, 'cancelled') && (
              <Button
                size="small"
                danger
                loading={isUpdating}
                onClick={() => onStatusChange(record.id, 'cancelled')}
              >
                Cancel
              </Button>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <Table<Order>
      rowKey="id"
      columns={columns}
      dataSource={orders}
      loading={loading}
      pagination={false}
    />
  );
};
