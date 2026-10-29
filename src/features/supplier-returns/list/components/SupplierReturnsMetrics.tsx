import React from 'react';
import {
  AlertOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DollarOutlined,
  SyncOutlined,
  WarningOutlined,
} from '@ant-design/icons';

export interface SupplierReturnStats {
  pendingCount: number;
  pendingValue: number;
  highDefectCount: number;
  totalValue: number;
  debtDeductedValue: number;
  debtDeductedCount: number;
  exchangeCount: number;
  approvedCount: number;
  rejectedCount: number;
}

interface SupplierReturnsMetricsProps {
  stats: SupplierReturnStats;
  activeTab: string;
  onTabChange: (tab: string) => void;
  onSetHighDefectOnly: (value: boolean) => void;
  formatVND: (num: number) => string;
}

export const SupplierReturnsMetrics: React.FC<SupplierReturnsMetricsProps> = React.memo(
  ({ stats, activeTab, onTabChange, onSetHighDefectOnly, formatVND }) => {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 sm:gap-4">
        {/* Card 1: Chờ Duyệt */}
        <div
          onClick={() => onTabChange('pending')}
          className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
            activeTab === 'pending'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Phiếu Chờ Duyệt
            </span>
            <span className="rounded-full bg-brand-light p-1.5 text-brand">
              <ClockCircleOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-[26px] font-black text-brand tracking-tight">
              {stats.pendingCount}
            </span>
            <span className="text-xs font-semibold text-text-muted">phiếu</span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-border-divider/50 flex items-center justify-between text-[11px]">
            <span className="text-text-muted">Giá trị chờ cấn trừ:</span>
            <span className="font-bold text-brand font-mono">{formatVND(stats.pendingValue)}</span>
          </div>
        </div>

        {/* Card 2: Cảnh Báo Lỗi NCC > 2.0% */}
        <div
          onClick={() => {
            onTabChange('high_defect');
            onSetHighDefectOnly(true);
          }}
          className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
            activeTab === 'high_defect'
              ? 'border-status-error bg-red-50/40 ring-1 ring-status-error'
              : 'border-border-divider bg-white hover:border-status-error/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-status-error uppercase tracking-wider flex items-center gap-1">
              <WarningOutlined /> Cảnh Báo Lỗi &gt; 2%
            </span>
            <span className="rounded-full bg-status-error/10 p-1.5 text-status-error">
              <AlertOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-[26px] font-black text-status-error tracking-tight">
              {stats.highDefectCount}
            </span>
            <span className="text-xs font-semibold text-text-muted">nhà máy</span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-status-error/20 text-[11px] text-text-muted truncate">
            Vượt ngưỡng dung sai &bull; Áp phạt 5%
          </div>
        </div>

        {/* Card 3: Tổng Giá Trị Hàng Trả */}
        <div
          onClick={() => onTabChange('all')}
          className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
            activeTab === 'all'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Tổng Giá Trị Trả
            </span>
            <span className="rounded-full bg-brand-light p-1.5 text-brand">
              <DollarOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-xl sm:text-[22px] font-black text-text-main font-mono tracking-tight">
              {formatVND(stats.totalValue)}
            </span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-border-divider/50 text-[11px] text-text-muted truncate">
            Lũy kế các đợt kiểm định KCS
          </div>
        </div>

        {/* Card 4: Đã Cấn Trừ Công Nợ */}
        <div
          onClick={() => onTabChange('debt_deduction')}
          className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
            activeTab === 'debt_deduction'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Đã Cấn Trừ Công Nợ
            </span>
            <span className="rounded-full bg-brand-light p-1.5 text-brand">
              <CheckCircleOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-xl sm:text-[22px] font-black text-brand font-mono tracking-tight">
              {formatVND(stats.debtDeductedValue)}
            </span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-border-divider/50 text-[11px] text-text-muted truncate">
            {stats.debtDeductedCount} phiếu đã giảm trừ sổ cái
          </div>
        </div>

        {/* Card 5: Chờ Đổi Lô Hàng Bù */}
        <div
          onClick={() => onTabChange('exchange')}
          className={`cursor-pointer rounded-xl border p-4 sm:p-4.5 shadow-xs transition-all flex flex-col justify-between ${
            activeTab === 'exchange'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white hover:border-brand/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Chờ Đổi Lô Mới
            </span>
            <span className="rounded-full bg-brand-light p-1.5 text-brand">
              <SyncOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-[26px] font-black text-brand tracking-tight">
              {stats.exchangeCount}
            </span>
            <span className="text-xs font-semibold text-text-muted">lô gạch bù</span>
          </div>
          <div className="mt-2.5 pt-2 border-t border-border-divider/50 text-[11px] text-text-muted truncate">
            Nhà máy cam kết chuyến xe tới
          </div>
        </div>
      </div>
    );
  },
);

SupplierReturnsMetrics.displayName = 'SupplierReturnsMetrics';
