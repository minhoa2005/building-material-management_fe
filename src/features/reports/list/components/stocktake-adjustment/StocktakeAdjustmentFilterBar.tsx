import React from 'react';
import { RedoOutlined } from '@ant-design/icons';
import { Button, Card, Input, Select } from '@shared/ui';
import type { StocktakeAdjustmentFilterParams } from './types';
import type { Warehouse } from '@features/warehouses/types';

export interface StocktakeAdjustmentFilterBarProps {
  filters: StocktakeAdjustmentFilterParams;
  onFilterChange: (updates: Partial<StocktakeAdjustmentFilterParams>) => void;
  onResetFilters: () => void;
  warehouses: Warehouse[];
  availableStocktakes: Array<{ id: string; code: string; title: string }>;
  availableReasons: string[];
  isWarehouse: boolean;
}

export const StocktakeAdjustmentFilterBar: React.FC<StocktakeAdjustmentFilterBarProps> = ({
  filters,
  onFilterChange,
  onResetFilters,
  warehouses,
  availableStocktakes,
  availableReasons,
  isWarehouse,
}) => {
  const warehouseOptions = [
    { value: 'all', label: 'Tất cả kho' },
    ...warehouses.map((w) => ({ value: w.id, label: w.name })),
  ];

  const stocktakeOptions = [
    { value: 'all', label: 'Tất cả đợt kiểm kê' },
    ...availableStocktakes.map((st) => ({
      value: st.id,
      label: `${st.code} – ${st.title}`,
    })),
  ];

  const reasonOptions = [
    { value: 'all', label: 'Tất cả nguyên nhân chênh lệch' },
    ...availableReasons.map((r) => ({
      value: r,
      label: r,
    })),
  ];

  return (
    <Card className="shadow-sm border border-slate-200">
      <div className="space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          {/* 1. Từ ngày */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Từ ngày
            </label>
            <Input
              type="date"
              value={filters.dateFrom}
              onChange={(e) => onFilterChange({ dateFrom: e.target.value })}
              className="w-full"
            />
          </div>

          {/* 2. Đến ngày */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Đến ngày
            </label>
            <Input
              type="date"
              value={filters.dateTo}
              onChange={(e) => onFilterChange({ dateTo: e.target.value })}
              className="w-full"
            />
          </div>

          {/* 3. Kho */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Kho hàng
            </label>
            <Select
              options={warehouseOptions}
              value={filters.warehouseId}
              onChange={(val) => onFilterChange({ warehouseId: String(val) })}
              disabled={isWarehouse}
              className="w-full"
              placeholder="Chọn kho"
            />
          </div>

          {/* 4. Đợt kiểm kê */}
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Đợt kiểm kê
            </label>
            <Select
              options={stocktakeOptions}
              value={filters.stocktakeId}
              onChange={(val) => onFilterChange({ stocktakeId: String(val) })}
              showSearch
              filterOption={(input, option) =>
                (option?.label as string || '').toLowerCase().includes(input.toLowerCase())
              }
              className="w-full"
              placeholder="Chọn đợt kiểm kê"
            />
          </div>

          {/* 5. Nguyên nhân chênh lệch & Nút Đặt lại */}
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label className="block text-slate-700 font-semibold mb-1">
                Nguyên nhân
              </label>
              <Select
                options={reasonOptions}
                value={filters.reason}
                onChange={(val) => onFilterChange({ reason: String(val) })}
                className="w-full"
                placeholder="Chọn nguyên nhân"
              />
            </div>

            <Button
              icon={<RedoOutlined className="text-xs" />}
              onClick={onResetFilters}
              size="middle"
              className="shrink-0"
              aria-label="Đặt lại bộ lọc"
            >
              Đặt lại
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
};

