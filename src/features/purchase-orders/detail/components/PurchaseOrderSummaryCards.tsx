import React from 'react';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  InboxOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Card } from '@shared/ui';
import type { PurchaseOrder } from '@features/purchase-orders/purchaseOrderTypes';

export interface PurchaseOrderSummaryCardsProps {
  order: PurchaseOrder;
}

export const PurchaseOrderSummaryCards: React.FC<PurchaseOrderSummaryCardsProps> = ({ order }) => {
  const orderedBoxes = order.items.reduce((sum, item) => sum + item.qtyBoxes, 0);
  const orderedSqm = order.items.reduce((sum, item) => sum + item.qtyBoxes * item.sqmPerBox, 0);
  const receivedBoxes = order.items.reduce((sum, item) => sum + (item.receivedBoxes || 0), 0);
  const receivedSqm = order.items.reduce((sum, item) => sum + (item.receivedBoxes || 0) * item.sqmPerBox, 0);
  const remainingBoxes = Math.max(0, orderedBoxes - receivedBoxes);
  const remainingSqm = Math.max(0, orderedSqm - receivedSqm);

  const receivePercent = orderedBoxes > 0 ? Math.round((receivedBoxes / orderedBoxes) * 100) : 0;

  // Calculate overdue days
  const today = new Date().toLocaleDateString('sv-SE');
  const targetDate = order.confirmedDeliveryDate || order.expectedDeliveryDate;
  const isOverdue = remainingBoxes > 0 && targetDate < today && order.status !== 'cancelled';
  let overdueDays = 0;
  if (targetDate) {
    const diffTime = new Date(today).getTime() - new Date(targetDate).getTime();
    overdueDays = Math.max(0, Math.floor(diffTime / (1000 * 60 * 60 * 24)));
  }

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Tổng đặt */}
      <Card className="border-border-divider p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-text-muted uppercase">Tổng Đặt Hàng</span>
          <InboxOutlined className="text-brand text-base" />
        </div>
        <div className="mt-2">
          <span className="text-xl font-black text-brand tracking-tight">
            {orderedBoxes.toLocaleString('vi-VN')} <span className="text-xs font-normal text-text-secondary">hộp</span>
          </span>
          <div className="text-xs text-text-secondary font-medium mt-0.5">
            ≈ {orderedSqm.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} m²
          </div>
        </div>
        <div className="text-[11px] text-text-muted mt-2 border-t border-border-divider/50 pt-1.5 truncate">
          {order.items.length} mặt hàng gạch ốp lát
        </div>
      </Card>

      {/* 2. Đã nhận */}
      <Card className="border-border-divider p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-status-success uppercase flex items-center gap-1">
            <CheckCircleOutlined /> Đã Nhận Thực Tế
          </span>
          <span className="text-xs font-bold text-status-success bg-status-success/10 px-2 py-0.5 rounded-full">
            {receivePercent}%
          </span>
        </div>
        <div className="mt-2">
          <span className="text-xl font-black text-status-success tracking-tight">
            {receivedBoxes.toLocaleString('vi-VN')} <span className="text-xs font-normal text-text-secondary">hộp</span>
          </span>
          <div className="text-xs text-text-secondary font-medium mt-0.5">
            ≈ {receivedSqm.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} m²
          </div>
        </div>
        <div className="text-[11px] text-text-muted mt-2 border-t border-border-divider/50 pt-1.5 truncate">
          {receivedBoxes >= orderedBoxes ? 'Đã giao đủ 100%' : `Còn thiếu ${(100 - receivePercent)}%`}
        </div>
      </Card>

      {/* 3. Còn lại (UC-32) */}
      <Card className="border-border-divider p-4 shadow-xs bg-bg-neutral/20">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-text-main uppercase">Còn Phải Nhận (UC-32)</span>
          <span className="w-2 h-2 rounded-full bg-brand"></span>
        </div>
        <div className="mt-2">
          <span className={`text-xl font-black tracking-tight ${remainingBoxes > 0 ? 'text-brand' : 'text-text-muted'}`}>
            {remainingBoxes.toLocaleString('vi-VN')} <span className="text-xs font-normal text-text-secondary">hộp</span>
          </span>
          <div className="text-xs text-text-secondary font-medium mt-0.5">
            ≈ {remainingSqm.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} m²
          </div>
        </div>
        <div className="text-[11px] text-text-muted mt-2 border-t border-border-divider/50 pt-1.5 truncate">
          {remainingBoxes === 0 ? 'Đã hoàn tất nhập kho' : 'Chờ các đợt giao tiếp theo'}
        </div>
      </Card>

      {/* 4. Số ngày quá hạn */}
      <Card className={`p-4 shadow-xs border ${isOverdue ? 'border-status-error/40 bg-status-error/5' : 'border-border-divider'}`}>
        <div className="flex items-center justify-between">
          <span className={`text-xs font-semibold uppercase flex items-center gap-1 ${isOverdue ? 'text-status-error' : 'text-text-muted'}`}>
            {isOverdue ? <WarningOutlined /> : <ClockCircleOutlined />} Số Ngày Quá Hạn
          </span>
        </div>
        <div className="mt-2">
          <span className={`text-xl font-black tracking-tight ${isOverdue ? 'text-status-error' : 'text-brand'}`}>
            {isOverdue ? `Trễ ${overdueDays} ngày` : '0 ngày'}
          </span>
          <div className="text-xs text-text-secondary font-medium mt-0.5">
            Hạn cam kết: {targetDate.split('-').reverse().join('/')}
          </div>
        </div>
        <div className="text-[11px] text-text-muted mt-2 border-t border-border-divider/50 pt-1.5 truncate">
          {isOverdue ? 'Cần đốc thúc nhà máy giao hàng' : 'Tiến độ giao hàng đang đảm bảo'}
        </div>
      </Card>
    </div>
  );
};

