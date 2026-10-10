import React from 'react';
import {
  AuditOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DollarOutlined,
  WarningOutlined,
} from '@ant-design/icons';

interface StocktakesKpiStats {
  totalAudits: number;
  inProgressCount: number;
  completedCount: number;
  draftCount: number;
  discrepancyCount: number;
  totalEstValue: number;
  totalDiffValue: number;
  avgAccuracy: string;
  totalLinesCount: number;
}

interface StocktakesKpiStripProps {
  stats: StocktakesKpiStats;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  formatVND: (num: number) => string;
}

export const StocktakesKpiStrip: React.FC<StocktakesKpiStripProps> = React.memo(({
  stats,
  activeTab,
  setActiveTab,
  formatVND,
}) => {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 sm:gap-4">
      {/* Card 1: Tổng đợt */}
      <div
        onClick={() => setActiveTab('all')}
        className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-brand ${
          activeTab === 'all'
            ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
            : 'border-border-divider bg-white'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
            Tổng Đợt Kiểm Kê
          </span>
          <span className="rounded-full bg-brand-light p-2 text-brand">
            <AuditOutlined className="text-sm" />
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-2xl font-black text-brand">{stats.totalAudits}</span>
          <span className="text-xs text-text-muted">đợt tổ chức</span>
        </div>
        <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-text-muted">
          Toàn bộ 4 chi nhánh & kho tổng
        </div>
      </div>

      {/* Card 2: Đang đếm */}
      <div
        onClick={() => setActiveTab('in_progress')}
        className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-brand ${
          activeTab === 'in_progress'
            ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
            : 'border-border-divider bg-white'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-brand uppercase tracking-wider">
            Đang Kiểm Đếm
          </span>
          <span className="rounded-full bg-brand-light p-2 text-brand">
            <ClockCircleOutlined className="text-sm" />
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-2xl font-black text-brand">{stats.inProgressCount}</span>
          <span className="text-xs text-text-muted">kho đang khóa cut-off</span>
        </div>
        <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-text-muted">
          Đếm 2 lần chéo độc lập
        </div>
      </div>

      {/* Card 3: Chênh lệch cần xử lý (Single status accent) */}
      <div
        onClick={() => setActiveTab('discrepancy')}
        className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-status-error ${
          activeTab === 'discrepancy'
            ? 'border-status-error bg-status-error/5 ring-1 ring-status-error'
            : 'border-border-divider bg-white'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-status-error uppercase tracking-wider">
            Lệch Cần Xử Lý
          </span>
          <span className="rounded-full bg-status-error/10 p-2 text-status-error">
            <WarningOutlined className="text-sm" />
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-2xl font-black text-status-error">{stats.discrepancyCount}</span>
          <span className="text-xs text-status-error font-semibold">đợt lệch tồn</span>
        </div>
        <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-status-error font-medium truncate">
          Tổn thất: {formatVND(stats.totalDiffValue)}
        </div>
      </div>

      {/* Card 4: Tỷ lệ chuẩn xác TB */}
      <div
        onClick={() => setActiveTab('completed')}
        className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-brand ${
          activeTab === 'completed'
            ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
            : 'border-border-divider bg-white'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
            Độ Chuẩn Xác TB
          </span>
          <span className="rounded-full bg-brand-light p-2 text-brand">
            <CheckCircleOutlined className="text-sm" />
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-2xl font-black text-brand">{stats.avgAccuracy}%</span>
          <span className="text-xs text-text-muted">trung bình</span>
        </div>
        <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-text-muted">
          Đạt định mức ngành gạch ≤ 1.5%
        </div>
      </div>

      {/* Card 5: Tổng giá trị hàng kiểm kê */}
      <div
        onClick={() => setActiveTab('all')}
        className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-brand ${
          activeTab === 'all'
            ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
            : 'border-border-divider bg-white'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
            Tổng Giá Trị Hàng Hóa
          </span>
          <span className="rounded-full bg-brand-light p-2 text-brand">
            <DollarOutlined className="text-sm" />
          </span>
        </div>
        <div className="mt-2.5">
          <span className="text-xl sm:text-2xl font-black text-text-main font-mono">
            {formatVND(stats.totalEstValue)}
          </span>
        </div>
        <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-text-muted">
          {stats.totalLinesCount} dòng gạch ốp lát
        </div>
      </div>
    </div>
  );
});

StocktakesKpiStrip.displayName = 'StocktakesKpiStrip';
