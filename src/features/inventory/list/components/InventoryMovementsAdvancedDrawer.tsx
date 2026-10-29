import type { FC } from 'react';

import {
  AdvancedSearchDrawer,
  Button,
  Input,
  Select,
} from '@shared/ui';

import type { MovementListFilters } from '../hooks/useInventoryMovementsList';

export interface InventoryMovementsAdvancedDrawerProps {
  open: boolean;
  onClose: () => void;
  onApply: () => void;
  onReset: () => void;
  filters: MovementListFilters;
  onFiltersChange: (filters: MovementListFilters) => void;
  warehouses: Array<{ id: string; name: string }>;
  isWarehouse: boolean;
}

export const InventoryMovementsAdvancedDrawer: FC<InventoryMovementsAdvancedDrawerProps> = ({
  open,
  onClose,
  onApply,
  onReset,
  filters,
  onFiltersChange,
  warehouses,
  isWarehouse,
}) => {
  const handleWarehouseChange = (val: string) => {
    onFiltersChange({ ...filters, warehouseName: val });
  };

  const handleDocTypeChange = (val: string) => {
    onFiltersChange({ ...filters, docType: val });
  };

  const handleLast30Days = () => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 30);
    const toYmd = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };
    onFiltersChange({
      ...filters,
      dateFrom: toYmd(start),
      dateTo: toYmd(end),
    });
  };

  return (
    <AdvancedSearchDrawer
      open={open}
      onClose={onClose}
      onApply={onApply}
      onReset={onReset}
      title="Bộ lọc biến động nâng cao"
      width={420}
    >
      <div className="space-y-4 text-xs">
        {/* 1. Kho bãi */}
        <div>
          <label className="mb-1 block font-semibold text-slate-700">
            Kho lưu trữ
          </label>
          <Select
            value={filters.warehouseName}
            onChange={handleWarehouseChange}
            disabled={isWarehouse}
            className="w-full"
            options={[
              { value: 'all', label: 'Tất cả các kho' },
              ...warehouses.map((w) => ({
                value: w.name,
                label: w.name,
              })),
            ]}
          />
          {isWarehouse && (
            <p className="mt-1 text-[11px] text-slate-500 italic">
              Nhân viên kho chỉ có quyền xem dữ liệu tại kho được phân công.
            </p>
          )}
        </div>

        {/* 2. Khoảng ngày giao dịch (bắt buộc, mặc định 30 ngày) */}
        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className="font-semibold text-slate-700">
              Khoảng ngày phát sinh <span className="text-rose-500">*</span>
            </label>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleLast30Days}
              className="h-5! px-1! text-[11px] text-brand-primary hover:underline"
            >
              30 ngày gần nhất
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="text-[11px] text-slate-500">Từ ngày:</span>
              <Input
                type="date"
                value={filters.dateFrom}
                onChange={(e) =>
                  onFiltersChange({ ...filters, dateFrom: e.target.value })
                }
                className="mt-0.5"
              />
            </div>
            <div>
              <span className="text-[11px] text-slate-500">Đến ngày:</span>
              <Input
                type="date"
                value={filters.dateTo}
                onChange={(e) =>
                  onFiltersChange({ ...filters, dateTo: e.target.value })
                }
                className="mt-0.5"
              />
            </div>
          </div>
        </div>

        {/* 3. Loại chứng từ */}
        <div>
          <label className="mb-1 block font-semibold text-slate-700">
            Loại chứng từ giao dịch
          </label>
          <Select
            value={filters.docType}
            onChange={handleDocTypeChange}
            className="w-full"
            options={[
              { value: 'all', label: 'Tất cả các loại giao dịch' },
              { value: 'receipt', label: 'Nhập kho (Phiếu nhập mua / trả hàng)' },
              { value: 'issue', label: 'Xuất kho (Yêu cầu xuất / giao hàng)' },
              { value: 'location_move', label: 'Chuyển vị trí trong kho' },
              { value: 'transfer', label: 'Điều chuyển giữa các kho' },
              { value: 'adjustment', label: 'Điều chỉnh kiểm kê' },
              { value: 'stocktake', label: 'Kiểm kê định kỳ' },
              { value: 'customer_return', label: 'Khách hàng trả lại' },
              { value: 'supplier_return', label: 'Trả hàng nhà cung cấp' },
              { value: 'status_change', label: 'Thay đổi trạng thái tồn (UC-49)' },
            ]}
          />
        </div>

        {/* 4. Mã SKU hoặc tên sản phẩm */}
        <div>
          <label className="mb-1 block font-semibold text-slate-700">
            Mã SKU hoặc tên gạch
          </label>
          <Input
            placeholder="Ví dụ: GK-PRI-8080-A1, Prime..."
            value={filters.productSku}
            onChange={(e) =>
              onFiltersChange({ ...filters, productSku: e.target.value })
            }
          />
        </div>

        {/* 5. Số Lô sản xuất */}
        <div>
          <label className="mb-1 block font-semibold text-slate-700">
            Mã Lô sản xuất
          </label>
          <Input
            placeholder="Ví dụ: LOT-PR-202604..."
            value={filters.lotNumber}
            onChange={(e) =>
              onFiltersChange({ ...filters, lotNumber: e.target.value })
            }
          />
        </div>

        {/* 6. Vị trí kho */}
        <div>
          <label className="mb-1 block font-semibold text-slate-700">
            Vị trí lưu kho (Xuất / Nhập)
          </label>
          <Input
            placeholder="Ví dụ: K1-A-01-05, DOCK-01..."
            value={filters.locationCode}
            onChange={(e) =>
              onFiltersChange({ ...filters, locationCode: e.target.value })
            }
          />
        </div>

        {/* 7. Người thực hiện */}
        <div>
          <label className="mb-1 block font-semibold text-slate-700">
            Nhân sự thực hiện
          </label>
          <Input
            placeholder="Ví dụ: Nguyễn Văn Hùng..."
            value={filters.actor}
            onChange={(e) =>
              onFiltersChange({ ...filters, actor: e.target.value })
            }
          />
        </div>
      </div>
    </AdvancedSearchDrawer>
  );
};
