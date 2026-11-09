import React from 'react';
import {
  AlertOutlined,
  AppstoreOutlined,
  CheckCircleOutlined,
  DollarOutlined,
} from '@ant-design/icons';
import type { DefectiveGoodStatus } from '@features/defective-goods/defectiveGoodTypes';

const formatVND = (num: number): string => {
  return new Intl.NumberFormat('vi-VN').format(Math.round(num)) + ' đ';
};

export interface DefectiveGoodsKpiStats {
  totalCount: number;
  totalBoxes: number;
  totalSqm: number;
  totalLossValue: number;
  unresolvedCount: number;
  pendingCount: number;
  processingCount: number;
  resolvedCount: number;
}

export interface DefectiveGoodsKpiStripProps {
  stats: DefectiveGoodsKpiStats;
  activeTab: 'all' | DefectiveGoodStatus;
  onSelectTab: (tab: 'all' | DefectiveGoodStatus) => void;
}

export const DefectiveGoodsKpiStrip: React.FC<DefectiveGoodsKpiStripProps> = ({
  stats,
  activeTab,
  onSelectTab,
}) => {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Tổng Số Lượng Lỗi */}
      <div
        onClick={() => onSelectTab('all')}
        className={`cursor-pointer rounded-xl border p-4 shadow-xs transition-all ${
          activeTab === 'all'
            ? 'border-slate-800 bg-slate-50/60 ring-1 ring-slate-800'
            : 'border-border-divider bg-white hover:border-slate-300'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
            Tổng Số Lượng Lỗi
          </span>
          <span className="rounded-full bg-slate-100 p-1.5 text-slate-700">
            <AppstoreOutlined className="text-xs" />
          </span>
        </div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="text-2xl font-black text-slate-900 font-mono">
            {stats.totalBoxes}
          </span>
          <span className="text-xs text-text-muted font-medium">hộp</span>
          <span className="text-xs font-mono font-bold text-text-main">
            ({stats.totalSqm.toFixed(2)} m²)
          </span>
        </div>
        <div className="text-[11px] text-text-muted mt-1">
          {stats.totalCount} vụ phát sinh
        </div>
      </div>

      {/* 2. Tổng Giá Trị Tổn Thất */}
      <div className="rounded-xl border border-border-divider bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
            Tổn Thất Ước Tính
          </span>
          <span className="rounded-full bg-slate-100 p-1.5 text-slate-700">
            <DollarOutlined className="text-xs" />
          </span>
        </div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="text-2xl font-black text-slate-900 font-mono">
            {formatVND(stats.totalLossValue)}
          </span>
        </div>
      </div>

      {/* 3. Số Vụ Chưa Xử Lý */}
      <div
        onClick={() => onSelectTab(stats.pendingCount > 0 ? 'pending' : 'processing')}
        className={`cursor-pointer rounded-xl border p-4 shadow-xs transition-all ${
          activeTab === 'pending' || activeTab === 'processing'
            ? 'border-slate-800 bg-slate-50/60 ring-1 ring-slate-800'
            : 'border-border-divider bg-white hover:border-slate-300'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
            Số Vụ Chưa Xử Lý
          </span>
          <span className="rounded-full bg-slate-100 p-1.5 text-slate-700">
            <AlertOutlined className="text-xs" />
          </span>
        </div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="text-2xl font-black text-slate-900 font-mono">
            {stats.unresolvedCount}
          </span>
          <span className="text-xs text-text-muted font-medium">vụ việc</span>
        </div>
        <div className="text-[11px] text-text-muted mt-1 flex items-center gap-2">
          <span>{stats.pendingCount} chờ xử lý</span>
          <span>•</span>
          <span>{stats.processingCount} đang giải quyết</span>
        </div>
      </div>

      {/* 4. Đã Giải Quyết */}
      <div
        onClick={() => onSelectTab('resolved')}
        className={`cursor-pointer rounded-xl border p-4 shadow-xs transition-all ${
          activeTab === 'resolved'
            ? 'border-slate-800 bg-slate-50/60 ring-1 ring-slate-800'
            : 'border-border-divider bg-white hover:border-slate-300'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
            Đã Xử Lý Xong
          </span>
          <span className="rounded-full bg-slate-100 p-1.5 text-slate-700">
            <CheckCircleOutlined className="text-xs" />
          </span>
        </div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="text-2xl font-black text-slate-900 font-mono">
            {stats.resolvedCount}
          </span>
          <span className="text-xs text-text-muted font-medium">hồ sơ</span>
        </div>
      </div>
    </div>
  );
};

