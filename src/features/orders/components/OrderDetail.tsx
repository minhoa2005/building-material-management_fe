import React from 'react';
import { Modal, Tag, Button, Typography } from '@shared/ui';
import { formatCurrency, formatDate } from '@shared/lib';
import type { Order } from '../types';
import { getOrderStatusColor, getOrderStatusLabel } from '../lib/orderStatus';

const { Text } = Typography;

export interface OrderDetailProps {
  order: Order | null;
  open: boolean;
  onClose: () => void;
}

export const OrderDetail: React.FC<OrderDetailProps> = ({
  order,
  open,
  onClose,
}) => {
  if (!order) {
    return null;
  }

  return (
    <Modal
      title={`Order Details: ${order.orderNumber}`}
      open={open}
      onCancel={onClose}
      footer={[
        <Button key="close" variant="secondary" onClick={onClose}>
          Close
        </Button>,
      ]}
    >
      <div className="space-y-4 py-2">
        <div className="flex items-center justify-between border-b border-border-divider pb-3">
          <Text className="text-text-muted">Status</Text>
          <Tag color={getOrderStatusColor(order.status)}>
            {getOrderStatusLabel(order.status)}
          </Tag>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <span className="block text-xs uppercase text-text-muted">
              Customer Name
            </span>
            <span className="font-medium text-text-main">
              {order.customerName}
            </span>
          </div>
          <div>
            <span className="block text-xs uppercase text-text-muted">
              Email Address
            </span>
            <span className="font-medium text-text-main">
              {order.customerEmail}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 border-t border-border-divider pt-3">
          <div>
            <span className="block text-xs uppercase text-text-muted">
              Total Amount
            </span>
            <span className="text-lg font-bold text-text-main">
              {formatCurrency(order.totalAmount)}
            </span>
          </div>
          <div>
            <span className="block text-xs uppercase text-text-muted">
              Total Items
            </span>
            <span className="font-medium text-text-main">
              {order.itemsCount}
            </span>
          </div>
        </div>

        <div className="border-t border-border-divider pt-3">
          <span className="block text-xs uppercase text-text-muted">
            Order Date
          </span>
          <span className="text-sm text-text-main">
            {formatDate(order.createdAt)}
          </span>
        </div>

        {order.notes && (
          <div className="border-t border-border-divider pt-3">
            <span className="block text-xs uppercase text-text-muted">Notes</span>
            <p className="mt-1 rounded bg-bg-app p-2.5 text-sm text-text-secondary border border-border-divider">
              {order.notes}
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
};
