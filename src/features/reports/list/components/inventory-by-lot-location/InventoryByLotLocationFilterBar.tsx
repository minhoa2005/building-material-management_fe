import React from 'react';
import { RedoOutlined } from '@ant-design/icons';
import {
  Button,
  Card,
  Checkbox,
  Input,
  Radio,
  Select,
} from '@shared/ui';
import type { InventoryByLotLocationFilterParams, ReportGroupBy } from './types';
import type { Warehouse } from '@features/warehouses/types';

export interface InventoryByLotLocationFilterBarProps {
  filters: InventoryByLotLocationFilterParams;
  onFilterChange: (updates: Partial<InventoryByLotLocationFilterParams>) => void;
  onResetFilters: () => void;
  warehouses: Warehouse[];
  availableProducts: Array<{ id: string; name: string; sku: string }>;
  availableColorTones: string[];
  isWarehouse: boolean;
}

export const InventoryByLotLocationFilterBar: React.FC<InventoryByLotLocationFilterBarProps> = ({
  filters,
  onFilterChange,
  onResetFilters,
  warehouses,
  availableProducts,
  availableColorTones,
  isWarehouse,
}) => {
  const warehouseOptions = [
    { value: 'all', label: 'Tất cả kho' },
    ...warehouses.map((w) => ({ value: w.id, label: w.name })),
  ];

  const productOptions = [
    { value: 'all', label: 'Tất cả sản phẩm' },
    ...availableProducts.map((p) => ({
      value: p.id,
      label: `${p.name} (${p.sku})`,
    })),
  ];

  const toneOptions = [
    { value: 'all', label: 'Tất cả tone màu' },
    ...availableColorTones.map((tone) => ({
      value: tone,
      label: `Tone ${tone}`,
    })),
  ];

  const statusOptions = [
    { value: 'all', label: 'Tất cả trạng thái' },
    { value: 'available', label: 'Khả dụng' },
    { value: 'reserved', label: 'Giữ chỗ' },
    { value: 'pending', label: 'Chờ xử lý' },
    { value: 'damaged', label: 'Hư hỏng' },
  ];

  return (
    <Card className="shadow-sm border border-slate-200">
      <div className="space-y-4 text-xs">
        {/* Hàng 1: Thời điểm, Kho, Khu/Vị trí, Sản phẩm */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Thời điểm chốt tồn
            </label>
            <Input
              type="date"
              value={filters.snapshotDate}
              onChange={(e) => onFilterChange({ snapshotDate: e.target.value })}
              className="w-full"
            />
          </div>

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

          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Khu vực / Vị trí kệ
            </label>
            <Input
              placeholder="Nhập mã vị trí (VD: K1-A, 01-02)..."
              value={filters.locationQuery}
              onChange={(e) => onFilterChange({ locationQuery: e.target.value })}
              className="w-full"
            />
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Sản phẩm
            </label>
            <Select
              options={productOptions}
              value={filters.productId}
              onChange={(val) => onFilterChange({ productId: String(val) })}
              showSearch
              filterOption={(input, option) =>
                (option?.label as string || '').toLowerCase().includes(input.toLowerCase())
              }
              className="w-full"
              placeholder="Chọn sản phẩm"
            />
          </div>
        </div>

        {/* Hàng 2: Tone màu, Trạng thái, Chỉ lô lẻ, Chế độ nhóm & Đặt lại */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Tone màu
            </label>
            <Select
              options={toneOptions}
              value={filters.colorTone}
              onChange={(val) => onFilterChange({ colorTone: String(val) })}
              className="w-full"
              placeholder="Chọn tone"
            />
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Trạng thái tồn kho
            </label>
            <Select
              options={statusOptions}
              value={filters.status}
              onChange={(val) =>
                onFilterChange({
                  status: val as InventoryByLotLocationFilterParams['status'],
                })
              }
              className="w-full"
              placeholder="Chọn trạng thái"
            />
          </div>

          <div className="flex items-center gap-3 h-8">
            <Checkbox
              checked={filters.onlyOddLots}
              onChange={(e) => onFilterChange({ onlyOddLots: e.target.checked })}
              className="text-xs font-semibold text-slate-700 select-none"
            >
              Chỉ hiển thị lô lẻ (&lt; 30 hộp / viên lẻ)
            </Checkbox>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex-1">
              <span className="block text-slate-700 font-semibold mb-1">
                Nhóm dữ liệu theo:
              </span>
              <Radio.Group
                value={filters.groupBy}
                onChange={(e) =>
                  onFilterChange({ groupBy: e.target.value as ReportGroupBy })
                }
                size="small"
                buttonStyle="solid"
              >
                <Radio.Button value="location">Vị trí</Radio.Button>
                <Radio.Button value="lot">Lô hàng</Radio.Button>
                <Radio.Button value="none">Bảng phẳng</Radio.Button>
              </Radio.Group>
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

