import React from 'react';
import { Modal, Tag, Button } from '@shared/ui';
import { formatCurrency, formatDate } from '@shared/lib';
import type { Order } from '../types';
import { getOrderStatusColor, getOrderStatusLabel } from '../lib/orderStatus';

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
        <Button key="close" onClick={onClose}>
          Close
        </Button>,
      ]}
    >
      <div className="space-y-4 py-2">
        <div className="flex items-center justify-between border-b pb-3">
          <span className="text-gray-500">Status</span>
          <Tag color={getOrderStatusColor(order.status)}>
            {getOrderStatusLabel(order.status)}
          </Tag>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <span className="block text-xs text-gray-500 uppercase">
              Customer Name
            </span>
            <span className="font-medium text-gray-900">
              {order.customerName}
            </span>
          </div>
          <div>
            <span className="block text-xs text-gray-500 uppercase">
              Email Address
            </span>
            <span className="font-medium text-gray-900">
              {order.customerEmail}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 border-t pt-3">
          <div>
            <span className="block text-xs text-gray-500 uppercase">
              Total Amount
            </span>
            <span className="text-lg font-bold text-gray-900">
              {formatCurrency(order.totalAmount)}
            </span>
          </div>
          <div>
            <span className="block text-xs text-gray-500 uppercase">
              Total Items
            </span>
            <span className="font-medium text-gray-900">
              {order.itemsCount}
            </span>
          </div>
        </div>

        <div className="border-t pt-3">
          <span className="block text-xs text-gray-500 uppercase">
            Order Date
          </span>
          <span className="text-sm text-gray-700">
            {formatDate(order.createdAt)}
          </span>
        </div>

        {order.notes && (
          <div className="border-t pt-3">
            <span className="block text-xs text-gray-500 uppercase">Notes</span>
            <p className="mt-1 rounded bg-gray-50 p-2 text-sm text-gray-600">
              {order.notes}
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
};
