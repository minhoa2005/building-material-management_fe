import React from 'react';
import {
  AlertOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  SwapOutlined,
  TruckOutlined,
  WarningOutlined,
} from '@ant-design/icons';

export interface TransferStats {
  pendingCount: number;
  pendingLossValue: number;
  transitDamageVal: number;
  sourceLossVal: number;
  completedCount: number;
  totalBoxesVolume: number;
  totalSqmVolume: number;
}

interface TransfersKpiStripProps {
  stats: TransferStats;
  activeTab: string;
  onSelectTab: (tab: string) => void;
  formatVND: (num: number) => string;
}

export const TransfersKpiStrip: React.FC<TransfersKpiStripProps> = React.memo(({
  stats,
  activeTab,
  onSelectTab,
  formatVND,
}) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 sm:gap-4">
      {/* Card 1: Chênh Lệch Chờ Duyệt */}
      <div
        onClick={() => onSelectTab('discrepancy_pending')}
        className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
          activeTab === 'discrepancy_pending'
            ? 'border-slate-800 bg-slate-50/50 ring-1 ring-slate-800'
            : 'border-border-divider bg-white hover:border-slate-300'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
            Chênh Lệch Chờ Quyết
          </span>
          <span className="rounded-full bg-slate-100 p-1.5 text-slate-700">
            <ClockCircleOutlined className="text-sm" />
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-2xl sm:text-[26px] font-black text-slate-900 tracking-tight">{stats.pendingCount}</span>
          <span className="text-xs font-semibold text-text-muted">chuyến xe</span>
        </div>
        <div className="mt-2.5 pt-2 border-t border-border-divider/50 flex items-center justify-between text-[11px]">
          <span className="text-text-muted">Tổn thất ước tính:</span>
          <span className="font-bold text-slate-900 font-mono">{formatVND(stats.pendingLossValue)}</span>
        </div>
      </div>

      {/* Card 2: Thiệt Hại Vỡ Vận Chuyển */}
      <div
        onClick={() => onSelectTab('transit_damage')}
        className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
          activeTab === 'transit_damage'
            ? 'border-slate-800 bg-slate-50/50 ring-1 ring-slate-800'
            : 'border-border-divider bg-white hover:border-slate-300'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider flex items-center gap-1">
            <TruckOutlined /> Vỡ Do Vận Chuyển
          </span>
          <span className="rounded-full bg-slate-100 p-1.5 text-slate-700">
            <AlertOutlined className="text-sm" />
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-xl sm:text-[22px] font-black text-slate-900 font-mono tracking-tight">
            {formatVND(stats.transitDamageVal)}
          </span>
        </div>
      </div>

      {/* Card 3: Thất Thoát Kho Xuất */}
      <div
        onClick={() => onSelectTab('source_loss')}
        className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
          activeTab === 'source_loss'
            ? 'border-slate-800 bg-slate-50/50 ring-1 ring-slate-800'
            : 'border-border-divider bg-white hover:border-slate-300'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
            Lệch Đếm Kho Xuất
          </span>
          <span className="rounded-full bg-slate-100 p-1.5 text-slate-700">
            <WarningOutlined className="text-sm" />
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-xl sm:text-[22px] font-black text-slate-900 font-mono tracking-tight">
            {formatVND(stats.sourceLossVal)}
          </span>
        </div>
      </div>

      {/* Card 4: Chuyển Kho Hoàn Tất */}
      <div
        onClick={() => onSelectTab('completed')}
        className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
          activeTab === 'completed'
            ? 'border-slate-800 bg-slate-50/50 ring-1 ring-slate-800'
            : 'border-border-divider bg-white hover:border-slate-300'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
            Hoàn Tất Khớp 100%
          </span>
          <span className="rounded-full bg-slate-100 p-1.5 text-slate-700">
            <CheckCircleOutlined className="text-sm" />
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-2xl sm:text-[26px] font-black text-slate-900 tracking-tight">{stats.completedCount}</span>
          <span className="text-xs font-semibold text-text-muted">chuyến an toàn</span>
        </div>
      </div>

      {/* Card 5: Tổng Sản Lượng Điều Chuyển */}
      <div
        onClick={() => onSelectTab('all')}
        className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
          activeTab === 'all'
            ? 'border-slate-800 bg-slate-50/50 ring-1 ring-slate-800'
            : 'border-border-divider bg-white hover:border-slate-300'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
            Tổng Sản Lượng Chuyển
          </span>
          <span className="rounded-full bg-slate-100 p-1.5 text-slate-700">
            <SwapOutlined className="text-sm" />
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-2xl sm:text-[26px] font-black text-slate-900 tracking-tight">{stats.totalBoxesVolume}</span>
          <span className="text-xs font-semibold text-text-muted">hộp ({stats.totalSqmVolume.toFixed(0)} m²)</span>
        </div>
      </div>
    </div>
  );
});

TransfersKpiStrip.displayName = 'TransfersKpiStrip';
