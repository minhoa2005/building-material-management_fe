import React from 'react';
import { AdvancedSearchDrawer, Checkbox, Select } from '@shared/ui';

interface SupplierReturnsFilterDrawerProps {
  open: boolean;
  onClose: () => void;
  onApply: () => void;
  onReset: () => void;
  draftSupplier: string;
  setDraftSupplier: (val: string) => void;
  draftWarehouse: string;
  setDraftWarehouse: (val: string) => void;
  draftCompensation: string;
  setDraftCompensation: (val: string) => void;
  draftDefectType: string;
  setDraftDefectType: (val: string) => void;
  draftHighDefectOnly: boolean;
  setDraftHighDefectOnly: (val: boolean) => void;
  supplierOptions: string[];
  warehouseOptions: string[];
}

export const SupplierReturnsFilterDrawer: React.FC<SupplierReturnsFilterDrawerProps> = React.memo(
  ({
    open,
    onClose,
    onApply,
    onReset,
    draftSupplier,
    setDraftSupplier,
    draftWarehouse,
    setDraftWarehouse,
    draftCompensation,
    setDraftCompensation,
    draftDefectType,
    setDraftDefectType,
    draftHighDefectOnly,
    setDraftHighDefectOnly,
    supplierOptions,
    warehouseOptions,
  }) => {
    return (
      <AdvancedSearchDrawer
        open={open}
        onClose={onClose}
        onApply={onApply}
        onReset={onReset}
        title="Tìm kiếm & Bộ lọc nâng cao Trả Hàng NCC"
        width={400}
      >
        <div className="flex flex-col gap-4 text-xs">
          <div>
            <label className="block mb-1.5 font-semibold text-text-muted">
              Nhà cung cấp gạch
            </label>
            <Select
              value={draftSupplier}
              onChange={(v) => setDraftSupplier(v as string)}
              options={[
                { value: 'all', label: 'Tất cả nhà cung cấp' },
                ...supplierOptions.map((sup) => ({ value: sup, label: sup })),
              ]}
              className="w-full h-10!"
            />
          </div>

          <div>
            <label className="block mb-1.5 font-semibold text-text-muted">
              Kho lưu giữ hàng lỗi
            </label>
            <Select
              value={draftWarehouse}
              onChange={(v) => setDraftWarehouse(v as string)}
              options={[
                { value: 'all', label: 'Tất cả các kho' },
                ...warehouseOptions.map((wh) => ({ value: wh, label: wh })),
              ]}
              className="w-full h-10!"
            />
          </div>

          <div>
            <label className="block mb-1.5 font-semibold text-text-muted">
              Hình thức xử lý bồi hoàn
            </label>
            <Select
              value={draftCompensation}
              onChange={(v) => setDraftCompensation(v as string)}
              options={[
                { value: 'all', label: 'Tất cả hình thức bồi hoàn' },
                { value: 'debt_deduction', label: 'Cấn trừ công nợ phải trả NCC' },
                { value: 'exchange', label: 'Đổi lô gạch mới cùng Tone/Calibre' },
                { value: 'refund', label: 'Nhà máy hoàn tiền mặt/chuyển khoản' },
              ]}
              className="w-full h-10!"
            />
          </div>

          <div>
            <label className="block mb-1.5 font-semibold text-text-muted">
              Phân loại khuyết tật gạch
            </label>
            <Select
              value={draftDefectType}
              onChange={(v) => setDraftDefectType(v as string)}
              options={[
                { value: 'all', label: 'Tất cả loại khuyết tật' },
                { value: 'chipping', label: 'Mẻ góc & sứt vát cạnh viền' },
                { value: 'warpage', label: 'Cong vênh bề mặt quá dung sai TCVN' },
                { value: 'glaze_crack', label: 'Rạn nứt men sốc nhiệt chân chim' },
                { value: 'shade_mismatch', label: 'Lệch Tone màu bao bì vs thực tế' },
                { value: 'calibre_mismatch', label: 'Sai kích thước cỡ Calibre' },
                { value: 'surface_pinhole', label: 'Lỗ kim & bọt khí mặt men' },
              ]}
              className="w-full h-10!"
            />
          </div>

          <div className="pt-2 border-t border-border-divider">
            <Checkbox
              checked={draftHighDefectOnly}
              onChange={(e) => setDraftHighDefectOnly(e.target.checked)}
              className="font-semibold text-status-error"
            >
              Chỉ xem NCC có tỷ lệ lỗi &gt; 2.0% (Kích hoạt điều khoản phạt)
            </Checkbox>
          </div>
        </div>
      </AdvancedSearchDrawer>
    );
  },
);

SupplierReturnsFilterDrawer.displayName = 'SupplierReturnsFilterDrawer';
