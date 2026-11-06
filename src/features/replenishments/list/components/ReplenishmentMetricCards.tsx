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
          className={`cursor-pointer rounded-lg border p-3.5 transition-colors ${
            activeTab === 'submitted' || activeTab === 'pending'
              ? 'border-brand bg-slate-50/50'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Chờ phê duyệt
            </span>
            <ClockCircleOutlined className="text-blue-500 text-sm" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">{submitted}</span>
            <span className="text-xs text-slate-500">yêu cầu</span>
          </div>
        </div>

        {/* Card 2: Đã phê duyệt */}
        <div
          onClick={() => onSelectTab('approved')}
          className={`cursor-pointer rounded-lg border p-3.5 transition-colors ${
            activeTab === 'approved'
              ? 'border-emerald-600 bg-slate-50/50'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider flex items-center gap-1">
              <CheckCircleOutlined className="text-emerald-600" /> Đã phê duyệt
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">{approved}</span>
            <span className="text-xs text-slate-500">yêu cầu</span>
          </div>
        </div>

        {/* Card 3: Yêu cầu sửa đổi */}
        <div
          onClick={() => onSelectTab('revision_required')}
          className={`cursor-pointer rounded-lg border p-3.5 transition-colors ${
            activeTab === 'revision_required'
              ? 'border-amber-600 bg-slate-50/50'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider flex items-center gap-1">
              <ExclamationCircleOutlined className="text-amber-600" /> Yêu cầu sửa
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">{revision}</span>
            <span className="text-xs text-slate-500">yêu cầu</span>
          </div>
        </div>

        {/* Card 4: Bản nháp */}
        <div
          onClick={() => onSelectTab('draft')}
          className={`cursor-pointer rounded-lg border p-3.5 transition-colors ${
            activeTab === 'draft'
              ? 'border-slate-600 bg-slate-50/50'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider flex items-center gap-1">
              <FileTextOutlined className="text-slate-500" /> Bản nháp
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">{draft}</span>
            <span className="text-xs text-slate-500">yêu cầu</span>
          </div>
        </div>

        {/* Card 5: Tổng số yêu cầu */}
        <div
          onClick={() => onSelectTab('all')}
          className={`cursor-pointer rounded-lg border p-3.5 transition-colors ${
            activeTab === 'all'
              ? 'border-brand bg-slate-50/50'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Tổng số yêu cầu
            </span>
            <InboxOutlined className="text-slate-500 text-sm" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">{total}</span>
            <span className="text-xs text-slate-500">chứng từ</span>
          </div>
        </div>
      </div>
    );
  },
);

ReplenishmentMetricCards.displayName = 'ReplenishmentMetricCards';
