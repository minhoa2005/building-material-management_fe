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
            ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
            : 'border-border-divider bg-white hover:border-border-brand/40'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
            Tổng Số Lượng Lỗi
          </span>
          <span className="rounded-full bg-status-error/10 p-1.5 text-status-error">
            <AppstoreOutlined className="text-xs" />
          </span>
        </div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="text-2xl font-black text-status-error font-mono">
            {stats.totalBoxes}
          </span>
          <span className="text-xs text-text-muted font-medium">hộp</span>
          <span className="text-xs font-mono font-bold text-text-main">
            ({stats.totalSqm.toFixed(2)} m²)
          </span>
        </div>
        <div className="text-[11px] text-text-muted mt-1">
          Tổng cộng {stats.totalCount} vụ phát sinh lỗi
        </div>
      </div>

      {/* 2. Tổng Giá Trị Tổn Thất */}
      <div className="rounded-xl border border-border-divider bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
            Tổn Thất Ước Tính
          </span>
          <span className="rounded-full bg-brand-light p-1.5 text-brand">
            <DollarOutlined className="text-xs" />
          </span>
        </div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="text-2xl font-black text-brand font-mono">
            {formatVND(stats.totalLossValue)}
          </span>
        </div>
        <div className="text-[11px] text-text-muted mt-1">
          Theo đơn giá xuất nhập kho tham chiếu
        </div>
      </div>

      {/* 3. Số Vụ Chưa Xử Lý */}
      <div
        onClick={() => onSelectTab(stats.pendingCount > 0 ? 'pending' : 'processing')}
        className={`cursor-pointer rounded-xl border p-4 shadow-xs transition-all ${
          activeTab === 'pending' || activeTab === 'processing'
            ? 'border-status-error bg-status-error/5 ring-1 ring-status-error'
            : 'border-border-divider bg-white hover:border-status-error/40'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
            Số Vụ Chưa Xử Lý
          </span>
          <span className="rounded-full bg-status-error/10 p-1.5 text-status-error">
            <AlertOutlined className="text-xs" />
          </span>
        </div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="text-2xl font-black text-status-error font-mono">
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
            ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
            : 'border-border-divider bg-white hover:border-brand/40'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
            Đã Xử Lý Xong
          </span>
          <span className="rounded-full bg-bg-neutral p-1.5 text-text-secondary">
            <CheckCircleOutlined className="text-xs" />
          </span>
        </div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="text-2xl font-black text-text-main font-mono">
            {stats.resolvedCount}
          </span>
          <span className="text-xs text-text-muted font-medium">hồ sơ</span>
        </div>
        <div className="text-[11px] text-text-muted mt-1">
          Đã đổi trả NCC hoặc duyệt xuất huỷ
        </div>
      </div>
    </div>
  );
};

