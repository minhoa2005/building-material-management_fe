import React from 'react';
import { AdvancedSearchDrawer, Input, Select } from '@shared/ui';
import type { DefectiveGoodFilters } from '../hooks/useDefectiveGoodsList';
import type { Warehouse } from '@features/warehouses/types';

export interface DefectiveGoodsAdvancedDrawerProps {
  open: boolean;
  onClose: () => void;
  onApply: () => void;
  onReset: () => void;
  filters: DefectiveGoodFilters;
  onFiltersChange: React.Dispatch<React.SetStateAction<DefectiveGoodFilters>>;
  warehouses: Warehouse[];
  isWarehouse: boolean;
}

export const DefectiveGoodsAdvancedDrawer: React.FC<DefectiveGoodsAdvancedDrawerProps> = ({
  open,
  onClose,
  onApply,
  onReset,
  filters,
  onFiltersChange,
  warehouses,
  isWarehouse,
}) => {
  return (
    <AdvancedSearchDrawer
      open={open}
      onClose={onClose}
      onApply={onApply}
      onReset={onReset}
      title="Bộ Lọc Nâng Cao Hàng Lỗi"
      width={420}
    >
      <div className="space-y-4 text-xs">
        {/* 1. Kho hàng */}
        <div>
          <label className="font-semibold text-text-main block mb-1">Kho hàng phát sinh:</label>
          <Select
            value={filters.warehouseName}
            onChange={(val) =>
              onFiltersChange((prev) => ({ ...prev, warehouseName: val as string }))
            }
            disabled={isWarehouse}
            className="w-full text-xs"
            options={[
              { value: 'all', label: 'Tất cả các kho' },
              ...warehouses.map((w) => ({ value: w.name, label: w.name })),
            ]}
          />
          {isWarehouse && (
            <span className="text-[11px] text-text-muted mt-1 block">
              * Bạn đang truy cập với quyền Thủ kho, chỉ xem dữ liệu tại kho được phân công.
            </span>
          )}
        </div>

        {/* 2. Loại lỗi & Khuyết tật */}
        <div>
          <label className="font-semibold text-text-main block mb-1">Dạng khuyết tật gạch:</label>
          <Select
            value={filters.defectType}
            onChange={(val) =>
              onFiltersChange((prev) => ({ ...prev, defectType: val as string }))
            }
            className="w-full text-xs"
            options={[
              { value: 'all', label: 'Tất cả dạng lỗi' },
              { value: 'broken_cracked', label: 'Vỡ / nứt gạch' },
              { value: 'chipped_edge', label: 'Mẻ cạnh / sứt góc' },
              { value: 'glaze_flaw', label: 'Lỗi men / bọt khí' },
              { value: 'tone_mismatch', label: 'Lệch tone / sai màu' },
              { value: 'warped_deformed', label: 'Cong vênh / biến dạng' },
              { value: 'moisture_stained', label: 'Ẩm mốc / ố vàng' },
              { value: 'other', label: 'Khác' },
            ]}
          />
        </div>

        {/* 3. Mức độ nghiêm trọng */}
        <div>
          <label className="font-semibold text-text-main block mb-1">Mức độ nghiêm trọng:</label>
          <Select
            value={filters.severity}
            onChange={(val) =>
              onFiltersChange((prev) => ({ ...prev, severity: val as string }))
            }
            className="w-full text-xs"
            options={[
              { value: 'all', label: 'Tất cả mức độ' },
              { value: 'critical', label: 'Nghiêm trọng (Hỏng hoàn toàn)' },
              { value: 'major', label: 'Nặng (Ảnh hưởng kết cấu/thẩm mỹ)' },
              { value: 'minor', label: 'Nhẹ (Có thể thanh lý/hạ phẩm cấp)' },
            ]}
          />
        </div>

        {/* 4. Nguồn phát sinh */}
        <div>
          <label className="font-semibold text-text-main block mb-1">Nguồn phát sinh sự cố:</label>
          <Select
            value={filters.sourceType}
            onChange={(val) =>
              onFiltersChange((prev) => ({ ...prev, sourceType: val as string }))
            }
            className="w-full text-xs"
            options={[
              { value: 'all', label: 'Tất cả nguồn phát sinh' },
              { value: 'receipt', label: 'Nhập hàng NCC (Dock kiểm hàng)' },
              { value: 'issue', label: 'Xuất kho bán hàng (Soạn hàng)' },
              { value: 'stocktake', label: 'Kiểm kê định kỳ (Bãi kho)' },
              { value: 'customer_return', label: 'Khách hàng trả lại (Bán lẻ/Dự án)' },
              { value: 'transfer', label: 'Chuyển kho nội bộ (Vận chuyển)' },
              { value: 'manual', label: 'Phát hiện tại kho' },
            ]}
          />
        </div>

        {/* 5. Hướng xử lý */}
        <div>
          <label className="font-semibold text-text-main block mb-1">Hướng giải quyết đề xuất:</label>
          <Select
            value={filters.resolution}
            onChange={(val) =>
              onFiltersChange((prev) => ({ ...prev, resolution: val as string }))
            }
            className="w-full text-xs"
            options={[
              { value: 'all', label: 'Tất cả hướng xử lý' },
              { value: 'return_to_supplier', label: 'Đề xuất trả lại NCC' },
              { value: 'adjustment_writeoff', label: 'Đề xuất điều chỉnh / tiêu huỷ' },
              { value: 'quarantine_storage', label: 'Lưu kho hư hỏng (Khu cách ly)' },
              { value: 'pending_decision', label: 'Chờ quyết định thẩm định' },
            ]}
          />
        </div>

        {/* 6. Sản phẩm / SKU */}
        <div>
          <label className="font-semibold text-text-main block mb-1">Mã SKU hoặc tên gạch:</label>
          <Input
            value={filters.productSku}
            onChange={(e) =>
              onFiltersChange((prev) => ({ ...prev, productSku: e.target.value }))
            }
            placeholder="Ví dụ: GK-PRI-8080, Prime..."
            className="w-full text-xs"
          />
        </div>

        {/* 7. Số Lô gạch */}
        <div>
          <label className="font-semibold text-text-main block mb-1">Số lô hàng (Lot No.):</label>
          <Input
            value={filters.lotNumber}
            onChange={(e) =>
              onFiltersChange((prev) => ({ ...prev, lotNumber: e.target.value }))
            }
            placeholder="Ví dụ: LOT-PR-202604..."
            className="w-full text-xs"
          />
        </div>

        {/* 8. Khoảng ngày phát hiện */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="font-semibold text-text-main block mb-1">Từ ngày:</label>
            <Input
              value={filters.dateFrom}
              onChange={(e) =>
                onFiltersChange((prev) => ({ ...prev, dateFrom: e.target.value }))
              }
              placeholder="DD/MM/YYYY"
              className="w-full text-xs"
            />
          </div>
          <div>
            <label className="font-semibold text-text-main block mb-1">Đến ngày:</label>
            <Input
              value={filters.dateTo}
              onChange={(e) =>
                onFiltersChange((prev) => ({ ...prev, dateTo: e.target.value }))
              }
              placeholder="DD/MM/YYYY"
              className="w-full text-xs"
            />
          </div>
        </div>
      </div>
    </AdvancedSearchDrawer>
  );
};


