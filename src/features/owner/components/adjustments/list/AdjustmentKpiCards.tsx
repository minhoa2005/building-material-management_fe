import React from 'react';
import {
  AppstoreOutlined,
  AuditOutlined,
  BarChartOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  DownOutlined,
  PieChartOutlined,
  SafetyCertificateOutlined,
  ShopOutlined,
  SwapOutlined,
  UpOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Button } from '@shared/ui';
import { type AdjustmentsStats, formatVND } from '../types';

export interface AdjustmentKpiCardsProps {
  stats: AdjustmentsStats;
  activeTab: string;
  onSelectTab: (tabKey: string) => void;
  showAnalytics: boolean;
  onToggleAnalytics: () => void;
}

export const AdjustmentKpiCards: React.FC<AdjustmentKpiCardsProps> = ({
  stats,
  activeTab,
  onSelectTab,
  showAnalytics,
  onToggleAnalytics,
}) => {
  return (
    <div className="space-y-4">
      {/* 5 KPI Metric Cards Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {/* Card 1: Pending Count */}
        <div
          onClick={() => onSelectTab('pending')}
          className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-brand ${
            activeTab === 'pending'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-brand uppercase tracking-wider">
              Chờ Duyệt Cân Đối
            </span>
            <span className="rounded-full bg-brand-light p-2 text-brand">
              <ClockCircleOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.pendingCount}</span>
            <span className="text-xs text-text-muted">phiếu phát sinh</span>
          </div>
          <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-text-muted truncate">
            Cần Store Owner chọn TK chi phí
          </div>
        </div>

        {/* Card 2: Pending Loss Value */}
        <div
          onClick={() => onSelectTab('loss_only')}
          className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-status-error ${
            activeTab === 'loss_only'
              ? 'border-status-error bg-status-error/5 ring-1 ring-status-error'
              : 'border-border-divider bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-status-error uppercase tracking-wider">
              Giảm Tồn Chờ Duyệt
            </span>
            <span className="rounded-full bg-status-error/10 p-2 text-status-error">
              <WarningOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-lg sm:text-xl font-black text-status-error font-mono">
              {formatVND(stats.pendingLossValue)}
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-status-error truncate font-medium">
            Ảnh hưởng trực tiếp kết quả KD
          </div>
        </div>

        {/* Card 3: Net Area Impact */}
        <div
          onClick={() => onSelectTab('all')}
          className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-brand ${
            activeTab === 'all'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Tác Động m² Ròng
            </span>
            <span className="rounded-full bg-brand-light p-2 text-brand">
              <SwapOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-text-main font-mono">
              {stats.pendingNetSqm > 0 ? `+${stats.pendingNetSqm.toFixed(2)}` : stats.pendingNetSqm.toFixed(2)}
            </span>
            <span className="text-xs text-text-muted">m² quy đổi</span>
          </div>
          <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-text-muted truncate">
            Quy chuẩn theo diện tích lát nền
          </div>
        </div>

        {/* Card 4: Applied Count */}
        <div
          onClick={() => onSelectTab('applied')}
          className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-brand ${
            activeTab === 'applied'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Đã Vào Thẻ Kho
            </span>
            <span className="rounded-full bg-brand-light p-2 text-brand">
              <CheckCircleOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-brand">{stats.appliedCount}</span>
            <span className="text-xs text-text-muted">phiếu hoàn tất</span>
          </div>
          <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-text-muted truncate">
            Đã đồng bộ sang sổ cái kế toán
          </div>
        </div>

        {/* Card 5: Sources Breakdown */}
        <div
          onClick={() => onSelectTab('stocktake_source')}
          className={`cursor-pointer rounded-xl border p-4 shadow-2xs transition-all hover:border-brand ${
            activeTab === 'stocktake_source' || activeTab === 'transfer_source'
              ? 'border-brand bg-brand-light/30 ring-1 ring-brand'
              : 'border-border-divider bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
              Nguồn Phát Sinh
            </span>
            <span className="rounded-full bg-brand-light p-2 text-brand">
              <AuditOutlined className="text-sm" />
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-lg sm:text-xl font-black text-text-main">
              {stats.stocktakeSourceCount} <span className="text-xs font-normal text-text-muted">KK</span> • {stats.transferSourceCount} <span className="text-xs font-normal text-text-muted">CK</span>
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-border-divider/60 text-[11px] text-text-muted truncate">
            Từ đợt kiểm kê & chuyển kho
          </div>
        </div>
      </div>

      {/* Analytics Breakdown Toggle & Panel */}
      <div className="space-y-3">
        <div className="flex justify-between items-center">
          <Button
            variant="ghost"
            size="sm"
            onClick={onToggleAnalytics}
            className="text-xs font-semibold text-brand flex items-center gap-1.5 !px-2"
          >
            <BarChartOutlined />
            {showAnalytics ? 'Thu gọn phân tích nguyên nhân hao hụt' : 'Xem phân tích nguyên nhân & phân bổ hao hụt'}
            {showAnalytics ? <UpOutlined className="text-[10px]" /> : <DownOutlined className="text-[10px]" />}
          </Button>

          <span className="text-[11px] text-text-muted">
            Tỷ lệ hao hụt trung bình toàn hệ thống: <strong className="text-brand font-bold font-mono">0.28%</strong> (Định mức cho phép: 1.5%)
          </span>
        </div>

        {showAnalytics && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 bg-bg-neutral/40 p-4 rounded-xl border border-border-divider">
            {/* Analytics 1: Nguyên nhân */}
            <div className="p-3 bg-white rounded-lg border border-border-divider space-y-2">
              <span className="text-xs font-bold text-text-main uppercase flex items-center gap-1.5">
                <PieChartOutlined className="text-brand text-xs" />
                Cơ Cấu Nguyên Nhân Hao Hụt
              </span>
              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between items-center">
                  <span className="text-text-muted">Vỡ do xe nâng xếp hàng:</span>
                  <strong className="text-status-error font-mono">{formatVND(stats.forkliftLoss)}</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-text-muted">Ẩm mốc dột mái / Chân tường:</span>
                  <strong className="text-status-error font-mono">{formatVND(stats.moistureLoss)}</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-text-muted">Sự cố xe tải trung chuyển:</span>
                  <strong className="text-text-main font-mono">{formatVND(stats.transitLoss)}</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-text-muted">Hao hụt tự nhiên định mức:</span>
                  <strong className="text-text-secondary font-mono">{formatVND(stats.toleranceLoss)}</strong>
                </div>
              </div>
            </div>

            {/* Analytics 2: Phân bổ theo kho */}
            <div className="p-3 bg-white rounded-lg border border-border-divider space-y-2">
              <span className="text-xs font-bold text-text-main uppercase flex items-center gap-1.5">
                <ShopOutlined className="text-brand text-xs" />
                Phân Bổ Hao Hụt Theo Kho
              </span>
              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between items-center">
                  <span className="text-text-muted">Kho Hà Nội (Kho Tổng):</span>
                  <strong className="text-brand font-mono">4.742.400 đ (58%)</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-text-muted">Kho Đông Anh:</span>
                  <strong className="text-brand font-mono">1.881.600 đ (23%)</strong>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-text-muted">Kho Long Biên:</span>
                  <strong className="text-brand font-mono">1.356.000 đ (19%)</strong>
                </div>
              </div>
            </div>

            {/* Analytics 3: Top SKU rủi ro */}
            <div className="p-3 bg-white rounded-lg border border-border-divider space-y-2">
              <span className="text-xs font-bold text-text-main uppercase flex items-center gap-1.5">
                <AppstoreOutlined className="text-brand text-xs" />
                Mặt Hàng Lệch Nhiều Nhất
              </span>
              <div className="space-y-1.5 text-[11px]">
                <div>
                  <div className="font-semibold text-text-main truncate">GK-PRI-8080-A1 (Prime 80x80)</div>
                  <div className="text-[10px] text-text-muted flex justify-between">
                    <span>Lệch -6 hộp (-11.52 m²)</span>
                    <span className="text-status-error font-mono font-bold">-2.822.400 đ</span>
                  </div>
                </div>
                <div>
                  <div className="font-semibold text-text-main truncate">GK-CAT-6012-P03 (Catalan 60x120)</div>
                  <div className="text-[10px] text-text-muted flex justify-between">
                    <span>Lệch -5 hộp (-7.2 m²)</span>
                    <span className="text-status-error font-mono font-bold">-1.920.000 đ</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Analytics 4: Thẩm định định mức */}
            <div className="p-3 bg-white rounded-lg border border-border-divider space-y-1.5 text-xs">
              <span className="text-xs font-bold text-text-main uppercase flex items-center gap-1.5">
                <SafetyCertificateOutlined className="text-brand text-xs" />
                Đánh Giá An Toàn Tồn Kho
              </span>
              <p className="text-[11px] text-text-secondary leading-relaxed">
                Toàn bộ các phiếu giảm tồn hiện tại đều có căn cứ biên bản kiểm kê hoặc sự cố vận tải. Tỷ lệ hao hụt nằm trong hạn mức trích lập dự phòng của Store Owner.
              </p>
              <div className="pt-1 text-[11px] text-brand font-bold flex items-center gap-1">
                <CheckCircleOutlined /> Được phép hạch toán TK 632 / TK 811
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
