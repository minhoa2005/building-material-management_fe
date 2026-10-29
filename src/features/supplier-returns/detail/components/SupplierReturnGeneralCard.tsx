import React from 'react';
import {
  FileTextOutlined,
  ShopOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Card, Tag } from '@shared/ui';
import { formatCurrency } from '@shared/lib/format';
import type { SupplierReturnOrder } from '@features/supplier-returns/types';

export interface SupplierReturnGeneralCardProps {
  order: SupplierReturnOrder;
}

export const SupplierReturnGeneralCard: React.FC<SupplierReturnGeneralCardProps> = ({ order }) => {
  const isHighDefect = order.supplierDefectRate90d > 2.0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* 1. Thông tin Đối tác Nhà cung cấp */}
      <Card className="border-border-divider bg-white p-5 rounded-xl shadow-2xs space-y-4">
        <div className="flex items-center justify-between border-b border-border-divider/60 pb-3">
          <div className="flex items-center gap-2">
            <ShopOutlined className="text-brand text-base" />
            <h2 className="text-base font-bold text-text-main m-0">Thông Tin Nhà Cung Cấp</h2>
          </div>
          {order.supplierCode && (
            <span className="font-mono text-xs font-bold text-brand bg-brand-light px-2.5 py-0.5 rounded">
              {order.supplierCode}
            </span>
          )}
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <span className="text-text-secondary block mb-0.5">Tên đối tác:</span>
            <span className="text-sm font-bold text-text-main">{order.supplierName}</span>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1 border-t border-border-divider/50">
            <div>
              <span className="text-text-secondary block mb-0.5">Tỉ lệ lỗi KCS 90 ngày:</span>
              <Tag
                className={`rounded-full px-2.5 py-0.5 font-bold text-xs ${
                  isHighDefect
                    ? 'bg-status-error/10 text-status-error border-status-error/30'
                    : 'bg-status-success/10 text-status-success border-status-success/30'
                }`}
              >
                {isHighDefect && <WarningOutlined className="mr-1" />}
                {order.supplierDefectRate90d}% {isHighDefect ? '(Vượt chuẩn > 2%)' : '(Đạt chuẩn)'}
              </Tag>
            </div>
            <div>
              <span className="text-text-secondary block mb-0.5">Số lần hoàn trả trước:</span>
              <span className="font-semibold text-text-main font-mono">
                {order.previousReturnsCount} đợt hoàn trả
              </span>
            </div>
          </div>

          {order.supplierTotalDebt !== undefined && (
            <div className="pt-2 border-t border-border-divider/50 flex justify-between items-center">
              <span className="text-text-secondary">Công nợ hiện hữu đối tác:</span>
              <span className="font-mono font-bold text-sm text-brand">
                {formatCurrency(order.supplierTotalDebt)}
              </span>
            </div>
          )}
        </div>
      </Card>

      {/* 2. Thông tin Hồ sơ Yêu cầu */}
      <Card className="border-border-divider bg-white p-5 rounded-xl shadow-2xs space-y-4">
        <div className="flex items-center justify-between border-b border-border-divider/60 pb-3">
          <div className="flex items-center gap-2">
            <FileTextOutlined className="text-brand text-base" />
            <h2 className="text-base font-bold text-text-main m-0">Hồ Sơ Yêu Cầu Hoàn Trả</h2>
          </div>
          <span className="text-xs text-text-secondary font-medium">
            Mã yêu cầu: <strong className="font-mono text-brand font-bold">{order.code}</strong>
          </span>
        </div>

        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="text-text-secondary block mb-0.5">Kho thực hiện:</span>
              <span className="font-semibold text-text-main">
                {order.warehouseName || 'Kho Hà Nội'}
              </span>
            </div>
            <div>
              <span className="text-text-secondary block mb-0.5">Khu vực lưu trữ:</span>
              <span className="font-semibold text-text-main">
                {order.warehouseZone || 'Khu Hàng Lỗi K2'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1 border-t border-border-divider/50">
            <div>
              <span className="text-text-secondary block mb-0.5">Phiếu nhập nguồn:</span>
              <span className="font-mono font-bold text-brand">
                {order.sourceReceiptCode || 'Không gắn'}
              </span>
            </div>
            <div>
              <span className="text-text-secondary block mb-0.5">Biên bản KCS kiểm định:</span>
              <span className="font-mono font-semibold text-text-main">
                {order.kcsReportCode || 'BBKĐ-2026-CHUA-GAN'}
              </span>
            </div>
          </div>

          <div className="pt-1 border-t border-border-divider/50">
            <span className="text-text-secondary block mb-0.5">Lý do chính hoàn trả:</span>
            <span className="font-semibold text-text-main bg-bg-neutral/80 px-2 py-1 rounded inline-block">
              {order.returnReason || order.items[0]?.reason || 'Lỗi quy cách sản phẩm'}
            </span>
          </div>

          {order.notes && (
            <div className="pt-1 border-t border-border-divider/50">
              <span className="text-text-secondary block mb-0.5">Ghi chú bổ sung:</span>
              <p className="text-text-secondary italic m-0 bg-bg-neutral/40 p-2 rounded border border-border-divider/40">
                {order.notes}
              </p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};

