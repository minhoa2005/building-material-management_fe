import React from 'react';
import {
  AppstoreOutlined,
  CheckCircleOutlined,
  InboxOutlined,
  ShoppingCartOutlined,
  RightOutlined,
} from '@ant-design/icons';
import { Card } from '@shared/ui';
import { formatDecimalNumber } from '../../components/replenishmentUtils';

export interface ReplenishmentSmartCardsProps {
  totalLines: number;
  totalRequestedQtyBase: number;
  totalApprovedQtyBase: number;
  approvedLinesCount: number;
  purchaseOrdersCount: number;
  baseUomName?: string;
  onViewPurchaseOrders?: () => void;
}

export const ReplenishmentSmartCards: React.FC<ReplenishmentSmartCardsProps> = ({
  totalLines,
  totalRequestedQtyBase,
  totalApprovedQtyBase,
  approvedLinesCount,
  purchaseOrdersCount,
  baseUomName = 'm²',
  onViewPurchaseOrders,
}) => {
  const approvalPercent =
    totalRequestedQtyBase > 0
      ? Math.round((totalApprovedQtyBase / totalRequestedQtyBase) * 100)
      : 0;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
      {/* 1. Tổng Mặt Hàng */}
      <Card className="border-border-divider p-4 shadow-xs hover:border-brand/30 transition-colors">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-text-muted uppercase tracking-wider">
            Tổng Mặt Hàng
          </span>
          <div className="w-7 h-7 rounded-lg bg-brand/5 flex items-center justify-center text-brand text-sm">
            <AppstoreOutlined />
          </div>
        </div>
        <div className="mt-2">
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-brand tracking-tight">
              {totalLines}
            </span>
            <span className="text-xs font-semibold text-text-secondary">mã sản phẩm</span>
          </div>
          <div className="text-[11px] text-text-muted mt-1.5 border-t border-border-divider/60 pt-1.5 truncate">
            Danh mục gạch yêu cầu bổ sung
          </div>
        </div>
      </Card>

      {/* 2. Tổng Lượng Yêu Cầu */}
      <Card className="border-border-divider p-4 shadow-xs hover:border-brand/30 transition-colors">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-text-muted uppercase tracking-wider">
            Tổng Lượng Yêu Cầu
          </span>
          <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 text-sm">
            <InboxOutlined />
          </div>
        </div>
        <div className="mt-2">
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-text-main tracking-tight">
              {formatDecimalNumber(totalRequestedQtyBase)}
            </span>
            <span className="text-xs font-semibold text-text-secondary">{baseUomName}</span>
          </div>
          <div className="text-[11px] text-text-muted mt-1.5 border-t border-border-divider/60 pt-1.5 truncate">
            Quy chuẩn theo đơn vị cơ sở kho
          </div>
        </div>
      </Card>

      {/* 3. Tổng Lượng Đã Duyệt */}
      <Card className="border-border-divider p-4 shadow-xs hover:border-emerald-500/30 transition-colors">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider flex items-center gap-1">
            <CheckCircleOutlined /> Lượng Đã Duyệt
          </span>
          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
            {approvalPercent}%
          </span>
        </div>
        <div className="mt-2">
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-emerald-600 tracking-tight">
              {formatDecimalNumber(totalApprovedQtyBase)}
            </span>
            <span className="text-xs font-semibold text-emerald-700">{baseUomName}</span>
          </div>
          <div className="text-[11px] text-text-muted mt-1.5 border-t border-border-divider/60 pt-1.5 truncate">
            {totalApprovedQtyBase > 0
              ? `${approvedLinesCount}/${totalLines} dòng được duyệt`
              : 'Chưa có dòng nào được duyệt'}
          </div>
        </div>
      </Card>

      {/* 4. Đơn Mua Hàng PO Liên Kết */}
      <Card
        onClick={onViewPurchaseOrders}
        className={`border-border-divider p-4 shadow-xs transition-colors ${
          onViewPurchaseOrders ? 'cursor-pointer hover:border-brand hover:shadow-sm' : ''
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-text-muted uppercase tracking-wider flex items-center gap-1">
            <ShoppingCartOutlined /> Đơn Mua Hàng (PO)
          </span>
          {onViewPurchaseOrders && (
            <span className="text-xs text-brand font-medium flex items-center gap-0.5">
              Xem <RightOutlined className="text-[10px]" />
            </span>
          )}
        </div>
        <div className="mt-2">
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-brand tracking-tight">
              {purchaseOrdersCount}
            </span>
            <span className="text-xs font-semibold text-text-secondary">đơn liên kết</span>
          </div>
          <div className="text-[11px] text-text-muted mt-1.5 border-t border-border-divider/60 pt-1.5 truncate">
            {purchaseOrdersCount > 0
              ? 'Đã chuyển thành công sang PO'
              : 'Chưa lập đơn mua hàng'}
          </div>
        </div>
      </Card>
    </div>
  );
};
