import React from 'react';
import { ExclamationCircleOutlined } from '@ant-design/icons';
import { AdvancedSearchDrawer, Checkbox, Select } from '@shared/ui';

interface LotsSearchDrawerProps {
  open: boolean;
  onClose: () => void;
  onApply: () => void;
  onReset: () => void;
  draftQuality: string;
  setDraftQuality: (val: string) => void;
  draftShade: string;
  setDraftShade: (val: string) => void;
  draftGrade: string;
  setDraftGrade: (val: string) => void;
  draftBrand: string;
  setDraftBrand: (val: string) => void;
  draftInStockOnly: boolean;
  setDraftInStockOnly: (val: boolean) => void;
  draftOddOnly: boolean;
  setDraftOddOnly: (val: boolean) => void;
  draftAgingOnly: boolean;
  setDraftAgingOnly: (val: boolean) => void;
  draftDamagedOnly: boolean;
  setDraftDamagedOnly: (val: boolean) => void;
  oddLotThreshold: number;
}

export const LotsSearchDrawer: React.FC<LotsSearchDrawerProps> = React.memo(({
  open,
  onClose,
  onApply,
  onReset,
  draftQuality,
  setDraftQuality,
  draftShade,
  setDraftShade,
  draftGrade,
  setDraftGrade,
  draftBrand,
  setDraftBrand,
  draftInStockOnly,
  setDraftInStockOnly,
  draftOddOnly,
  setDraftOddOnly,
  draftAgingOnly,
  setDraftAgingOnly,
  draftDamagedOnly,
  setDraftDamagedOnly,
  oddLotThreshold,
}) => {
  return (
    <AdvancedSearchDrawer
      open={open}
      onClose={onClose}
      onApply={onApply}
      onReset={onReset}
      title="Bộ lọc nâng cao Lô gạch & Thông số kỹ thuật"
      width={440}
    >
      <div className="flex flex-col gap-4">
        <div>
          <label className="block mb-1.5 text-xs font-semibold text-text-muted">
            Trạng thái chất lượng KCS
          </label>
          <Select
            value={draftQuality}
            onChange={(val) => setDraftQuality(val as string)}
            options={[
              { value: 'all', label: 'Tất cả trạng thái chất lượng' },
              { value: 'normal', label: 'Bình thường (Đạt chuẩn KCS, cho xuất bán)' },
              { value: 'monitoring', label: 'Theo dõi (> 90 ngày / Nghi vấn)' },
              { value: 'quarantine', label: 'Phong toả (Chặn xuất bán hoàn toàn)' },
            ]}
            className="w-full h-10!"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Độ biến màu (Shade)
            </label>
            <Select
              value={draftShade}
              onChange={(val) => setDraftShade(val as string)}
              options={[
                { value: 'all', label: 'Tất cả (V1 - V4)' },
                { value: 'V1', label: 'V1: Đồng nhất' },
                { value: 'V2', label: 'V2: Biến đổi nhẹ' },
                { value: 'V3', label: 'V3: Vân tự nhiên' },
                { value: 'V4', label: 'V4: Biến đổi mạnh' },
              ]}
              className="w-full"
            />
          </div>
          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Phẩm cấp gạch
            </label>
            <Select
              value={draftGrade}
              onChange={(val) => setDraftGrade(val as string)}
              options={[
                { value: 'all', label: 'Tất cả phẩm cấp' },
                { value: 'A1', label: 'A1 (Loại 1 - Xuất sắc)' },
                { value: 'A2', label: 'A2 (Loại 2 - Có tì vết)' },
                { value: 'B', label: 'B (Hàng thứ phẩm)' },
              ]}
              className="w-full"
            />
          </div>
        </div>

        <div>
          <label className="block mb-1.5 text-xs font-semibold text-text-muted">
            Nhà sản xuất / Thương hiệu
          </label>
          <Select
            value={draftBrand}
            onChange={(val) => setDraftBrand(val as string)}
            options={[
              { value: 'all', label: 'Tất cả nhà sản xuất' },
              { value: 'Prime', label: 'Tập đoàn Prime Group' },
              { value: 'Viglacera', label: 'Tổng công ty Viglacera' },
              { value: 'Taicera', label: 'Gạch Taicera' },
              { value: 'Đồng Tâm', label: 'Gạch Đồng Tâm' },
              { value: 'Catalan', label: 'Catalan Ceramics' },
              { value: 'Eurotile', label: 'Eurotile Kiệt tác' },
            ]}
            className="w-full"
          />
        </div>

        <div className="pt-2 border-t border-border-divider">
          <label className="block mb-2 text-xs font-semibold text-text-muted">
            Tiêu chí lọc tồn kho & Luân chuyển
          </label>
          <div className="space-y-2.5 rounded-lg border border-border-divider bg-bg-neutral/40 p-3">
            <div>
              <Checkbox
                checked={draftInStockOnly}
                onChange={(e) => setDraftInStockOnly(e.target.checked)}
              >
                <span className="text-xs font-medium text-text-main">
                  Chỉ hiện lô còn tồn kho (&gt; 0 hộp)
                </span>
              </Checkbox>
            </div>

            <div>
              <Checkbox
                checked={draftOddOnly}
                onChange={(e) => setDraftOddOnly(e.target.checked)}
              >
                <span className="text-xs font-semibold text-text-main">
                  Chỉ hiện lô lẻ cần xả khuyến mãi (&lt; {oddLotThreshold} m²)
                </span>
              </Checkbox>
            </div>

            <div>
              <Checkbox
                checked={draftAgingOnly}
                onChange={(e) => setDraftAgingOnly(e.target.checked)}
              >
                <span className="text-xs font-medium text-text-main">
                  Lô tồn kho lâu (&gt; 90 ngày) - Ưu tiên FIFO
                </span>
              </Checkbox>
            </div>

            <div>
              <Checkbox
                checked={draftDamagedOnly}
                onChange={(e) => setDraftDamagedOnly(e.target.checked)}
              >
                <span className="text-xs font-semibold text-status-error flex items-center gap-1.5">
                  <ExclamationCircleOutlined /> Lô phong toả (Quarantine - Chặn xuất)
                </span>
              </Checkbox>
            </div>
          </div>
        </div>
      </div>
    </AdvancedSearchDrawer>
  );
});

LotsSearchDrawer.displayName = 'LotsSearchDrawer';
