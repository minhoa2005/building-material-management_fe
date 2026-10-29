import React, { useState } from 'react';
import { BarChartOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { Card, Tooltip } from '@shared/ui';
import { formatCurrency } from '@shared/lib/format';
import type { MonthlyPurchaseChartItem } from './types';

export interface PurchaseReceiptMonthlyBarChartProps {
  data: MonthlyPurchaseChartItem[];
  selectedMonth?: string;
  onSelectMonth?: (monthKey: string) => void;
}

export const PurchaseReceiptMonthlyBarChart: React.FC<PurchaseReceiptMonthlyBarChartProps> = ({
  data,
  selectedMonth,
  onSelectMonth,
}) => {
  const [hoveredMonth, setHoveredMonth] = useState<MonthlyPurchaseChartItem | null>(null);

  // Determine max value for vertical scaling
  const maxValue = Math.max(...data.map((d) => d.orderedValue), 1);

  // Active item to display detail summary
  const activeItem = hoveredMonth || (selectedMonth ? data.find((d) => d.monthKey === selectedMonth) : null) || data[9] || data[0];

  return (
    <Card className="border-border-divider bg-white p-5 shadow-2xs">
      <div className="flex flex-col gap-3">
        {/* Header Block */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-border-divider/60 pb-3 gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-light text-brand">
                <BarChartOutlined className="text-xs" />
              </span>
              <h2 className="text-sm font-bold uppercase tracking-wider text-text-main">
                Biểu Đồ Giá Trị Mua Hàng Theo Tháng (Năm 2026)
              </h2>
            </div>
            <p className="text-[11px] text-text-muted mt-0.5">
              Đồng bộ dữ liệu đặt mua thực tế &bull; Đơn sắc thương hiệu chuẩn UI/UX 60-30-10
            </p>
          </div>

          {/* Quick Stat for hovered / selected month */}
          {activeItem && (
            <div className="flex items-center gap-3 bg-bg-neutral/40 px-3 py-1.5 rounded-lg border border-border-divider/50 text-xs">
              <span className="font-semibold text-text-main">{activeItem.monthLabel}:</span>
              <span className="font-black text-brand font-mono">
                {formatCurrency(activeItem.orderedValue)}
              </span>
              <span className="text-[11px] text-text-muted">
                ({activeItem.poCount} đơn mua hàng)
              </span>
            </div>
          )}
        </div>

        {/* Chart Canvas Area */}
        <div className="relative pt-6 pb-2">
          {/* Y-axis indicator reference */}
          <div className="absolute top-0 right-0 flex items-center gap-1.5 text-[11px] text-text-muted">
            <InfoCircleOutlined className="text-[10px]" />
            <span>Đỉnh cao nhất: {formatCurrency(maxValue)}</span>
          </div>

          {/* 12 Columns Grid */}
          <div className="grid grid-cols-12 gap-1.5 sm:gap-3 items-end h-52 border-b border-border-divider pb-2">
            {data.map((item) => {
              const isSelected = selectedMonth === item.monthKey;
              const isHovered = hoveredMonth?.monthKey === item.monthKey;
              const heightPercent = Math.max(item.orderedValue > 0 ? 6 : 2, Math.round((item.orderedValue / maxValue) * 100));

              return (
                <Tooltip
                  key={item.monthKey}
                  title={
                    <div className="text-xs space-y-1 py-0.5">
                      <div className="font-bold border-b border-white/20 pb-1">{item.monthLabel} (2026)</div>
                      <div>Giá trị đặt: <span className="font-mono font-semibold">{formatCurrency(item.orderedValue)}</span></div>
                      <div>Đã nhận kho: <span className="font-mono">{formatCurrency(item.receivedValue)}</span></div>
                      <div>Số đơn PO: <span className="font-mono">{item.poCount}</span></div>
                    </div>
                  }
                >
                  <div
                    onClick={() => onSelectMonth?.(item.monthKey)}
                    onMouseEnter={() => setHoveredMonth(item)}
                    onMouseLeave={() => setHoveredMonth(null)}
                    className={`group flex flex-col items-center h-full justify-end cursor-pointer p-1 rounded-md transition-all ${
                      isSelected
                        ? 'bg-brand-light/60 border border-brand/50 shadow-xs'
                        : isHovered
                        ? 'bg-bg-neutral/60'
                        : 'hover:bg-bg-neutral/40'
                    }`}
                  >
                    {/* Bar Container */}
                    <div className="flex items-end w-full justify-center h-full">
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full max-w-[28px] rounded-t-sm transition-all duration-300 ${
                          isSelected || isHovered
                            ? 'bg-brand opacity-100 shadow-sm'
                            : item.orderedValue > 0
                            ? 'bg-brand/85 group-hover:bg-brand'
                            : 'bg-border-divider/50'
                        }`}
                      />
                    </div>

                    {/* Month Label */}
                    <div className="mt-2 text-center w-full">
                      <span
                        className={`block text-[11px] font-semibold truncate ${
                          isSelected ? 'text-brand font-bold' : 'text-text-secondary'
                        }`}
                      >
                        {item.monthLabel.replace('Tháng ', 'T')}
                      </span>
                    </div>
                  </div>
                </Tooltip>
              );
            })}
          </div>

          {/* Bottom Chart Footer Legend */}
          <div className="mt-2 flex flex-wrap items-center justify-between text-[11px] text-text-muted">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-xs bg-brand" />
              <span className="font-medium text-text-main">
                Giá trị đặt mua theo tháng (VNĐ) &mdash; Nhấp vào cột tháng để xem chi tiết
              </span>
            </div>

            <div>
              Tổng 12 tháng: <span className="font-bold text-text-main font-mono">
                {formatCurrency(data.reduce((sum, d) => sum + d.orderedValue, 0))}
              </span>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
};
