import React from 'react';
import {
  AppstoreOutlined,
  CheckCircleOutlined,
  DashboardOutlined,
  InboxOutlined,
  SafetyCertificateOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Card, Tag, Tooltip, Typography } from '@shared/ui';
import type { InventoryBalance } from '@features/inventory/inventoryTypes';
import type { WarehouseLocation } from '@features/warehouses/types';

const { Text } = Typography;

export interface LocationDetailOverviewCardProps {
  location: WarehouseLocation;
  balances: InventoryBalance[];
}

export const LocationDetailOverviewCard: React.FC<LocationDetailOverviewCardProps> = ({
  location,
  balances,
}) => {
  // Aggregate stock statistics from actual balances at this location
  const actualBoxes = balances.reduce((sum, b) => sum + b.boxes, 0);
  const actualSqm = balances.reduce((sum, b) => sum + b.sqm, 0);

  // If balances are empty, fallback to location's own cache fields
  const displayBoxes = actualBoxes > 0 ? actualBoxes : location.currentBoxes;
  const displaySqm = actualSqm > 0 ? actualSqm : location.currentSqm;

  // Breakdown by status
  const availableBoxes = balances
    .filter((b) => b.status === 'available')
    .reduce((sum, b) => sum + b.boxes, 0);
  const reservedBoxes = balances
    .filter((b) => b.status === 'reserved')
    .reduce((sum, b) => sum + b.boxes, 0);
  const damagedBoxes = balances
    .filter((b) => b.status === 'damaged')
    .reduce((sum, b) => sum + b.boxes, 0);

  // Unique SKUs & Lots
  const uniqueSkus = new Set(balances.map((b) => b.productSku)).size;
  const uniqueLots = new Set(balances.map((b) => b.lotNumber)).size;

  // Weight calculations: ceramic tiles average ~25kg per box (1.44m2 80x80 or 60x60)
  const estimatedWeightKg = Math.round(displayBoxes * 24.5);
  const remainingWeightKg = Math.max(0, location.maxWeightKg - estimatedWeightKg);
  const weightPercent = location.maxWeightKg > 0
    ? Math.min(100, Math.round((estimatedWeightKg / location.maxWeightKg) * 100))
    : 0;

  const isWeightOverload = estimatedWeightKg > location.maxWeightKg;
  const isWeightNearMax = !isWeightOverload && weightPercent >= 85;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {/* 1. Sức Chứa & Mức Độ Lấp Đầy */}
      <Card className="shadow-sm border border-border-card rounded-lg">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-text-muted">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Sức Chứa & Lấp Đầy
            </span>
            <InboxOutlined className="text-lg text-brand-primary" />
          </div>

          <div className="flex items-baseline justify-between mt-1">
            <div className="text-2xl font-bold text-text-main">
              {location.fillPercent}%
            </div>
            <Text className="text-xs text-text-muted">
              {location.capacityPallets} Pallet thiết kế
            </Text>
          </div>

          {/* Progress bar */}
          <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden my-1">
            <div
              className={`h-full transition-all duration-300 ${
                location.fillPercent >= 90
                  ? 'bg-amber-500'
                  : location.fillPercent >= 100
                    ? 'bg-rose-500'
                    : 'bg-brand-primary'
              }`}
              style={{ width: `${Math.min(100, location.fillPercent)}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-xs text-text-muted pt-1 border-t border-border-divider">
            <span>Đang chứa:</span>
            <strong className="text-text-main">
              {displayBoxes.toLocaleString('vi-VN')} hộp (~{displaySqm.toFixed(1)} m²)
            </strong>
          </div>
        </div>
      </Card>

      {/* 2. Tải Trọng Vị Trí */}
      <Card className="shadow-sm border border-border-card rounded-lg">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-text-muted">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Tải Trọng Vị Trí (kg)
            </span>
            <DashboardOutlined className="text-lg text-brand-primary" />
          </div>

          <div className="flex items-baseline justify-between mt-1">
            <div className="text-2xl font-bold text-text-main">
              {remainingWeightKg.toLocaleString('vi-VN')} <span className="text-sm font-normal text-text-muted">kg còn lại</span>
            </div>
            {isWeightOverload ? (
              <Tag color="error" className="font-semibold text-[11px] m-0">
                Quá tải
              </Tag>
            ) : isWeightNearMax ? (
              <Tag color="warning" className="font-semibold text-[11px] m-0">
                Sắp đầy
              </Tag>
            ) : (
              <Tag color="success" className="font-semibold text-[11px] m-0">
                An toàn
              </Tag>
            )}
          </div>

          {/* Weight progress bar */}
          <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden my-1">
            <div
              className={`h-full transition-all duration-300 ${
                isWeightOverload
                  ? 'bg-rose-600'
                  : isWeightNearMax
                    ? 'bg-amber-500'
                    : 'bg-emerald-600'
              }`}
              style={{ width: `${weightPercent}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-xs text-text-muted pt-1 border-t border-border-divider">
            <span>Tối đa thiết kế:</span>
            <strong className="text-text-main">
              {location.maxWeightKg.toLocaleString('vi-VN')} kg (~{estimatedWeightKg.toLocaleString('vi-VN')} kg hàng)
            </strong>
          </div>
        </div>
      </Card>

      {/* 3. Quy Định Lưu Kho (Trộn SP / Trộn Lô) */}
      <Card className="shadow-sm border border-border-card rounded-lg">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-text-muted">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Quy Tắc Xếp Dỡ & Trộn Lô
            </span>
            <SafetyCertificateOutlined className="text-lg text-brand-primary" />
          </div>

          <div className="space-y-1.5 mt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-text-muted">Trộn nhiều mã SP:</span>
              {location.allowMixProducts ? (
                <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                  <CheckCircleOutlined className="text-xs" /> Cho phép
                </span>
              ) : (
                <span className="text-text-muted font-medium">Chỉ 1 SP duy nhất</span>
              )}
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-text-muted">Trộn nhiều lô hàng:</span>
              {location.allowMixLots ? (
                <span className="text-amber-700 font-semibold inline-flex items-center gap-1">
                  <WarningOutlined className="text-xs" /> Cho phép trộn
                </span>
              ) : (
                <Tooltip title="Quy tắc bắt buộc kho gạch: Cấm trộn lô tại vị trí này để tránh nhầm lẫn tone màu và calibre khi xuất hàng.">
                  <span className="text-brand-primary font-bold inline-flex items-center gap-1 cursor-help">
                    <CheckCircleOutlined className="text-xs" /> Cấm trộn lô (Bảo toàn tone)
                  </span>
                </Tooltip>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-text-muted pt-2 border-t border-border-divider">
            <span>Thứ tự lấy hàng (Pick):</span>
            <strong className="text-text-main font-mono">
              Ưu tiên #{location.pickOrder}
            </strong>
          </div>
        </div>
      </Card>

      {/* 4. Tổng Quan Hàng Hoá Tại Vị Trí */}
      <Card className="shadow-sm border border-border-card rounded-lg">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-text-muted">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Mặt Hàng & Tình Trạng
            </span>
            <AppstoreOutlined className="text-lg text-brand-primary" />
          </div>

          <div className="flex items-baseline justify-between mt-1">
            <div className="text-2xl font-bold text-text-main">
              {uniqueSkus} <span className="text-sm font-normal text-text-muted">mã SP</span>
            </div>
            <span className="text-xs font-semibold text-brand-primary bg-indigo-50 px-2 py-0.5 rounded">
              {uniqueLots} lô sản xuất
            </span>
          </div>

          <div className="flex items-center justify-between text-xs pt-2 border-t border-border-divider">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="text-text-muted">Khả dụng:</span>
              <strong className="text-emerald-700">{availableBoxes}</strong>
            </div>

            {reservedBoxes > 0 && (
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                <span className="text-text-muted">Giữ:</span>
                <strong className="text-blue-700">{reservedBoxes}</strong>
              </div>
            )}

            {damagedBoxes > 0 && (
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                <span className="text-text-muted">Lỗi:</span>
                <strong className="text-rose-700">{damagedBoxes}</strong>
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
};


