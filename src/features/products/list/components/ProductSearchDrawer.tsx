import React from 'react';
import { CheckCircleOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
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
  draftSurface?: string;
  setDraftSurface?: (val: string) => void;
  draftMaterial?: string;
  setDraftMaterial?: (val: string) => void;
  draftGrade: string;
  setDraftGrade: (val: string) => void;
  draftSupplier: string;
  setDraftSupplier: (val: string) => void;
  draftStatus: string;
  setDraftStatus: (val: string) => void;
  draftBelowMin: boolean;
  setDraftBelowMin: (val: boolean) => void;
  draftInStockOnly?: boolean;
  setDraftInStockOnly?: (val: boolean) => void;
  draftActiveOnly?: boolean;
  setDraftActiveOnly?: (val: boolean) => void;
  dimensionOptions: string[];
  supplierOptions: string[];
  lowStockCount: number;
  isSales?: boolean;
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
    draftSurface = 'all',
    setDraftSurface,
    draftMaterial = 'all',
    setDraftMaterial,
    draftGrade,
    setDraftGrade,
    draftSupplier,
    setDraftSupplier,
    draftStatus,
    setDraftStatus,
    draftBelowMin,
    setDraftBelowMin,
    draftInStockOnly = false,
    setDraftInStockOnly,
    draftActiveOnly = false,
    setDraftActiveOnly,
    dimensionOptions,
    supplierOptions,
    lowStockCount,
    isSales = false,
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
              className="w-full h-10!"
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
              className="w-full h-10!"
            />
          </div>

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Bề mặt men (Surface)
            </label>
            <Select
              value={draftSurface}
              onChange={(val) => setDraftSurface?.(val as string)}
              options={[
                { value: 'all', label: 'Tất cả bề mặt' },
                { value: 'Bóng', label: 'Men bóng (Glossy)' },
                { value: 'Mờ', label: 'Men mờ (Matt)' },
                { value: 'Nhám', label: 'Nhám chống trơn' },
                { value: 'Bán bóng', label: 'Bán bóng (Lappato)' },
                { value: 'Vi tinh', label: 'Vi tinh kim cương' },
              ]}
              className="w-full h-10!"
            />
          </div>

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Chất liệu xương gạch (Material)
            </label>
            <Select
              value={draftMaterial}
              onChange={(val) => setDraftMaterial?.(val as string)}
              options={[
                { value: 'all', label: 'Tất cả chất liệu' },
                { value: 'Ceramic', label: 'Ceramic (Gạch gốm men)' },
                { value: 'Porcelain', label: 'Porcelain (Bán sứ chịu lực)' },
                { value: 'Granite', label: 'Granite (Đồng chất cao cấp)' },
              ]}
              className="w-full h-10!"
            />
          </div>

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Phẩm cấp chất lượng (Grade)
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
              className="w-full h-10!"
            />
          </div>

          {!isSales && (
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
                className="w-full h-10!"
              />
            </div>
          )}

          {!isSales && (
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
                className="w-full h-10!"
              />
            </div>
          )}

          {/* Quick flags for Sales & Owner */}
          <div className="pt-2 border-t border-border-divider space-y-2.5">
            <label className="block mb-1 text-xs font-semibold text-text-muted">
              Tuỳ chọn hiển thị
            </label>

            {setDraftInStockOnly && (
              <div className="rounded-lg border border-border-divider bg-bg-neutral/40 p-2.5">
                <Checkbox
                  checked={draftInStockOnly}
                  onChange={(e) => setDraftInStockOnly(e.target.checked)}
                >
                  <span className="text-xs font-semibold text-text-main flex items-center gap-1.5">
                    <CheckCircleOutlined className="text-status-success" /> Chỉ hiện SP còn hàng khả dụng
                  </span>
                </Checkbox>
              </div>
            )}

            {setDraftActiveOnly && (
              <div className="rounded-lg border border-border-divider bg-bg-neutral/40 p-2.5">
                <Checkbox
                  checked={draftActiveOnly}
                  onChange={(e) => setDraftActiveOnly(e.target.checked)}
                >
                  <span className="text-xs font-semibold text-text-main">
                    Chỉ hiện SP đang kinh doanh
                  </span>
                </Checkbox>
              </div>
            )}

            {!isSales && (
              <div className="rounded-lg border border-border-divider bg-bg-neutral/40 p-2.5">
                <Checkbox
                  checked={draftBelowMin}
                  onChange={(e) => setDraftBelowMin(e.target.checked)}
                >
                  <span className="text-xs font-semibold text-status-error flex items-center gap-1.5">
                    <ExclamationCircleOutlined /> Chỉ hiện SKU dưới tồn tối thiểu ({lowStockCount} SKU)
                  </span>
                </Checkbox>
              </div>
            )}
          </div>
        </div>
      </AdvancedSearchDrawer>
    );
  },
);

ProductSearchDrawer.displayName = 'ProductSearchDrawer';
