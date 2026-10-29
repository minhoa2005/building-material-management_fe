import React from 'react';
import { AdvancedSearchDrawer, Checkbox, Input, Select } from '@shared/ui';
import type { Warehouse } from '@features/warehouses/types';
import type { InventoryDraftFilters } from '../hooks/useInventoryList';

interface InventoryAdvancedDrawerProps {
  open: boolean;
  onClose: () => void;
  onApply: () => void;
  onReset: () => void;
  draftFilters: InventoryDraftFilters;
  setDraftFilters: React.Dispatch<React.SetStateAction<InventoryDraftFilters>>;
  warehouses: Warehouse[];
  isWarehouse: boolean;
  isAccountant: boolean;
  isSales: boolean;
  agingThreshold: number;
}

export const InventoryAdvancedDrawer: React.FC<InventoryAdvancedDrawerProps> = React.memo(({
  open,
  onClose,
  onApply,
  onReset,
  draftFilters,
  setDraftFilters,
  warehouses,
  isWarehouse,
  isAccountant,
  isSales,
  agingThreshold,
}) => {
  const warehouseOptions = [
    { value: 'all', label: 'Tất cả các kho' },
    ...warehouses.map((w) => ({ value: w.name, label: w.name })),
  ];

  const sizeOptions = [
    { value: '', label: 'Tất cả kích thước' },
    { value: '60x60', label: '60x60 cm' },
    { value: '80x80', label: '80x80 cm' },
    { value: '30x60', label: '30x60 cm' },
    { value: '60x120', label: '60x120 cm' },
    { value: '15x80', label: '15x80 cm (Gỗ thanh)' },
  ];

  const statusOptions = isSales
    ? [
        { value: 'all', label: 'Khả dụng & Giữ chỗ' },
        { value: 'available', label: 'Khả dụng (sẵn sàng bán)' },
        { value: 'reserved', label: 'Giữ chỗ (đang trong đơn)' },
      ]
    : [
        { value: 'all', label: 'Tất cả trạng thái tồn kho' },
        { value: 'available', label: 'Khả dụng' },
        { value: 'reserved', label: 'Giữ chỗ' },
        { value: 'pending', label: 'Chờ xử lý (kiểm định/phong toả)' },
        { value: 'damaged', label: 'Hư hỏng' },
      ];

  return (
    <AdvancedSearchDrawer
      open={open}
      onClose={onClose}
      onApply={onApply}
      onReset={onReset}
      title="Bộ lọc nâng cao Tồn kho"
      width={460}
    >
      <div className="flex flex-col gap-4">
        {/* Kho hàng */}
        <div>
          <label className="block mb-1.5 text-xs font-semibold text-text-muted">
            Kho hàng
          </label>
          <Select
            value={draftFilters.warehouseName}
            onChange={(val) =>
              setDraftFilters((prev) => ({ ...prev, warehouseName: val as string }))
            }
            options={warehouseOptions}
            disabled={isWarehouse}
            className="w-full h-10!"
          />
          {isWarehouse && (
            <p className="mt-1 text-xs text-text-muted italic">
              Nhân viên kho chỉ có quyền tra cứu tồn kho tại kho được phân công.
            </p>
          )}
        </div>

        {/* Mã SKU hoặc Tên sản phẩm */}
        <div>
          <label className="block mb-1.5 text-xs font-semibold text-text-muted">
            Mã SKU hoặc tên gạch
          </label>
          <Input
            value={draftFilters.productSku}
            onChange={(e) =>
              setDraftFilters((prev) => ({ ...prev, productSku: e.target.value }))
            }
            placeholder="Ví dụ: SKU-MAR-01, Granite Calacatta..."
            className="w-full"
            allowClear
          />
        </div>

        {/* Kích thước & Lô */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Kích thước định danh
            </label>
            <Select
              value={draftFilters.nominalSize}
              onChange={(val) =>
                setDraftFilters((prev) => ({ ...prev, nominalSize: val as string }))
              }
              options={sizeOptions}
              className="w-full"
            />
          </div>
          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Số lô sản xuất
            </label>
            <Input
              value={draftFilters.lotNumber}
              onChange={(e) =>
                setDraftFilters((prev) => ({ ...prev, lotNumber: e.target.value }))
              }
              placeholder="VD: LOT-2024..."
              className="w-full"
              allowClear
            />
          </div>
        </div>

        {/* Tone màu & Vị trí */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Tone màu gạch
            </label>
            <Input
              value={draftFilters.colorTone}
              onChange={(e) =>
                setDraftFilters((prev) => ({ ...prev, colorTone: e.target.value }))
              }
              placeholder="VD: T01, T02..."
              className="w-full"
              allowClear
            />
          </div>
          {!isSales ? (
            <div>
              <label className="block mb-1.5 text-xs font-semibold text-text-muted">
                Khu vực / Ô vị trí
              </label>
              <Input
                value={draftFilters.locationCode}
                onChange={(e) =>
                  setDraftFilters((prev) => ({ ...prev, locationCode: e.target.value }))
                }
                placeholder="VD: A-01-01, B-..."
                className="w-full"
                allowClear
              />
            </div>
          ) : (
            <div>
              <label className="block mb-1.5 text-xs font-semibold text-text-muted">
                Lô đủ tối thiểu (m²)
              </label>
              <Input
                type="number"
                value={draftFilters.minLotArea !== undefined ? String(draftFilters.minLotArea) : ''}
                onChange={(e) => {
                  const val = e.target.value ? parseFloat(e.target.value) : undefined;
                  setDraftFilters((prev) => ({ ...prev, minLotArea: val }));
                }}
                placeholder="VD: 50"
                className="w-full"
                allowClear
              />
            </div>
          )}
        </div>

        {/* Trạng thái tồn */}
        <div>
          <label className="block mb-1.5 text-xs font-semibold text-text-muted">
            Trạng thái tồn kho
          </label>
          <Select
            value={draftFilters.status}
            onChange={(val) =>
              setDraftFilters((prev) => ({ ...prev, status: val as string }))
            }
            options={statusOptions}
            className="w-full h-10!"
          />
        </div>

        {/* Checkbox filters */}
        <div className="pt-2 border-t border-border-default flex flex-col gap-2.5">
          <label className="text-xs font-semibold text-text-muted uppercase tracking-wider">
            Tiêu chí lọc nhanh
          </label>

          <div>
            <Checkbox
              checked={draftFilters.onlyPositiveQty}
              onChange={(e) =>
                setDraftFilters((prev) => ({ ...prev, onlyPositiveQty: e.target.checked }))
              }
            >
              <span className="text-sm text-text-secondary font-medium">
                Chỉ hiển thị tồn có số lượng &gt; 0
              </span>
            </Checkbox>
          </div>

          <div>
            <Checkbox
              checked={draftFilters.onlyOddLot}
              onChange={(e) =>
                setDraftFilters((prev) => ({ ...prev, onlyOddLot: e.target.checked }))
              }
            >
              <span className="text-sm text-text-secondary font-medium">
                Chỉ hiển thị lô lẻ / sắp hết (&lt; 20 hộp)
              </span>
            </Checkbox>
          </div>

          <div>
            <Checkbox
              checked={draftFilters.onlyBelowMinStock}
              onChange={(e) =>
                setDraftFilters((prev) => ({ ...prev, onlyBelowMinStock: e.target.checked }))
              }
            >
              <span className="text-sm text-text-secondary font-medium">
                Dưới mức tồn an toàn tối thiểu (cần đặt thêm)
              </span>
            </Checkbox>
          </div>

          {(isAccountant || !isSales) && (
            <div>
              <Checkbox
                checked={draftFilters.onlyAgingLongerThanThreshold}
                onChange={(e) =>
                  setDraftFilters((prev) => ({
                    ...prev,
                    onlyAgingLongerThanThreshold: e.target.checked,
                  }))
                }
              >
                <span className="text-sm text-text-secondary font-medium">
                  Tồn lâu hơn ngưỡng chính sách (&gt; {agingThreshold} ngày)
                </span>
              </Checkbox>
            </div>
          )}
        </div>
      </div>
    </AdvancedSearchDrawer>
  );
});

InventoryAdvancedDrawer.displayName = 'InventoryAdvancedDrawer';


