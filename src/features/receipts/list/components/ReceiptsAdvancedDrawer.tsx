import React from 'react';
import {
  AdvancedSearchDrawer,
  Input,
  Select,
} from '@shared/ui';
import type { ReceiptsFilterState } from '../hooks/useReceiptsList';
import type { SupplierPartner } from '@features/suppliers/types';
import type { Warehouse } from '@features/warehouses/types';

export interface ReceiptsAdvancedDrawerProps {
  open: boolean;
  onClose: () => void;
  onApply: () => void;
  onReset: () => void;
  filters: ReceiptsFilterState;
  onFiltersChange: React.Dispatch<React.SetStateAction<ReceiptsFilterState>>;
  suppliers: SupplierPartner[];
  warehouses: Warehouse[];
  isWarehouse: boolean;
}

interface OptionItem {
  value: string;
  label: string;
}

export const ReceiptsAdvancedDrawer: React.FC<ReceiptsAdvancedDrawerProps> = ({
  open,
  onClose,
  onApply,
  onReset,
  filters,
  onFiltersChange,
  suppliers,
  warehouses,
  isWarehouse,
}) => {
  const supplierOptions: OptionItem[] = [
    { value: 'all', label: 'Tất cả nhà cung cấp' },
    ...suppliers.map((s) => ({
      value: s.id,
      label: `${s.name} (${s.code})`,
    })),
  ];

  const warehouseOptions: OptionItem[] = [
    { value: 'all', label: 'Tất cả kho nhận' },
    ...warehouses.map((w) => ({
      value: w.id,
      label: w.name,
    })),
  ];

  const statusOptions: OptionItem[] = [
    { value: 'all', label: 'Tất cả trạng thái' },
    { value: 'draft', label: 'Nháp' },
    { value: 'inspecting', label: 'Đang kiểm hàng' },
    { value: 'discrepancy_pending', label: 'Chờ xử lý chênh lệch' },
    { value: 'completed', label: 'Hoàn tất' },
    { value: 'cancelled', label: 'Đã huỷ' },
  ];

  return (
    <AdvancedSearchDrawer
      open={open}
      onClose={onClose}
      onApply={onApply}
      onReset={onReset}
      title="Bộ Lọc Nâng Cao Phiếu Nhập"
      width={400}
    >
      <div className="space-y-4 text-xs">
        {/* Nhà cung cấp */}
        <div>
          <label className="block text-slate-700 font-semibold mb-1">
            Nhà cung cấp
          </label>
          <Select
            options={supplierOptions}
            value={filters.supplierId}
            onChange={(val) =>
              onFiltersChange((prev) => ({ ...prev, supplierId: String(val) }))
            }
            className="w-full"
            placeholder="Chọn nhà cung cấp"
          />
        </div>

        {/* Kho nhận */}
        <div>
          <label className="block text-slate-700 font-semibold mb-1">
            Kho nhận hàng
          </label>
          <Select
            options={warehouseOptions}
            value={filters.warehouseId}
            onChange={(val) =>
              onFiltersChange((prev) => ({ ...prev, warehouseId: String(val) }))
            }
            disabled={isWarehouse}
            className="w-full"
            placeholder="Chọn kho nhận"
          />
          {isWarehouse && (
            <p className="text-[11px] text-slate-400 mt-1 italic">
              * Nhân viên thủ kho chỉ xem dữ liệu kho phụ trách.
            </p>
          )}
        </div>

        {/* Trạng thái phiếu nhập */}
        <div>
          <label className="block text-slate-700 font-semibold mb-1">
            Trạng thái phiếu
          </label>
          <Select
            options={statusOptions}
            value={filters.status}
            onChange={(val) =>
              onFiltersChange((prev) => ({ ...prev, status: String(val) }))
            }
            className="w-full"
            placeholder="Chọn trạng thái"
          />
        </div>

        {/* Khoảng ngày nhận */}
        <div>
          <label className="block text-slate-700 font-semibold mb-1">
            Khoảng ngày nhận hàng
          </label>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="text-[11px] text-slate-500 mb-0.5 block">Từ ngày</span>
              <Input
                type="date"
                value={filters.dateFrom}
                onChange={(e) =>
                  onFiltersChange((prev) => ({ ...prev, dateFrom: e.target.value }))
                }
              />
            </div>
            <div>
              <span className="text-[11px] text-slate-500 mb-0.5 block">Đến ngày</span>
              <Input
                type="date"
                value={filters.dateTo}
                onChange={(e) =>
                  onFiltersChange((prev) => ({ ...prev, dateTo: e.target.value }))
                }
              />
            </div>
          </div>
        </div>

        {/* Người tạo */}
        <div>
          <label className="block text-slate-700 font-semibold mb-1">
            Người tạo phiếu
          </label>
          <Input
            placeholder="Tên nhân viên tạo phiếu..."
            value={filters.createdBy}
            onChange={(e) =>
              onFiltersChange((prev) => ({ ...prev, createdBy: e.target.value }))
            }
          />
        </div>
      </div>
    </AdvancedSearchDrawer>
  );
};

