import {
  AccountBookOutlined,
  ArrowDownOutlined,
  ArrowUpOutlined,
  DatabaseOutlined,
  DollarCircleOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import type { FC } from 'react';

import { Card } from '@shared/ui';

import type { StockMovement } from '@features/inventory/movementTypes';
import { formatArea, formatBoxes, formatCurrency } from './movementBadges';

interface MovementKpiCardsProps {
  movement: StockMovement;
}

export const MovementKpiCards: FC<MovementKpiCardsProps> = ({ movement }) => {
  const isIncrease = movement.qtyInBoxes > 0;
  const isDecrease = movement.qtyOutBoxes > 0;

  const renderQtyMovement = () => {
    if (isIncrease) {
      return (
        <div>
          <div className="flex items-center gap-1.5 text-xl font-bold text-emerald-600">
            <ArrowUpOutlined />
            <span>+{formatBoxes(movement.qtyInBoxes)}</span>
          </div>
          <div className="mt-1 text-xs font-medium text-emerald-700">
            +{formatArea(movement.qtyInSqm)}
          </div>
        </div>
      );
    }
    if (isDecrease) {
      return (
        <div>
          <div className="flex items-center gap-1.5 text-xl font-bold text-rose-600">
            <ArrowDownOutlined />
            <span>-{formatBoxes(movement.qtyOutBoxes)}</span>
          </div>
          <div className="mt-1 text-xs font-medium text-rose-700">
            -{formatArea(movement.qtyOutSqm)}
          </div>
        </div>
      );
    }
    return (
      <div>
        <div className="flex items-center gap-1.5 text-xl font-bold text-slate-600">
          <SwapOutlined />
          <span>0 hộp</span>
        </div>
        <div className="mt-1 text-xs font-medium text-slate-500">
          Chỉ đổi trạng thái (0.0 m²)
        </div>
      </div>
    );
  };

  const isFinancialPositive = movement.totalValueImpact > 0;
  const isFinancialNegative = movement.totalValueImpact < 0;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {/* KPI 1: Biến động SL */}
      <Card className="rounded-xl border border-slate-200/80 bg-white shadow-xs transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Lượng biến động
            </p>
            <div className="mt-2">{renderQtyMovement()}</div>
          </div>
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-lg ${
              isIncrease
                ? 'bg-emerald-50 text-emerald-600'
                : isDecrease
                  ? 'bg-rose-50 text-rose-600'
                  : 'bg-slate-100 text-slate-600'
            }`}
          >
            {isIncrease ? (
              <ArrowUpOutlined className="text-lg" />
            ) : isDecrease ? (
              <ArrowDownOutlined className="text-lg" />
            ) : (
              <SwapOutlined className="text-lg" />
            )}
          </div>
        </div>
      </Card>

      {/* KPI 2: Tồn sau giao dịch */}
      <Card className="rounded-xl border border-slate-200/80 bg-white shadow-xs transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Tồn sau giao dịch
            </p>
            <div className="mt-2">
              <div className="text-xl font-bold text-slate-900">
                {formatBoxes(movement.balanceAfterBoxes)}
              </div>
              <div className="mt-1 text-xs font-medium text-slate-600">
                {formatArea(movement.balanceAfterSqm)}
              </div>
            </div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <DatabaseOutlined className="text-lg" />
          </div>
        </div>
      </Card>

      {/* KPI 3: Giá vốn tại thời điểm */}
      <Card className="rounded-xl border border-slate-200/80 bg-white shadow-xs transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Giá vốn thời điểm
            </p>
            <div className="mt-2">
              <div className="text-xl font-bold text-slate-900">
                {formatCurrency(movement.unitCost)}
              </div>
              <div className="mt-1 text-xs font-medium text-slate-500">
                đơn giá vốn / m²
              </div>
            </div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
            <DollarCircleOutlined className="text-lg" />
          </div>
        </div>
      </Card>

      {/* KPI 4: Tác động tài chính */}
      <Card className="rounded-xl border border-slate-200/80 bg-white shadow-xs transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Ảnh hưởng tài chính
            </p>
            <div className="mt-2">
              <div
                className={`text-xl font-bold ${
                  isFinancialPositive
                    ? 'text-emerald-600'
                    : isFinancialNegative
                      ? 'text-rose-600'
                      : 'text-slate-700'
                }`}
              >
                {isFinancialPositive ? '+' : ''}
                {formatCurrency(movement.totalValueImpact)}
              </div>
              <div className="mt-1 text-xs font-medium text-slate-500">
                {isFinancialPositive
                  ? 'Tăng giá trị tài sản tồn kho'
                  : isFinancialNegative
                    ? 'Giảm giá trị tài sản tồn kho'
                    : 'Không đổi giá trị tài chính'}
              </div>
            </div>
          </div>
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-lg ${
              isFinancialPositive
                ? 'bg-emerald-50 text-emerald-600'
                : isFinancialNegative
                  ? 'bg-rose-50 text-rose-600'
                  : 'bg-slate-100 text-slate-600'
            }`}
          >
            <AccountBookOutlined className="text-lg" />
          </div>
        </div>
      </Card>
    </div>
  );
};

