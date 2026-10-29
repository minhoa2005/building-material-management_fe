import React from 'react';
import { ExclamationCircleOutlined } from '@ant-design/icons';

export interface ProductKpiMetrics {
  totalSkus: number;
  activeSkus: number;
  totalSqm: number;
  totalBoxes: number;
  lowStockCount: number;
  totalValue: number;
}

export interface ProductKpiStripProps {
  kpiMetrics: ProductKpiMetrics;
  belowMinOnly: boolean;
  onToggleBelowMin: () => void;
  formatVND: (val: number) => string;
}

export const ProductKpiStrip: React.FC<ProductKpiStripProps> = React.memo(
  ({ kpiMetrics, belowMinOnly, onToggleBelowMin, formatVND }) => {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tổng SKU danh mục</span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-black text-brand">{kpiMetrics.totalSkus}</span>
            <span className="text-xs text-text-muted">mã ({kpiMetrics.activeSkus} đang bán)</span>
          </div>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tồn khả dụng toàn kho</span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-black text-brand">{kpiMetrics.totalSqm.toLocaleString()}</span>
            <span className="text-xs text-text-muted">m²</span>
          </div>
          <span className="text-[11px] text-text-muted">≈ {kpiMetrics.totalBoxes.toLocaleString()} hộp</span>
        </div>

        <div
          onClick={onToggleBelowMin}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            belowMinOnly
              ? 'border-status-error bg-status-error/5 ring-1 ring-status-error'
              : 'border-border-divider bg-white hover:border-status-error/50'
          }`}
        >
          <span className="text-[11px] font-semibold text-status-error uppercase flex items-center gap-1">
            <ExclamationCircleOutlined /> Dưới tồn an toàn
          </span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-black text-status-error">{kpiMetrics.lowStockCount}</span>
            <span className="text-xs text-text-muted">SKU cần đặt thêm</span>
          </div>
          <span className="text-[10px] text-status-error font-medium underline">
            {belowMinOnly ? 'Đang lọc SKU thiếu' : `Nhấp để lọc ${kpiMetrics.lowStockCount} SKU thiếu`}
          </span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tổng giá trị tồn kho</span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-lg font-black text-text-main">{formatVND(kpiMetrics.totalValue)}</span>
          </div>
          <span className="text-[11px] text-text-muted">Theo giá bán tham chiếu</span>
        </div>

        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-text-muted uppercase">Tỷ lệ xuất bán khả dụng</span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-black text-status-success">94.6%</span>
            <span className="text-xs text-text-muted">chuẩn A1/A2</span>
          </div>
          <span className="text-[11px] text-text-muted">Xuất theo kiện nguyên hộp</span>
        </div>
      </div>
    );
  },
);

ProductKpiStrip.displayName = 'ProductKpiStrip';
