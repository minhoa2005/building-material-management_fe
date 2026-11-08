import {
  AccountBookOutlined,
  AlertOutlined,
  CheckCircleOutlined,
  DatabaseOutlined,
  LockOutlined,
  PieChartOutlined,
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
  totalBoxes: number;
  totalSqm: number;
  availableBoxes: number;
  availableSqm: number;
  reservedBoxes: number;
  reservedSqm: number;
  pendingBoxes: number;
  damagedBoxes: number;
  totalStockValue: number;
}

interface InventoryKpiStripProps {
  stats: KpiStats;
  isAccountant: boolean;
  isSales: boolean;
  isWarehouse: boolean;
  isOwner: boolean;
}

export const InventoryKpiStrip: FC<InventoryKpiStripProps> = ({
  stats,
  isAccountant,
  isSales: _isSales,
  isWarehouse,
  isOwner,
}) => {
  const showFinancial = isAccountant || isOwner;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {/* 1. Tổng tồn kho */}
      <Card className="rounded-xl border border-slate-200/80 bg-white shadow-xs transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Tổng số lượng tồn
            </p>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {formatBoxes(stats.totalBoxes)}
            </div>
            <p className="mt-1 text-xs font-medium text-slate-600">
              {formatArea(stats.totalSqm)} ({stats.totalCount} bản ghi)
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <DatabaseOutlined className="text-lg" />
          </div>
        </div>
      </Card>

      {/* 2. Khả dụng */}
      <Card className="rounded-xl border border-slate-200/80 bg-white shadow-xs transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Tồn kho khả dụng
            </p>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {formatBoxes(stats.availableBoxes)}
            </div>
            <p className="mt-1 text-xs font-medium text-slate-600">
              {formatArea(stats.availableSqm)}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <CheckCircleOutlined className="text-lg" />
          </div>
        </div>
      </Card>

      {/* 3. Giữ chỗ */}
      <Card className="rounded-xl border border-slate-200/80 bg-white shadow-xs transition-shadow hover:shadow-sm">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Đang giữ chỗ
            </p>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {formatBoxes(stats.reservedBoxes)}
            </div>
            <p className="mt-1 text-xs font-medium text-slate-600">
              {formatArea(stats.reservedSqm)}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <LockOutlined className="text-lg" />
          </div>
        </div>
      </Card>

      {/* 4. Thẻ thứ tư tùy vai trò */}
      {showFinancial ? (
        <Card className="rounded-xl border border-slate-200/80 bg-white shadow-xs transition-shadow hover:shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Tổng giá trị tồn kho
              </p>
              <div className="mt-2 text-2xl font-bold text-slate-900">
                {formatCurrency(stats.totalStockValue)}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Theo giá vốn bình quân
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <AccountBookOutlined className="text-lg" />
            </div>
          </div>
        </Card>
      ) : isWarehouse ? (
        <Card className="rounded-xl border border-slate-200/80 bg-white shadow-xs transition-shadow hover:shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Chờ xử lý & Hư hỏng
              </p>
              <div className="mt-2 text-2xl font-bold text-slate-900">
                {formatBoxes(stats.pendingBoxes + stats.damagedBoxes)}
              </div>
              <p className="mt-1 text-xs font-medium text-slate-500">
                Chờ xử lý: {stats.pendingBoxes} • Hư hỏng: {stats.damagedBoxes}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <AlertOutlined className="text-lg" />
            </div>
          </div>
        </Card>
      ) : (
        <Card className="rounded-xl border border-slate-200/80 bg-white shadow-xs transition-shadow hover:shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Tỷ lệ hàng sẵn sàng
              </p>
              <div className="mt-2 text-2xl font-bold text-slate-900">
                {stats.totalBoxes > 0
                  ? `${((stats.availableBoxes / stats.totalBoxes) * 100).toFixed(0)}%`
                  : '0%'}
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {stats.availableBoxes} / {stats.totalBoxes} hộp
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <PieChartOutlined className="text-lg" />
            </div>
          </div>
        </Card>
      )}
    </div>
  );
};
