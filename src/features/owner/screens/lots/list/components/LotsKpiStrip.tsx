import React from 'react';
import {
  InboxOutlined,
  CheckCircleOutlined,
  PercentageOutlined,
  FieldTimeOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import { Button } from '@shared/ui';

export interface LotStats {
  totalLots: number;
  totalBoxes: number;
  totalSqmInLots: number;
  availableLots: number;
  availableSqm: number;
  oddLotsCount: number;
  quarantineCount: number;
  agingCount: number;
}

export type QuickLotFilter = 'all' | 'available' | 'odd' | 'aging' | 'quarantine';

interface LotsKpiStripProps {
  stats: LotStats;
  quickFilter: QuickLotFilter;
  onSelectFilter: (filter: QuickLotFilter) => void;
  oddLotThreshold: number;
}

export const LotsKpiStrip: React.FC<LotsKpiStripProps> = React.memo(({
  stats,
  quickFilter,
  onSelectFilter,
  oddLotThreshold,
}) => {
  return (
    <div className="space-y-3">
      {/* KPI METRIC STRIP (5 Interactive Cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* Card 1: Tổng số Lô */}
        <div
          onClick={() => onSelectFilter('all')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            quickFilter === 'all'
              ? 'border-brand bg-white ring-2 ring-brand/20'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-text-muted uppercase">Tổng số Lô lưu kho</span>
            <InboxOutlined className="text-brand text-sm" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.totalLots}</span>
            <span className="text-xs text-text-muted">lô</span>
          </div>
          <div className="mt-1 text-[11px] text-text-secondary">
            {stats.totalBoxes.toLocaleString()} hộp ({stats.totalSqmInLots.toLocaleString()} m²)
          </div>
        </div>

        {/* Card 2: Lô khả dụng */}
        <div
          onClick={() => onSelectFilter('available')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            quickFilter === 'available'
              ? 'border-status-success bg-status-success/5 ring-2 ring-status-success/20'
              : 'border-border-divider bg-white hover:border-status-success/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-status-success uppercase">Khả dụng xuất bán</span>
            <CheckCircleOutlined className="text-status-success text-sm" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-status-success">{stats.availableLots}</span>
            <span className="text-xs text-text-muted">lô</span>
          </div>
          <div className="mt-1 text-[11px] text-text-secondary">
            Sẵn sàng: <strong className="text-status-success font-mono">{stats.availableSqm} m²</strong>
          </div>
        </div>

        {/* Card 3: Lô lẻ cần xả */}
        <div
          onClick={() => onSelectFilter('odd')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            quickFilter === 'odd'
              ? 'border-brand bg-brand-light/30 ring-2 ring-brand/20'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-text-main uppercase">Lô lẻ cần xả</span>
            <PercentageOutlined className="text-brand text-sm" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.oddLotsCount}</span>
            <span className="text-xs text-text-muted">lô lẻ (&lt;{oddLotThreshold}m²)</span>
          </div>
          <div className="mt-1 text-[11px] text-text-secondary font-medium">
            Gợi ý giảm giá -15% đến -25%
          </div>
        </div>

        {/* Card 4: Lô lưu kho lâu > 90 ngày */}
        <div
          onClick={() => onSelectFilter('aging')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            quickFilter === 'aging'
              ? 'border-brand bg-brand-light/30 ring-2 ring-brand/20'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-text-main uppercase">Tồn lâu &gt; 90 ngày</span>
            <FieldTimeOutlined className="text-brand text-sm" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-text-main">{stats.agingCount}</span>
            <span className="text-xs text-text-muted">lô</span>
          </div>
          <div className="mt-1 text-[11px] text-text-secondary">
            Cần xả FIFO tránh lệch tone
          </div>
        </div>

        {/* Card 5: Lô phong toả KCS */}
        <div
          onClick={() => onSelectFilter('quarantine')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            quickFilter === 'quarantine'
              ? 'border-status-error bg-status-error/5 ring-2 ring-status-error/20'
              : 'border-border-divider bg-white hover:border-status-error/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-status-error uppercase flex items-center gap-1">
              <ExclamationCircleOutlined /> Phong toả (KCS)
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-status-error">{stats.quarantineCount}</span>
            <span className="text-xs text-text-muted">lô chặn xuất</span>
          </div>
          <div className="mt-1 text-[11px] text-status-error font-medium">
            Chờ xử lý nghiệm thu lại
          </div>
        </div>
      </div>

      {/* Quick Filter Segment Tabs */}
      <div className="flex items-center gap-1 p-1 bg-bg-neutral-pill rounded-xl border border-border-divider w-full sm:w-max overflow-x-auto">
        <Button
          variant={quickFilter === 'all' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => onSelectFilter('all')}
          className="rounded-lg !text-xs !py-1 whitespace-nowrap"
        >
          Tất cả lô ({stats.totalLots})
        </Button>
        <Button
          variant={quickFilter === 'available' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => onSelectFilter('available')}
          className="rounded-lg !text-xs !py-1 whitespace-nowrap"
        >
          Khả dụng xuất ({stats.availableLots})
        </Button>
        <Button
          variant={quickFilter === 'odd' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => onSelectFilter('odd')}
          className="rounded-lg !text-xs !py-1 whitespace-nowrap"
        >
          Lô lẻ cần xả ({stats.oddLotsCount})
        </Button>
        <Button
          variant={quickFilter === 'aging' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => onSelectFilter('aging')}
          className="rounded-lg !text-xs !py-1 whitespace-nowrap"
        >
          Tồn kho &gt; 90 ngày ({stats.agingCount})
        </Button>
        <Button
          variant={quickFilter === 'quarantine' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => onSelectFilter('quarantine')}
          className="rounded-lg !text-xs !py-1 whitespace-nowrap text-status-error hover:!text-status-error"
        >
          Phong toả / KCS ({stats.quarantineCount})
        </Button>
      </div>
    </div>
  );
});

LotsKpiStrip.displayName = 'LotsKpiStrip';
