import React from 'react';
import { AdvancedSearchDrawer, Checkbox, Select } from '@shared/ui';

interface TransfersSearchDrawerProps {
  open: boolean;
  onClose: () => void;
  onApply: () => void;
  onReset: () => void;
  draftFromWh: string;
  setDraftFromWh: (v: string) => void;
  draftToWh: string;
  setDraftToWh: (v: string) => void;
  draftResolution: string;
  setDraftResolution: (v: string) => void;
  draftDiscrepancyOnly: boolean;
  setDraftDiscrepancyOnly: (v: boolean) => void;
  warehouseOptions: string[];
}

export const TransfersSearchDrawer: React.FC<TransfersSearchDrawerProps> = React.memo(({
  open,
  onClose,
  onApply,
  onReset,
  draftFromWh,
  setDraftFromWh,
  draftToWh,
  setDraftToWh,
  draftResolution,
  setDraftResolution,
  draftDiscrepancyOnly,
  setDraftDiscrepancyOnly,
  warehouseOptions,
}) => {
  return (
    <AdvancedSearchDrawer
      open={open}
      onClose={onClose}
      onApply={onApply}
      onReset={onReset}
      title="Tìm kiếm & Bộ lọc nâng cao Chuyển Kho"
      width={400}
    >
      <div className="flex flex-col gap-4 text-xs">
        <div>
          <label className="block mb-1.5 font-semibold text-text-muted">
            Kho xuất hàng (Nguồn)
          </label>
          <Select
            value={draftFromWh}
            onChange={(v) => setDraftFromWh(v as string)}
            options={[
              { value: 'all', label: 'Tất cả kho xuất' },
              ...warehouseOptions.map((w) => ({ value: w, label: w })),
            ]}
            className="w-full !h-10"
          />
        </div>

        <div>
          <label className="block mb-1.5 font-semibold text-text-muted">
            Kho đích nhận hàng
          </label>
          <Select
            value={draftToWh}
            onChange={(v) => setDraftToWh(v as string)}
            options={[
              { value: 'all', label: 'Tất cả kho nhận' },
              ...warehouseOptions.map((w) => ({ value: w, label: w })),
            ]}
            className="w-full !h-10"
          />
        </div>

        <div>
          <label className="block mb-1.5 font-semibold text-text-muted">
            Hướng phân định trách nhiệm
          </label>
          <Select
            value={draftResolution}
            onChange={(v) => setDraftResolution(v as string)}
            options={[
              { value: 'all', label: 'Tất cả hướng xử lý' },
              { value: 'transit_damage', label: 'Vỡ do vận chuyển (chuyển hàng hư hỏng)' },
              { value: 'source_loss', label: 'Thất thoát kho nguồn (kho xuất chịu chi phí)' },
              { value: 'dest_excess', label: 'Nhận thừa kho đích (nhập thêm vào tồn kho)' },
              { value: 'tone_calibre_mismatch', label: 'Sai Tone/Calibre (chuyển trả kho tổng)' },
              { value: 'recount', label: 'Yêu cầu kiểm đếm lại lần 2' },
            ]}
            className="w-full !h-10"
          />
        </div>

        <div className="pt-2 border-t border-border-divider">
          <Checkbox
            checked={draftDiscrepancyOnly}
            onChange={(e) => setDraftDiscrepancyOnly(e.target.checked)}
            className="font-semibold text-status-error"
          >
            Chỉ xem các chuyến có chênh lệch tồn kho
          </Checkbox>
        </div>
      </div>
    </AdvancedSearchDrawer>
  );
});

TransfersSearchDrawer.displayName = 'TransfersSearchDrawer';
