import React from 'react';
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  DollarOutlined,
  FileTextOutlined,
  PlayCircleOutlined,
  PrinterOutlined,
  ShoppingOutlined,
  TruckOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Button, Dialog, Modal, Tag } from '@shared/ui';
import { formatCurrency, formatDate } from '@shared/lib';
import type { Order, OrderStatus } from '@features/orders/types';
import {
  canTransitionOrder,
  getOrderStatusColor,
  getOrderStatusLabel,
} from '@features/orders/lib/orderStatus';

export interface OrderDetailProps {
  order: Order | null;
  open: boolean;
  onClose: () => void;
  onStatusChange?: (orderId: string, nextStatus: OrderStatus) => void;
}

export const OrderDetail: React.FC<OrderDetailProps> = ({
  order,
  open,
  onClose,
  onStatusChange,
}) => {
  if (!order) return null;

  const handleCancelOrder = () => {
    Modal.confirm({
      title: `Xác nhận hủy đơn hàng #${order.orderNumber}?`,
      content: `Thao tác này sẽ giải phóng ${order.itemsCount} m² gạch đã giữ chỗ và thu hồi lệnh điều xe.`,
      okText: 'Xác Nhận Hủy',
      okType: 'danger',
      cancelText: 'Quay lại',
      onOk: () => {
        onStatusChange?.(order.id, 'cancelled');
        onClose();
      },
    });
  };

  return (
    <Dialog
      title={
        <div className="flex items-center justify-between pr-6 w-full">
          <div className="flex items-center gap-2.5">
            <span className="font-bold text-text-main text-base">
              Chi Tiết Đơn Hàng #{order.orderNumber}
            </span>
            <Tag color={getOrderStatusColor(order.status)} className="font-semibold text-xs px-2.5 py-0.5 rounded-full">
              {getOrderStatusLabel(order.status)}
            </Tag>
          </div>
        </div>
      }
      open={open}
      onClose={onClose}
      width={780}
      footer={
        <div className="flex items-center justify-between w-full">
          <Button
            variant="outline"
            icon={<PrinterOutlined />}
            onClick={() => window.print()}
            className="text-xs"
          >
            In Phiếu Xuất Kho
          </Button>

          <div className="flex items-center gap-2">
            {onStatusChange && canTransitionOrder(order.status, 'processing') && (
              <Button
                variant="primary"
                icon={<PlayCircleOutlined />}
                onClick={() => {
                  onStatusChange(order.id, 'processing');
                  onClose();
                }}
              >
                Duyệt &amp; Điều Xe Giao
              </Button>
            )}

            {onStatusChange && canTransitionOrder(order.status, 'completed') && (
              <Button
                variant="primary"
                icon={<CheckCircleOutlined />}
                onClick={() => {
                  onStatusChange(order.id, 'completed');
                  onClose();
                }}
              >
                Xác Nhận Đã Giao &amp; Thu Tiền
              </Button>
            )}

            {onStatusChange && canTransitionOrder(order.status, 'cancelled') && (
              <Button
                variant="danger"
                icon={<CloseCircleOutlined />}
                onClick={handleCancelOrder}
              >
                Hủy Đơn Hàng
              </Button>
            )}

            <Button variant="secondary" onClick={onClose}>
              Đóng
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4 py-2">
        {/* Progress tracker */}
        <div className="rounded-xl bg-bg-app border border-border-divider p-3.5">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-text-muted mb-2">
            Tiến Trình Đơn Hàng
          </div>
          <div className="grid grid-cols-4 gap-2 text-center text-xs">
            <div className={`p-2 rounded-lg border font-semibold ${order.status !== 'cancelled' ? 'bg-white border-brand text-brand shadow-xs' : 'bg-white/50 border-border-divider text-text-muted'}`}>
              1. Đặt Hàng &amp; Nhận Đơn
            </div>
            <div className={`p-2 rounded-lg border font-semibold ${['processing', 'completed'].includes(order.status) ? 'bg-white border-brand text-brand shadow-xs' : 'bg-white/50 border-border-divider text-text-muted'}`}>
              2. Phân Bổ Kho &amp; Lô
            </div>
            <div className={`p-2 rounded-lg border font-semibold ${order.status === 'processing' ? 'bg-brand text-white border-brand shadow-xs' : order.status === 'completed' ? 'bg-white border-brand text-brand shadow-xs' : 'bg-white/50 border-border-divider text-text-muted'}`}>
              3. Đang Vận Chuyển
            </div>
            <div className={`p-2 rounded-lg border font-semibold ${order.status === 'completed' ? 'bg-status-success text-white border-status-success shadow-xs' : order.status === 'cancelled' ? 'bg-status-danger text-white border-status-danger shadow-xs' : 'bg-white/50 border-border-divider text-text-muted'}`}>
              {order.status === 'cancelled' ? 'Đã Hủy Đơn' : '4. Giao Đủ &amp; Thu Tiền'}
            </div>
          </div>
        </div>

        {/* 2-Column Info Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Box 1: Khách hàng */}
          <div className="rounded-xl border border-border-divider p-4 bg-white shadow-2xs space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-text-main border-b border-border-divider/70 pb-2">
              <UserOutlined className="text-brand text-sm" />
              <span>Thông Tin Khách Hàng</span>
            </div>
            <div className="text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-text-muted">Họ và tên:</span>
                <span className="font-semibold text-text-main">{order.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Số điện thoại:</span>
                <span className="font-mono font-medium text-text-main">{order.phone || '0912 345 678'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Email liên hệ:</span>
                <span className="text-text-main">{order.customerEmail || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Thời gian đặt:</span>
                <span className="text-text-main">{formatDate(order.createdAt)}</span>
              </div>
            </div>
          </div>

          {/* Box 2: Hàng hóa & Lô phân bổ */}
          <div className="rounded-xl border border-border-divider p-4 bg-white shadow-2xs space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-text-main border-b border-border-divider/70 pb-2">
              <ShoppingOutlined className="text-brand text-sm" />
              <span>Sản Phẩm &amp; Lô Gạch Phân Bổ</span>
            </div>
            <div className="text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-text-muted">Tên mặt hàng:</span>
                <span className="font-semibold text-text-main text-right">{order.productName || 'Gạch lát cao cấp Ceratile'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Lô xuất kho:</span>
                <span className="font-semibold text-brand-dark">{order.batchAllocated || 'Lô B08 (Kho Tổng)'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Khối lượng đặt:</span>
                <span className="font-bold text-text-main">{order.itemsCount} m²</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Tiến độ giao:</span>
                <span className="text-text-main font-medium">{order.deliveryPhases || 'Giao 1 đợt toàn phần'}</span>
              </div>
            </div>
          </div>

          {/* Box 3: Tài chính & Tiền cọc */}
          <div className="rounded-xl border border-border-divider p-4 bg-white shadow-2xs space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-text-main border-b border-border-divider/70 pb-2">
              <DollarOutlined className="text-brand text-sm" />
              <span>Thanh Toán &amp; Công Nợ</span>
            </div>
            <div className="text-xs space-y-1.5 font-mono">
              <div className="flex justify-between">
                <span className="text-text-muted font-sans">Tổng giá trị đơn:</span>
                <span className="font-bold text-base text-text-main">{formatCurrency(order.totalAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted font-sans">Khách đã đặt cọc:</span>
                <span className="font-semibold text-brand">{formatCurrency(order.depositAmount ?? 0)}</span>
              </div>
              <div className="flex justify-between border-t border-border-divider/60 pt-1.5 font-sans">
                <span className="font-semibold text-text-main">Lái xe thu khi giao:</span>
                <span className="font-bold font-mono text-status-danger text-sm">
                  {formatCurrency(order.remainingAmount ?? (order.totalAmount - (order.depositAmount ?? 0)))}
                </span>
              </div>
            </div>
          </div>

          {/* Box 4: Vận chuyển & Điều phối */}
          <div className="rounded-xl border border-border-divider p-4 bg-white shadow-2xs space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-text-main border-b border-border-divider/70 pb-2">
              <TruckOutlined className="text-brand text-sm" />
              <span>Phương Tiện &amp; Lái Xe</span>
            </div>
            <div className="text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-text-muted">Lái xe phụ trách:</span>
                <span className="font-semibold text-text-main">{order.driverName || 'Chưa phân công'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Biển số xe tải:</span>
                <span className="font-mono font-medium text-text-main">{order.truckPlate || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Loại hình vận tải:</span>
                <span className="text-text-main">Xe tải thùng Ceratile WMSD</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Biên bản bàn giao:</span>
                <span className="font-semibold text-status-success">Đầy đủ tem phiếu &amp; biên lai</span>
              </div>
            </div>
          </div>
        </div>

        {/* Notes */}
        {order.notes && (
          <div className="rounded-xl bg-bg-app border border-border-divider p-3.5 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-text-main mb-1">
              <FileTextOutlined className="text-brand" />
              <span>Ghi Chú Đơn Hàng</span>
            </div>
            <p className="text-text-secondary m-0 leading-relaxed bg-white p-2.5 rounded-lg border border-border-divider/70">
              {order.notes}
            </p>
          </div>
        )}
      </div>
    </Dialog>
  );
};
