import React from 'react';
import { ExclamationCircleOutlined } from '@ant-design/icons';
import { AdvancedSearchDrawer, Checkbox, Select } from '@shared/ui';

export interface ProductSearchDrawerProps {
  open: boolean;
  onClose: () => void;
  onApply: () => void;
  onReset: () => void;
  draftCategory: string;
  setDraftCategory: (val: string) => void;
  draftDimension: string;
  setDraftDimension: (val: string) => void;
  draftGrade: string;
  setDraftGrade: (val: string) => void;
  draftSupplier: string;
  setDraftSupplier: (val: string) => void;
  draftStatus: string;
  setDraftStatus: (val: string) => void;
  draftBelowMin: boolean;
  setDraftBelowMin: (val: boolean) => void;
  dimensionOptions: string[];
  supplierOptions: string[];
  lowStockCount: number;
}

export const ProductSearchDrawer: React.FC<ProductSearchDrawerProps> = React.memo(
  ({
    open,
    onClose,
    onApply,
    onReset,
    draftCategory,
    setDraftCategory,
    draftDimension,
    setDraftDimension,
    draftGrade,
    setDraftGrade,
    draftSupplier,
    setDraftSupplier,
    draftStatus,
    setDraftStatus,
    draftBelowMin,
    setDraftBelowMin,
    dimensionOptions,
    supplierOptions,
    lowStockCount,
  }) => {
    return (
      <AdvancedSearchDrawer
        open={open}
        onClose={onClose}
        onApply={onApply}
        onReset={onReset}
        title="Tìm kiếm nâng cao Sản phẩm"
        width={420}
      >
        <div className="flex flex-col gap-4">
          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Nhóm hàng gạch
            </label>
            <Select
              value={draftCategory}
              onChange={(val) => setDraftCategory(val as string)}
              options={[
                { value: 'all', label: 'Tất cả nhóm hàng' },
                { value: 'Gạch lát nền', label: 'Gạch lát nền' },
                { value: 'Gạch ốp tường', label: 'Gạch ốp tường' },
                { value: 'Gạch ngoại thất', label: 'Gạch ngoại thất' },
                { value: 'Gạch trang trí', label: 'Gạch trang trí' },
              ]}
              className="w-full !h-10"
            />
          </div>

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Kích thước quy cách
            </label>
            <Select
              value={draftDimension}
              onChange={(val) => setDraftDimension(val as string)}
              options={[
                { value: 'all', label: 'Tất cả kích thước' },
                ...dimensionOptions.map((dim) => ({
                  value: dim,
                  label: `${dim} mm`,
                })),
              ]}
              className="w-full !h-10"
            />
          </div>

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Phẩm cấp chất lượng
            </label>
            <Select
              value={draftGrade}
              onChange={(val) => setDraftGrade(val as string)}
              options={[
                { value: 'all', label: 'Tất cả phân loại' },
                { value: 'A1', label: 'Loại 1 (A1)' },
                { value: 'A2', label: 'Loại 2 (A2)' },
                { value: 'A3', label: 'Loại 3 (A3)' },
              ]}
              className="w-full !h-10"
            />
          </div>

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Nhà cung cấp
            </label>
            <Select
              value={draftSupplier}
              onChange={(val) => setDraftSupplier(val as string)}
              options={[
                { value: 'all', label: 'Tất cả nhà cung cấp' },
                ...supplierOptions.map((sup) => ({
                  value: sup,
                  label: sup,
                })),
              ]}
              className="w-full !h-10"
            />
          </div>

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Trạng thái kinh doanh
            </label>
            <Select
              value={draftStatus}
              onChange={(val) => setDraftStatus(val as string)}
              options={[
                { value: 'all', label: 'Tất cả trạng thái' },
                { value: 'active', label: 'Đang bán' },
                { value: 'inactive', label: 'Tạm dừng' },
              ]}
              className="w-full !h-10"
            />
          </div>

          <div className="pt-2 border-t border-border-divider">
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Cảnh báo tồn kho
            </label>
            <div className="rounded-lg border border-border-divider bg-bg-neutral/40 p-3">
              <Checkbox
                checked={draftBelowMin}
                onChange={(e) => setDraftBelowMin(e.target.checked)}
              >
                <span className="text-xs font-semibold text-status-error flex items-center gap-1.5">
                  <ExclamationCircleOutlined /> Chỉ hiện SKU dưới tồn tối thiểu ({lowStockCount} SKU)
                </span>
              </Checkbox>
            </div>
          </div>
        </div>
      </AdvancedSearchDrawer>
    );
  },
);

ProductSearchDrawer.displayName = 'ProductSearchDrawer';
