import React from 'react';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  FileTextOutlined,
  InboxOutlined,
} from '@ant-design/icons';

export interface ReplenishmentStats {
  totalCount: number;
  submittedCount?: number;
  approvedCount?: number;
  revisionCount?: number;
  rejectedCount?: number;
  draftCount?: number;
  // Legacy fields for backward-compat
  pendingCount?: number;
  pendingItemsCount?: number;
  pendingBudget?: number;
  urgentCount?: number;
  urgentItemsCount?: number;
  overdueCount?: number;
  totalBudget?: number;
}

interface ReplenishmentMetricCardsProps {
  stats: ReplenishmentStats;
  activeTab: string;
  onSelectTab: (tab: string) => void;
  formatVND?: (num: number) => string;
}

export const ReplenishmentMetricCards: React.FC<ReplenishmentMetricCardsProps> = React.memo(
  ({ stats, activeTab, onSelectTab }) => {
    const submitted = stats.submittedCount ?? stats.pendingCount ?? 0;
    const approved = stats.approvedCount ?? 0;
    const revision = stats.revisionCount ?? 0;
    const draft = stats.draftCount ?? 0;
    const total = stats.totalCount ?? 0;

    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {/* Card 1: Chờ duyệt */}
        <div
          onClick={() => onSelectTab('submitted')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            activeTab === 'submitted' || activeTab === 'pending'
              ? 'border-brand bg-white ring-2 ring-brand/20'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
              Chờ phê duyệt
            </span>
            <ClockCircleOutlined className="text-blue-500 text-sm" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{submitted}</span>
            <span className="text-xs text-text-muted">yêu cầu</span>
          </div>
          <div className="mt-1 text-[11px] text-text-secondary truncate">
            Cần chủ cửa hàng xem xét
          </div>
        </div>

        {/* Card 2: Đã phê duyệt */}
        <div
          onClick={() => onSelectTab('approved')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            activeTab === 'approved'
              ? 'border-emerald-500 bg-white ring-2 ring-emerald-500/20'
              : 'border-border-divider bg-white hover:border-emerald-500/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider flex items-center gap-1">
              <CheckCircleOutlined /> Đã phê duyệt
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-600">{approved}</span>
            <span className="text-xs text-text-muted">yêu cầu</span>
          </div>
          <div className="mt-1 text-[11px] text-text-secondary truncate">
            Sẵn sàng lập đơn mua PO
          </div>
        </div>

        {/* Card 3: Yêu cầu sửa đổi */}
        <div
          onClick={() => onSelectTab('revision_required')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            activeTab === 'revision_required'
              ? 'border-amber-500 bg-white ring-2 ring-amber-500/20'
              : 'border-border-divider bg-white hover:border-amber-500/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider flex items-center gap-1">
              <ExclamationCircleOutlined /> Yêu cầu sửa
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-amber-600">{revision}</span>
            <span className="text-xs text-text-muted">yêu cầu</span>
          </div>
          <div className="mt-1 text-[11px] text-text-secondary truncate">
            Người lập cần hiệu chỉnh
          </div>
        </div>

        {/* Card 4: Bản nháp */}
        <div
          onClick={() => onSelectTab('draft')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            activeTab === 'draft'
              ? 'border-gray-500 bg-white ring-2 ring-gray-500/20'
              : 'border-border-divider bg-white hover:border-gray-400'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider flex items-center gap-1">
              <FileTextOutlined /> Bản nháp
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-gray-700">{draft}</span>
            <span className="text-xs text-text-muted">yêu cầu</span>
          </div>
          <div className="mt-1 text-[11px] text-text-secondary truncate">
            Chưa gửi phê duyệt
          </div>
        </div>

        {/* Card 5: Tổng số yêu cầu */}
        <div
          onClick={() => onSelectTab('all')}
          className={`cursor-pointer rounded-xl border p-3.5 shadow-xs transition-all ${
            activeTab === 'all'
              ? 'border-brand bg-white ring-2 ring-brand/20'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
              Tổng số yêu cầu
            </span>
            <InboxOutlined className="text-brand text-sm" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-text-main">{total}</span>
            <span className="text-xs text-text-muted">chứng từ</span>
          </div>
          <div className="mt-1 text-[11px] text-text-muted truncate">
            Toàn bộ trong phạm vi xem
          </div>
        </div>
      </div>
    );
  },
);

ReplenishmentMetricCards.displayName = 'ReplenishmentMetricCards';
