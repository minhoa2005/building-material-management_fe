import React from 'react';
import { ThunderboltOutlined, WarningOutlined } from '@ant-design/icons';
import { AdvancedSearchDrawer, Checkbox, Select } from '@shared/ui';

interface ReplenishmentSearchDrawerProps {
  open: boolean;
  onClose: () => void;
  onApply: () => void;
  onReset: () => void;
  draftWarehouse: string;
  setDraftWarehouse: (value: string) => void;
  draftPriority: string;
  setDraftPriority: (value: string) => void;
  draftSupplier: string;
  setDraftSupplier: (value: string) => void;
  draftUrgentOnly: boolean;
  setDraftUrgentOnly: (value: boolean) => void;
  draftOverdueOnly: boolean;
  setDraftOverdueOnly: (value: boolean) => void;
  draftHighValueOnly: boolean;
  setDraftHighValueOnly: (value: boolean) => void;
  overdueCount: number;
}

export const ReplenishmentSearchDrawer: React.FC<ReplenishmentSearchDrawerProps> = React.memo(
  ({
    open,
    onClose,
    onApply,
    onReset,
    draftWarehouse,
    setDraftWarehouse,
    draftPriority,
    setDraftPriority,
    draftSupplier,
    setDraftSupplier,
    draftUrgentOnly,
    setDraftUrgentOnly,
    draftOverdueOnly,
    setDraftOverdueOnly,
    draftHighValueOnly,
    setDraftHighValueOnly,
    overdueCount,
  }) => {
    return (
      <AdvancedSearchDrawer
        open={open}
        onClose={onClose}
        onApply={onApply}
        onReset={onReset}
        title="Tìm kiếm nâng cao Yêu cầu bổ sung"
        width={420}
      >
        <div className="flex flex-col gap-4">
          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Kho yêu cầu bổ sung
            </label>
            <Select
              value={draftWarehouse}
              onChange={(v) => setDraftWarehouse(v as string)}
              options={[
                { value: 'all', label: 'Tất cả các kho hàng' },
                { value: 'Hà Nội', label: 'Kho Hà Nội (Kho Tổng)' },
                { value: 'Đông Anh', label: 'Kho Đông Anh' },
                { value: 'Cầu Giấy', label: 'Kho Phân Phối Cầu Giấy' },
                { value: 'Miền Nam', label: 'Kho Miền Nam (Bình Dương)' },
              ]}
              className="w-full h-10!"
            />
          </div>

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Mức độ ưu tiên
            </label>
            <Select
              value={draftPriority}
              onChange={(v) => setDraftPriority(v as string)}
              options={[
                { value: 'all', label: 'Tất cả mức độ' },
                { value: 'urgent', label: 'Cấp bách (Nguy cơ đứt hàng)' },
                { value: 'high', label: 'Ưu tiên cao' },
                { value: 'normal', label: 'Tiêu chuẩn (Định kỳ)' },
              ]}
              className="w-full h-10!"
            />
          </div>

          <div>
            <label className="block mb-1.5 text-xs font-semibold text-text-muted">
              Nhà máy cung ứng mục tiêu
            </label>
            <Select
              value={draftSupplier}
              onChange={(v) => setDraftSupplier(v as string)}
              options={[
                { value: 'all', label: 'Tất cả nhà máy' },
                { value: 'Prime', label: 'Tập đoàn Prime Group' },
                { value: 'Taicera', label: 'Gạch Taicera' },
                { value: 'Viglacera', label: 'Tổng công ty Viglacera' },
                { value: 'Đồng Tâm', label: 'Gạch Đồng Tâm' },
                { value: 'Catalan', label: 'Catalan Ceramics' },
              ]}
              className="w-full h-10!"
            />
          </div>

          <div className="pt-2 border-t border-border-divider">
            <label className="block mb-2 text-xs font-semibold text-text-muted">
              Tiêu chí lọc khẩn cấp &amp; Ngân sách
            </label>
            <div className="space-y-2.5 rounded-lg border border-border-divider bg-bg-neutral/40 p-3">
              <div>
                <Checkbox
                  checked={draftUrgentOnly}
                  onChange={(e) => setDraftUrgentOnly(e.target.checked)}
                >
                  <span className="text-xs font-semibold text-status-error flex items-center gap-1.5">
                    <ThunderboltOutlined /> Chỉ hiện yêu cầu cấp bách (cạn tồn &lt; 7 ngày)
                  </span>
                </Checkbox>
              </div>

              <div>
                <Checkbox
                  checked={draftOverdueOnly}
                  onChange={(e) => setDraftOverdueOnly(e.target.checked)}
                >
                  <span className="text-xs font-semibold text-status-error flex items-center gap-1.5">
                    <WarningOutlined /> Quá hạn cảnh báo 48h ({overdueCount} phiếu)
                  </span>
                </Checkbox>
              </div>

              <div>
                <Checkbox
                  checked={draftHighValueOnly}
                  onChange={(e) => setDraftHighValueOnly(e.target.checked)}
                >
                  <span className="text-xs font-medium text-text-main">
                    Dự toán ngân sách lớn (&gt; 100 triệu VNĐ)
                  </span>
                </Checkbox>
              </div>
            </div>
          </div>
        </div>
      </AdvancedSearchDrawer>
    );
  },
);

ReplenishmentSearchDrawer.displayName = 'ReplenishmentSearchDrawer';
