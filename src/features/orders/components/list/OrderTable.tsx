import React from 'react';
import {
  CheckCircleOutlined,
  EyeOutlined,
  PlayCircleOutlined,
  PrinterOutlined,
  TruckOutlined,
} from '@ant-design/icons';
import { Button, DataTable, Tag, type ColumnsType } from '@shared/ui';
import { formatCurrency, formatDate } from '@shared/lib';
import type { Order, OrderStatus } from '@features/orders/types';
import {
  getOrderStatusColor,
  getOrderStatusLabel,
} from '@features/orders/lib/orderStatus';

export interface OrderTableProps {
  orders: Order[];
  loading: boolean;
  onViewDetail: (order: Order) => void;
  onStatusChange: (orderId: string, nextStatus: OrderStatus) => void;
  statusUpdatingId?: string | null;
  total?: number;
}

export const OrderTable: React.FC<OrderTableProps> = ({
  orders,
  loading,
  onViewDetail,
  onStatusChange,
  statusUpdatingId,
  total,
}) => {
  const columns: ColumnsType<Order> = [
    {
      title: 'Mã Đơn & Ngày Tạo',
      dataIndex: 'orderNumber',
      key: 'orderNumber',
      width: 170,
      render: (text: string, record) => (
        <div>
          <Button
            variant="link"
            size="sm"
            onClick={() => onViewDetail(record)}
            className="h-auto! min-h-0! p-0! font-bold text-brand hover:underline text-left block text-[13.5px]"
            title="Xem chi tiết đơn hàng"
          >
            {text}
          </Button>
          <div className="text-[11px] text-text-muted mt-0.5">
            {formatDate(record.createdAt)}
          </div>
        </div>
      ),
    },
    {
      title: 'Khách Hàng & Liên Hệ',
      dataIndex: 'customerName',
      key: 'customerName',
      width: 240,
      render: (name: string, record) => (
        <div>
          <div className="font-semibold text-text-main text-[13px] line-clamp-1">{name}</div>
          <div className="flex items-center gap-1.5 text-[11.5px] text-text-secondary mt-0.5">
            {record.phone ? (
              <span className="font-mono text-text-main font-medium">{record.phone}</span>
            ) : null}
            {record.phone && record.customerEmail ? <span>•</span> : null}
            {record.customerEmail ? (
              <span className="truncate max-w-[140px] text-text-muted">{record.customerEmail}</span>
            ) : null}
          </div>
        </div>
      ),
    },
    {
      title: 'Sản Phẩm & Lô Phân Bổ',
      dataIndex: 'productName',
      key: 'productName',
      width: 250,
      render: (_, record) => (
        <div>
          <div className="font-medium text-text-main text-[13px] line-clamp-1">
            {record.productName || 'Gạch lát cao cấp Tân Thương'}
          </div>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="inline-block rounded bg-bg-app px-1.5 py-0.5 text-[10.5px] font-semibold text-text-secondary border border-border-divider">
              {record.batchAllocated || `${record.itemsCount} m²`}
            </span>
            {record.deliveryPhases ? (
              <span className="text-[10.5px] font-medium text-text-muted">
                {record.deliveryPhases}
              </span>
            ) : null}
          </div>
        </div>
      ),
    },
    {
      title: 'Tổng Giá Trị & Cọc',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      align: 'right',
      width: 180,
      render: (amount: number, record) => (
        <div className="text-right">
          <div className="font-bold text-text-main font-mono text-[13.5px]">
            {formatCurrency(amount)}
          </div>
          <div className="text-[11px] text-text-muted mt-0.5">
            {record.depositAmount != null ? (
              <span>Cọc: <strong className="text-text-main font-mono">{formatCurrency(record.depositAmount)}</strong></span>
            ) : (
              <span>{record.itemsCount} m²</span>
            )}
          </div>
        </div>
      ),
    },
    {
      title: 'Trạng Thái',
      dataIndex: 'status',
      key: 'status',
      align: 'center',
      width: 135,
      render: (status: OrderStatus) => {
        const label = getOrderStatusLabel(status);
        const color = getOrderStatusColor(status);
        return (
          <Tag color={color} className="font-semibold text-[11px] px-2.5 py-0.5 rounded-full">
            {label}
          </Tag>
        );
      },
    },
    {
      title: 'Vận Tải & Lái Xe',
      dataIndex: 'driverName',
      key: 'driverName',
      width: 170,
      render: (driver: string | undefined, record) => (
        <div>
          {driver ? (
            <div>
              <div className="font-medium text-text-main text-[12.5px] flex items-center gap-1">
                <TruckOutlined className="text-brand text-xs" />
                <span>{driver}</span>
              </div>
              <div className="text-[11px] font-mono text-text-muted mt-0.5">
                {record.truckPlate || 'Xe nội bộ'}
              </div>
            </div>
          ) : (
            <span className="text-[11.5px] text-text-muted italic">Chưa điều xe</span>
          )}
        </div>
      ),
    },
    {
      title: 'Thao Tác',
      key: 'actions',
      align: 'center',
      width: 175,
      render: (_, record) => {
        const isUpdating = statusUpdatingId === record.id;

        return (
          <div className="flex items-center justify-center gap-1.5">
            {/* 1. Nút hành động chính theo trạng thái */}
            {record.status === 'pending' && (
              <Button
                size="sm"
                variant="primary"
                icon={<PlayCircleOutlined />}
                loading={isUpdating}
                onClick={() => onStatusChange(record.id, 'processing')}
                className="w-[84px] text-xs font-semibold justify-center"
                title="Duyệt đơn và chuyển sang vận chuyển"
              >
                Duyệt
              </Button>
            )}

            {record.status === 'processing' && (
              <Button
                size="sm"
                variant="outline"
                icon={<CheckCircleOutlined className="text-status-success" />}
                loading={isUpdating}
                onClick={() => onStatusChange(record.id, 'completed')}
                className="w-[84px] text-xs font-semibold justify-center text-status-success! border-status-success/50! hover:bg-brand-light!"
                title="Xác nhận khách đã nhận đủ và ký biên lai"
              >
                Giao xong
              </Button>
            )}

            {record.status === 'completed' && (
              <Button
                size="sm"
                variant="outline"
                icon={<PrinterOutlined className="text-brand" />}
                onClick={() => window.print()}
                className="w-[84px] text-xs font-medium justify-center text-text-secondary hover:text-brand"
                title="In phiếu xuất kho"
              >
                In phiếu
              </Button>
            )}

            {record.status === 'cancelled' && (
              <Button
                size="sm"
                variant="outline"
                icon={<PrinterOutlined />}
                onClick={() => window.print()}
                className="w-[84px] text-xs font-medium justify-center text-text-muted hover:text-text-main"
                title="In lưu trữ đơn đã hủy"
              >
                In phiếu
              </Button>
            )}

            {/* 2. Nút xem chi tiết - Luôn ở vị trí cuối cùng trên mọi hàng với kích thước đồng nhất */}
            <Button
              size="sm"
              variant="outline"
              icon={<EyeOutlined />}
              onClick={() => onViewDetail(record)}
              className="w-[65px] text-xs font-medium justify-center text-text-main hover:text-brand hover:border-brand"
              title="Xem thông tin chi tiết đơn hàng"
            >
              Xem
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <DataTable<Order>
      bare
      rowKey="id"
      columns={columns}
      dataSource={orders}
      loading={loading}
      total={total ?? orders.length}
      pagination={false}
      className="border border-border-divider rounded-xl overflow-hidden shadow-2xs"
    />
  );
};
