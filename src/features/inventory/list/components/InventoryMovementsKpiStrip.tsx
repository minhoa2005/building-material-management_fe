import {
  AccountBookOutlined,
  ArrowDownOutlined,
  ArrowUpOutlined,
  HistoryOutlined,
} from '@ant-design/icons';
import type { FC } from 'react';

import { Card } from '@shared/ui';

import {
  formatArea,
  formatBoxes,
  formatCurrency,
} from '../../detail/components/movementBadges';

interface KpiStats {
  totalCount: number;
  totalInBoxes: number;
  totalInSqm: number;
  totalOutBoxes: number;
  totalOutSqm: number;
  netValueImpact: number;
}

interface InventoryMovementsKpiStripProps {
  stats: KpiStats;
}

export const InventoryMovementsKpiStrip: FC<InventoryMovementsKpiStripProps> = ({ stats }) => {
  const isNetPositive = stats.netValueImpact > 0;
  const isNetNegative = stats.netValueImpact < 0;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {/* 1. Tổng số giao dịch */}
      <Card className="rounded-xl border border-slate-200/80 bg-white shadow-xs transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Tổng số biến động
            </p>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {stats.totalCount}{' '}
              <span className="text-sm font-normal text-slate-500">giao dịch</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">Ghi nhận trong kỳ lọc</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <HistoryOutlined className="text-lg" />
          </div>
        </div>
      </Card>

      {/* 2. Tổng lượng nhập (+) */}
      <Card className="rounded-xl border border-slate-200/80 bg-white shadow-xs transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Tổng lượng nhập vào
            </p>
            <div className="mt-2 text-2xl font-bold text-emerald-600">
              +{formatBoxes(stats.totalInBoxes)}
            </div>
            <p className="mt-1 text-xs font-medium text-emerald-700">
              +{formatArea(stats.totalInSqm)}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <ArrowUpOutlined className="text-lg" />
          </div>
        </div>
      </Card>

      {/* 3. Tổng lượng xuất (-) */}
      <Card className="rounded-xl border border-slate-200/80 bg-white shadow-xs transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Tổng lượng xuất ra
            </p>
            <div className="mt-2 text-2xl font-bold text-rose-600">
              -{formatBoxes(stats.totalOutBoxes)}
            </div>
            <p className="mt-1 text-xs font-medium text-rose-700">
              -{formatArea(stats.totalOutSqm)}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
            <ArrowDownOutlined className="text-lg" />
          </div>
        </div>
      </Card>

      {/* 4. Giá trị biến động ròng */}
      <Card className="rounded-xl border border-slate-200/80 bg-white shadow-xs transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Biến động tài chính ròng
            </p>
            <div
              className={`mt-2 text-2xl font-bold ${
                isNetPositive
                  ? 'text-emerald-600'
                  : isNetNegative
                    ? 'text-rose-600'
                    : 'text-slate-700'
              }`}
            >
              {isNetPositive ? '+' : ''}
              {formatCurrency(stats.netValueImpact)}
            </div>
            <p className="mt-1 text-xs text-slate-400">Giá trị tồn kho tăng/giảm</p>
          </div>
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-lg ${
              isNetPositive
                ? 'bg-emerald-50 text-emerald-600'
                : isNetNegative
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
