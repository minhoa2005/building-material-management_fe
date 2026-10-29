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
            ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
            : 'border-border-divider bg-white hover:border-brand/40'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
            Chênh Lệch Chờ Quyết
          </span>
          <span className="rounded-full bg-brand-light p-1.5 text-brand">
            <ClockCircleOutlined className="text-sm" />
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-2xl sm:text-[26px] font-black text-brand tracking-tight">{stats.pendingCount}</span>
          <span className="text-xs font-semibold text-text-muted">chuyến xe</span>
        </div>
        <div className="mt-2.5 pt-2 border-t border-border-divider/50 flex items-center justify-between text-[11px]">
          <span className="text-text-muted">Tổn thất ước tính:</span>
          <span className="font-bold text-brand font-mono">{formatVND(stats.pendingLossValue)}</span>
        </div>
      </div>

      {/* Card 2: Thiệt Hại Vỡ Vận Chuyển (10% Status Accent) */}
      <div
        onClick={() => onSelectTab('transit_damage')}
        className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
          activeTab === 'transit_damage'
            ? 'border-status-error bg-red-50/40 ring-1 ring-status-error'
            : 'border-border-divider bg-white hover:border-status-error/40'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-status-error uppercase tracking-wider flex items-center gap-1">
            <TruckOutlined /> Vỡ Do Vận Chuyển
          </span>
          <span className="rounded-full bg-status-error/10 p-1.5 text-status-error">
            <AlertOutlined className="text-sm" />
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-xl sm:text-[22px] font-black text-status-error font-mono tracking-tight">
            {formatVND(stats.transitDamageVal)}
          </span>
        </div>
        <div className="mt-2.5 pt-2 border-t border-status-error/20 text-[11px] text-text-muted truncate">
          Đổ pallet, tài xế hỗ trợ bồi thường
        </div>
      </div>

      {/* Card 3: Thất Thoát Kho Xuất */}
      <div
        onClick={() => onSelectTab('source_loss')}
        className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
          activeTab === 'source_loss'
            ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
            : 'border-border-divider bg-white hover:border-brand/40'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
            Lệch Đếm Kho Xuất
          </span>
          <span className="rounded-full bg-brand-light p-1.5 text-brand">
            <WarningOutlined className="text-sm" />
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-xl sm:text-[22px] font-black text-brand font-mono tracking-tight">
            {formatVND(stats.sourceLossVal)}
          </span>
        </div>
        <div className="mt-2.5 pt-2 border-t border-border-divider/50 text-[11px] text-text-muted truncate">
          Bốc thiếu gạch tại kệ kho nguồn
        </div>
      </div>

      {/* Card 4: Chuyển Kho Hoàn Tất */}
      <div
        onClick={() => onSelectTab('completed')}
        className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
          activeTab === 'completed'
            ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
            : 'border-border-divider bg-white hover:border-brand/40'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
            Hoàn Tất Khớp 100%
          </span>
          <span className="rounded-full bg-brand-light p-1.5 text-brand">
            <CheckCircleOutlined className="text-sm" />
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-2xl sm:text-[26px] font-black text-brand tracking-tight">{stats.completedCount}</span>
          <span className="text-xs font-semibold text-text-muted">chuyến an toàn</span>
        </div>
        <div className="mt-2.5 pt-2 border-t border-border-divider/50 text-[11px] text-text-muted truncate">
          Không phát sinh khiếu nại vỡ
        </div>
      </div>

      {/* Card 5: Tổng Sản Lượng Điều Chuyển */}
      <div
        onClick={() => onSelectTab('all')}
        className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
          activeTab === 'all'
            ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
            : 'border-border-divider bg-white hover:border-brand/40'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
            Tổng Sản Lượng Chuyển
          </span>
          <span className="rounded-full bg-brand-light p-1.5 text-brand">
            <SwapOutlined className="text-sm" />
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-2xl sm:text-[26px] font-black text-brand tracking-tight">{stats.totalBoxesVolume}</span>
          <span className="text-xs font-semibold text-text-muted">hộp ({stats.totalSqmVolume.toFixed(0)} m²)</span>
        </div>
        <div className="mt-2.5 pt-2 border-t border-border-divider/50 text-[11px] text-text-muted truncate">
          Luân chuyển điều phối liên chi nhánh
        </div>
      </div>
    </div>
  );
});

TransfersKpiStrip.displayName = 'TransfersKpiStrip';
