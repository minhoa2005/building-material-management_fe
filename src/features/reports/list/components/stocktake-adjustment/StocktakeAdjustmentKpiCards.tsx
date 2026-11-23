import React from 'react';
import {
  AuditOutlined,
  CheckCircleOutlined,
  DollarOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Card } from '@shared/ui';
import { formatCurrency, formatQuantity } from '@shared/lib/format';
import type { StocktakeAdjustmentMetrics } from './types';

export interface StocktakeAdjustmentKpiCardsProps {
  metrics: StocktakeAdjustmentMetrics;
}

export const StocktakeAdjustmentKpiCards: React.FC<StocktakeAdjustmentKpiCardsProps> = ({
  metrics,
}) => {
  const isHighAccuracy = metrics.avgAccuracyPercent >= 98;
  const isMediumAccuracy = metrics.avgAccuracyPercent >= 95 && metrics.avgAccuracyPercent < 98;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Tổng đợt kiểm kê */}
      <Card className="shadow-sm border border-slate-200">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Tổng đợt kiểm kê
            </div>
            <div className="text-2xl font-bold text-slate-800 mt-1">
              {metrics.totalStocktakes} <span className="text-sm font-normal text-slate-500">đợt</span>
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Quy mô kiểm đếm: <span className="font-semibold text-slate-700">{metrics.totalLinesCount}</span> dòng hàng
            </div>
          </div>
          <div className="w-11 h-11 rounded-lg bg-indigo-50 flex items-center justify-center text-[#11025e]">
            <AuditOutlined className="text-xl" />
          </div>
        </div>
      </Card>

      {/* 2. Tỉ lệ chính xác bình quân */}
      <Card className="shadow-sm border border-slate-200">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Tỉ lệ chính xác bình quân
            </div>
            <div
              className={`text-2xl font-bold mt-1 ${
                isHighAccuracy
                  ? 'text-emerald-600'
                  : isMediumAccuracy
                    ? 'text-amber-600'
                    : 'text-red-600'
              }`}
            >
              {metrics.avgAccuracyPercent}%
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Độ tin cậy sổ sách vs thực tế
            </div>
          </div>
          <div
            className={`w-11 h-11 rounded-lg flex items-center justify-center ${
              isHighAccuracy
                ? 'bg-emerald-50 text-emerald-600'
                : 'bg-amber-50 text-amber-600'
            }`}
          >
            <CheckCircleOutlined className="text-xl" />
          </div>
        </div>
      </Card>

      {/* 3. Tổng số dòng lệch */}
      <Card className="shadow-sm border border-slate-200">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Số dòng phát hiện lệch
            </div>
            <div className="text-2xl font-bold text-amber-600 mt-1">
              {metrics.totalDiscrepancyLinesCount} <span className="text-sm font-normal text-slate-500">dòng</span>
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Thừa: <span className="font-semibold text-blue-600">{formatQuantity(metrics.totalIncreaseBoxes, 'hộp', { signed: true })}</span> &bull; Thiếu: <span className="font-semibold text-red-600">{formatQuantity(-metrics.totalDecreaseBoxes, 'hộp')}</span>
            </div>
          </div>
          <div className="w-11 h-11 rounded-lg bg-amber-50 flex items-center justify-center text-amber-600">
            <WarningOutlined className="text-xl" />
          </div>
        </div>
      </Card>

      {/* 4. Giá trị ảnh hưởng điều chỉnh */}
      <Card className="shadow-sm border border-slate-200">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Chênh lệch giá trị ròng
            </div>
            <div
              className={`text-2xl font-bold mt-1 ${
                metrics.totalNetDiffValue < 0
                  ? 'text-red-600'
                  : metrics.totalNetDiffValue > 0
                    ? 'text-blue-600'
                    : 'text-slate-800'
              }`}
            >
              {formatCurrency(metrics.totalNetDiffValue)}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {metrics.totalNetDiffValue < 0
                ? 'Hao hụt giá trị tài sản kho'
                : metrics.totalNetDiffValue > 0
                  ? 'Dôi dư giá trị tài sản kho'
                  : 'Cân bằng tài chính'}
            </div>
          </div>
          <div className="w-11 h-11 rounded-lg bg-purple-50 flex items-center justify-center text-[#11025e]">
            <DollarOutlined className="text-xl" />
          </div>
        </div>
      </Card>
    </div>
  );
};
