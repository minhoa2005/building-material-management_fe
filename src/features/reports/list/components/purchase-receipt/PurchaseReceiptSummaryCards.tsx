import React from 'react';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  DollarOutlined,
  InboxOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Card, Tag } from '@shared/ui';
import { formatCurrency } from '@shared/lib/format';
import type { PurchaseReceiptReportMetrics } from './types';

export interface PurchaseReceiptSummaryCardsProps {
  metrics: PurchaseReceiptReportMetrics;
}

export const PurchaseReceiptSummaryCards: React.FC<PurchaseReceiptSummaryCardsProps> = ({
  metrics,
}) => {
  const percentReceived = metrics.totalOrderedValue > 0
    ? Math.round((metrics.totalReceivedValue / metrics.totalOrderedValue) * 100)
    : 100;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
      {/* 1. Tổng giá trị đặt mua */}
      <Card className="border-border-divider bg-white p-4 shadow-2xs flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between text-text-muted">
            <span className="text-[11px] font-bold uppercase tracking-wider">
              Tổng Giá Trị Đặt
            </span>
            <DollarOutlined className="text-brand text-sm" />
          </div>
          <div className="mt-2 text-xl font-black text-text-main font-mono">
            {formatCurrency(metrics.totalOrderedValue)}
          </div>
        </div>
        <div className="mt-2 pt-2 border-t border-border-divider/50 flex items-center justify-between text-[11px] text-text-muted">
          <span>{metrics.poCount} đơn mua hàng</span>
          <span>{metrics.totalOrderedBoxes.toLocaleString('vi-VN')} hộp</span>
        </div>
      </Card>

      {/* 2. Tổng giá trị đã nhận */}
      <Card className="border-border-divider bg-white p-4 shadow-2xs flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between text-text-muted">
            <span className="text-[11px] font-bold uppercase tracking-wider">
              Tổng Giá Trị Đã Nhận
            </span>
            <InboxOutlined className="text-brand text-sm" />
          </div>
          <div className="mt-2 text-xl font-black text-brand font-mono">
            {formatCurrency(metrics.totalReceivedValue)}
          </div>
        </div>
        <div className="mt-2 pt-2 border-t border-border-divider/50 flex items-center justify-between text-[11px] text-text-muted">
          <span>Tiến độ nhập: {percentReceived}%</span>
          <span>{metrics.totalReceivedBoxes.toLocaleString('vi-VN')} hộp</span>
        </div>
      </Card>

      {/* 3. Giá trị còn phải nhận — NHẤN MẠNH / HIGHLIGHT ĐẶC BIỆT */}
      <Card className="border-2 border-brand/80 bg-brand-light/30 p-4 shadow-sm flex flex-col justify-between relative overflow-hidden">
        <div className="absolute top-0 right-0">
          <Tag className="rounded-none rounded-bl-md border-0 bg-brand text-white text-[10px] font-bold px-2 py-0.5 m-0">
            CẦN NHẬP KHO
          </Tag>
        </div>
        <div>
          <div className="flex items-center gap-1.5 text-brand">
            <WarningOutlined className="text-xs" />
            <span className="text-[11px] font-extrabold uppercase tracking-wider">
              Giá Trị Còn Phải Nhận
            </span>
          </div>
          <div className="mt-2 text-2xl font-black text-brand font-mono">
            {formatCurrency(metrics.remainingValue)}
          </div>
        </div>
        <div className="mt-2 pt-2 border-t border-brand/20 flex items-center justify-between text-[11px] text-brand/80 font-medium">
          <span>Còn lại: {metrics.totalRemainingBoxes.toLocaleString('vi-VN')} hộp</span>
          <span>Theo dõi PO mở</span>
        </div>
      </Card>

      {/* 4. Tỉ lệ giao đúng hạn */}
      <Card className="border-border-divider bg-white p-4 shadow-2xs flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between text-text-muted">
            <span className="text-[11px] font-bold uppercase tracking-wider">
              Giao Đúng Hạn
            </span>
            <ClockCircleOutlined className="text-brand text-sm" />
          </div>
          <div className="mt-2 text-xl font-black text-text-main font-mono">
            {metrics.onTimeDeliveryRate}%
          </div>
        </div>
        <div className="mt-2 pt-2 border-t border-border-divider/50 flex items-center justify-between text-[11px] text-text-muted">
          <span>Chuẩn SLA: &ge;90%</span>
          <span>TB {metrics.avgDeliveryDays} ngày</span>
        </div>
      </Card>

      {/* 5. Tỉ lệ hàng đạt */}
      <Card className="border-border-divider bg-white p-4 shadow-2xs flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between text-text-muted">
            <span className="text-[11px] font-bold uppercase tracking-wider">
              Tỉ Lệ Hàng Đạt
            </span>
            <CheckCircleOutlined className="text-brand text-sm" />
          </div>
          <div className="mt-2 text-xl font-black text-text-main font-mono">
            {metrics.passedQualityRate}%
          </div>
        </div>
        <div className="mt-2 pt-2 border-t border-border-divider/50 flex items-center justify-between text-[11px] text-text-muted">
          <span>Lỗi: {metrics.defectiveBoxes} hộp</span>
          <span>Kiểm định QC</span>
        </div>
      </Card>
    </div>
  );
};
