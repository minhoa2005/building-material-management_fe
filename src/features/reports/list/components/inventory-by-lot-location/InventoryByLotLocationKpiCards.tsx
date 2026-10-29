import React from 'react';
import {
  AppstoreOutlined,
  ClockCircleOutlined,
  DatabaseOutlined,
  DollarOutlined,
} from '@ant-design/icons';
import { Card } from '@shared/ui';
import type { InventoryByLotLocationMetrics } from './types';

export interface InventoryByLotLocationKpiCardsProps {
  metrics: InventoryByLotLocationMetrics;
}

export const InventoryByLotLocationKpiCards: React.FC<InventoryByLotLocationKpiCardsProps> = ({
  metrics,
}) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Tổng tồn kho */}
      <Card className="shadow-sm border border-slate-200">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Tổng lượng tồn kho
            </div>
            <div className="text-2xl font-bold text-slate-800 mt-1">
              {metrics.totalBoxes.toLocaleString('vi-VN')} <span className="text-sm font-normal text-slate-500">hộp</span>
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Quy đổi: <span className="font-semibold text-slate-700">{metrics.totalSqm.toLocaleString('vi-VN')}</span> m²
            </div>
          </div>
          <div className="w-11 h-11 rounded-lg bg-indigo-50 flex items-center justify-center text-[#11025e]">
            <DatabaseOutlined className="text-xl" />
          </div>
        </div>
      </Card>

      {/* 2. Giá trị tồn kho */}
      <Card className="shadow-sm border border-slate-200">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Tổng giá trị tồn kho
            </div>
            <div className="text-2xl font-bold text-emerald-600 mt-1">
              {(metrics.totalValue / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} <span className="text-sm font-normal text-slate-500">tr đ</span>
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Khả dụng: <span className="font-semibold text-emerald-700">{(metrics.statusCounts.available.value / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}</span> tr đ
            </div>
          </div>
          <div className="w-11 h-11 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600">
            <DollarOutlined className="text-xl" />
          </div>
        </div>
      </Card>

      {/* 3. Phân bổ Lô & Vị trí */}
      <Card className="shadow-sm border border-slate-200">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Quy mô Lô &amp; Vị trí
            </div>
            <div className="text-2xl font-bold text-[#11025e] mt-1">
              {metrics.totalLotsCount} <span className="text-sm font-normal text-slate-500">lô</span>
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Lưu trữ tại: <span className="font-semibold text-slate-700">{metrics.totalLocationsCount}</span> vị trí kệ
            </div>
          </div>
          <div className="w-11 h-11 rounded-lg bg-purple-50 flex items-center justify-center text-[#11025e]">
            <AppstoreOutlined className="text-xl" />
          </div>
        </div>
      </Card>

      {/* 4. Cảnh báo Lô lẻ & Lưu kho lâu */}
      <Card className="shadow-sm border border-slate-200">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Lô lẻ &amp; Lưu kho &gt; 90 ngày
            </div>
            <div className="text-2xl font-bold text-amber-600 mt-1">
              {metrics.oddLotsCount} <span className="text-sm font-normal text-slate-500">lô lẻ</span>
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {metrics.agingOver90Count > 0 ? (
                <span className="text-amber-700 font-medium">
                  {metrics.agingOver90Count} dòng lưu kho &gt; 90 ngày
                </span>
              ) : (
                <span className="text-slate-500">Không có tồn kho đọng dài ngày</span>
              )}
            </div>
          </div>
          <div className="w-11 h-11 rounded-lg bg-amber-50 flex items-center justify-center text-amber-600">
            <ClockCircleOutlined className="text-xl" />
          </div>
        </div>
      </Card>
    </div>
  );
};
