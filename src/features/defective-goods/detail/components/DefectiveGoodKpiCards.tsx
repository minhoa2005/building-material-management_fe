import React from 'react';
import {
  AlertOutlined,
  AppstoreOutlined,
  DollarOutlined,
  EnvironmentOutlined,
} from '@ant-design/icons';
import type { DefectiveGood } from '@features/defective-goods/defectiveGoodTypes';
import { getDefectTypeLabel, renderSeverityTag } from './defectiveBadges';

const formatVND = (num: number): string => {
  return new Intl.NumberFormat('vi-VN').format(Math.round(num)) + ' đ';
};

export interface DefectiveGoodKpiCardsProps {
  item: DefectiveGood;
}

export const DefectiveGoodKpiCards: React.FC<DefectiveGoodKpiCardsProps> = ({ item }) => {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Số Lượng Hỏng */}
      <div className="rounded-xl border border-border-divider bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-text-muted uppercase">
            Số Lượng Lỗi
          </span>
          <span className="rounded-full bg-status-error/10 p-1.5 text-status-error">
            <AppstoreOutlined className="text-xs" />
          </span>
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-2xl font-black text-status-error font-mono">
            {item.boxes}
          </span>
          <span className="text-xs text-text-muted">hộp</span>
          <span className="text-xs font-mono font-bold text-text-main">
            ({item.sqm.toFixed(2)} m²)
          </span>
        </div>
        <div className="text-[11px] text-text-muted mt-1">
          {item.loosePieces ? `+ ${item.loosePieces} viên lẻ` : 'Nguyên kiện kiểm định'}
        </div>
      </div>

      {/* 2. Giá Trị Tổn Thất */}
      <div className="rounded-xl border border-border-divider bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-text-muted uppercase">
            Tổn Thất Ước Tính
          </span>
          <span className="rounded-full bg-brand-light p-1.5 text-brand">
            <DollarOutlined className="text-xs" />
          </span>
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-2xl font-black text-brand font-mono">
            {formatVND(item.estimatedLossValue)}
          </span>
        </div>
        <div className="text-[11px] text-text-muted mt-1">
          Đơn giá tham chiếu: {formatVND(item.unitPrice)}/m²
        </div>
      </div>

      {/* 3. Dạng Lỗi & Mức Độ */}
      <div className="rounded-xl border border-border-divider bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-text-muted uppercase">
            Loại Khuyết Tật
          </span>
          <span className="rounded-full bg-amber-500/10 p-1.5 text-amber-600">
            <AlertOutlined className="text-xs" />
          </span>
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-1 flex-wrap">
          <span className="text-sm font-bold text-text-main truncate">
            {getDefectTypeLabel(item.defectType)}
          </span>
          {renderSeverityTag(item.defectSeverity)}
        </div>
        <div className="text-[11px] text-text-muted mt-1 truncate">
          Phát hiện: {item.detectedAt}
        </div>
      </div>

      {/* 4. Vị Trí Lưu Trữ Hiện Tại */}
      <div className="rounded-xl border border-border-divider bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-text-muted uppercase">
            Vị Trí Lưu Kho
          </span>
          <span className="rounded-full bg-bg-neutral p-1.5 text-text-main">
            <EnvironmentOutlined className="text-xs" />
          </span>
        </div>
        <div className="mt-1 flex items-baseline gap-1.5">
          <span className="text-lg font-black text-brand font-mono">
            {item.locationCode}
          </span>
        </div>
        <div className="text-[11px] text-text-secondary mt-1 truncate" title={item.locationName}>
          {item.locationName}
        </div>
      </div>
    </div>
  );
};

