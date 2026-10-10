import React from 'react';
import {
  CheckCircleOutlined,
  DollarOutlined,
  ShopOutlined,
  ThunderboltOutlined,
  WarningOutlined,
} from '@ant-design/icons';

export interface ReplenishmentStats {
  totalCount: number;
  pendingCount: number;
  pendingItemsCount: number;
  pendingBudget: number;
  urgentCount: number;
  urgentItemsCount: number;
  overdueCount: number;
  approvedCount: number;
  rejectedCount: number;
  totalBudget: number;
}

interface ReplenishmentMetricCardsProps {
  stats: ReplenishmentStats;
  activeTab: string;
  onSelectTab: (tab: string) => void;
  formatVND: (num: number) => string;
}

export const ReplenishmentMetricCards: React.FC<ReplenishmentMetricCardsProps> = React.memo(
  ({ stats, activeTab, onSelectTab, formatVND }) => {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* Card 1: Chờ duyệt */}
        <div
          onClick={() => onSelectTab('pending')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            activeTab === 'pending'
              ? 'border-brand bg-white ring-2 ring-brand/20'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-text-muted uppercase">Yêu cầu chờ duyệt</span>
            <ShopOutlined className="text-brand text-sm" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.pendingCount}</span>
            <span className="text-xs text-text-muted">phiếu ({stats.pendingItemsCount} SKU)</span>
          </div>
          <div className="mt-1 text-[11px] text-text-secondary truncate">
            Dự toán: <strong className="text-brand font-mono">{formatVND(stats.pendingBudget)}</strong>
          </div>
        </div>

        {/* Card 2: Nguy cơ đứt hàng */}
        <div
          onClick={() => onSelectTab('urgent')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            activeTab === 'urgent'
              ? 'border-status-error bg-status-error/5 ring-2 ring-status-error/20'
              : 'border-border-divider bg-white hover:border-status-error/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-status-error uppercase flex items-center gap-1">
              <ThunderboltOutlined /> Cấp bách / Đứt hàng
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-status-error">{stats.urgentCount}</span>
            <span className="text-xs text-text-muted">phiếu ({stats.urgentItemsCount} SKU)</span>
          </div>
          <div className="mt-1 text-[11px] text-status-error font-medium truncate">
            Cạn tồn trong 4 - 7 ngày tới
          </div>
        </div>

        {/* Card 3: Cảnh báo quá hạn 48h */}
        <div
          onClick={() => onSelectTab('overdue')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            activeTab === 'overdue'
              ? 'border-status-error bg-status-error/5 ring-2 ring-status-error/20'
              : 'border-border-divider bg-white hover:border-status-error/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-status-error uppercase flex items-center gap-1">
              <WarningOutlined /> Quá hạn SLA 48h
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-status-error">{stats.overdueCount}</span>
            <span className="text-xs text-text-muted">phiếu tồn đọng</span>
          </div>
          <div className="mt-1 text-[11px] text-status-error font-medium">
            Cần phản hồi khẩn cấp
          </div>
        </div>

        {/* Card 4: Đã duyệt */}
        <div
          onClick={() => onSelectTab('approved')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            activeTab === 'approved'
              ? 'border-status-success bg-status-success/5 ring-2 ring-status-success/20'
              : 'border-border-divider bg-white hover:border-status-success/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-status-success uppercase flex items-center gap-1">
              <CheckCircleOutlined /> Đã phê duyệt
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-status-success">{stats.approvedCount}</span>
            <span className="text-xs text-text-muted">phiếu PO</span>
          </div>
          <div className="mt-1 text-[11px] text-text-secondary">
            Đã chuyển sang Kế toán
          </div>
        </div>

        {/* Card 5: Tổng ngân sách mua */}
        <div className="rounded-xl border border-border-divider bg-white p-3.5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-text-muted uppercase">Tổng ngân sách tháng</span>
            <DollarOutlined className="text-brand text-sm" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-black text-brand truncate">{formatVND(stats.totalBudget)}</span>
          </div>
          <div className="mt-1 text-[11px] text-text-muted">
            Tổng {stats.totalCount} yêu cầu phát sinh
          </div>
        </div>
      </div>
    );
  },
);

ReplenishmentMetricCards.displayName = 'ReplenishmentMetricCards';
