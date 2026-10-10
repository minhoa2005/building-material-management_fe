import React from 'react';
import { AdvancedSearchDrawer, Checkbox, Select } from '@shared/ui';

interface StocktakesSearchDrawerProps {
  open: boolean;
  onClose: () => void;
  onApply: () => void;
  onReset: () => void;
  draftWarehouse: string;
  setDraftWarehouse: (v: string) => void;
  draftType: string;
  setDraftType: (v: string) => void;
  draftBlindOnly: boolean;
  setDraftBlindOnly: (v: boolean) => void;
  warehouseOptions: string[];
}

export const StocktakesSearchDrawer: React.FC<StocktakesSearchDrawerProps> = React.memo(({
  open,
  onClose,
  onApply,
  onReset,
  draftWarehouse,
  setDraftWarehouse,
  draftType,
  setDraftType,
  draftBlindOnly,
  setDraftBlindOnly,
  warehouseOptions,
}) => {
  return (
    <AdvancedSearchDrawer
      open={open}
      onClose={onClose}
      onApply={onApply}
      onReset={onReset}
      title="Tìm kiếm nâng cao Đợt Kiểm Kê"
      width={400}
    >
      <div className="flex flex-col gap-4 text-xs">
        <div>
          <label className="block mb-1.5 font-semibold text-text-muted">
            Kho kiểm kê
          </label>
          <Select
            value={draftWarehouse}
            onChange={(v) => setDraftWarehouse(v as string)}
            options={[
              { value: 'all', label: 'Tất cả các kho' },
              ...warehouseOptions.map((w) => ({ value: w, label: w })),
            ]}
            className="w-full !h-10"
          />
        </div>

        <div>
          <label className="block mb-1.5 font-semibold text-text-muted">
            Hình thức kiểm kê
          </label>
          <Select
            value={draftType}
            onChange={(v) => setDraftType(v as string)}
            options={[
              { value: 'all', label: 'Tất cả hình thức' },
              { value: 'all_scope', label: 'Toàn bộ mặt bằng kho' },
              { value: 'zone', label: 'Theo phân khu / vị trí kệ' },
              { value: 'category', label: 'Theo chủng loại gạch' },
              { value: 'cycle', label: 'Kiểm kê xoay vòng' },
            ]}
            className="w-full !h-10"
          />
        </div>

        <div className="pt-2 border-t border-border-divider">
          <Checkbox
            checked={draftBlindOnly}
            onChange={(e) => setDraftBlindOnly(e.target.checked)}
            className="font-semibold text-brand"
          >
            Chỉ xem đợt áp dụng đếm mù (ẩn sổ sách)
          </Checkbox>
        </div>
      </div>
    </AdvancedSearchDrawer>
  );
});

StocktakesSearchDrawer.displayName = 'StocktakesSearchDrawer';
