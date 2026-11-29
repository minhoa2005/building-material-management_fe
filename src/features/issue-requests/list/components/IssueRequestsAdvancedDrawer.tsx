import React from 'react';
import { AdvancedSearchDrawer, Select, Input } from '@shared/ui';
import type { Warehouse } from '@features/warehouses/types';
import type { IssueRequestsFilterState } from '../hooks/useIssueRequestsList';

interface IssueRequestsAdvancedDrawerProps {
  open: boolean;
  onClose: () => void;
  onApply: () => void;
  onReset: () => void;
  draftFilters: IssueRequestsFilterState;
  setDraftFilters: React.Dispatch<React.SetStateAction<IssueRequestsFilterState>>;
  warehouses: Warehouse[];
  isWarehouse: boolean;
}

export const IssueRequestsAdvancedDrawer: React.FC<IssueRequestsAdvancedDrawerProps> = React.memo(({
  open,
  onClose,
  onApply,
  onReset,
  draftFilters,
  setDraftFilters,
  warehouses,
  isWarehouse,
}) => {
  const statusOptions = React.useMemo(() => {
    if (isWarehouse) {
      return [
        { value: 'all', label: 'Tất cả trạng thái cần xử lý' },
        { value: 'pending', label: 'Chờ xuất kho' },
        { value: 'picking', label: 'Đang soạn hàng' },
        { value: 'dispatched', label: 'Đã xuất kho' },
        { value: 'delivered', label: 'Đã giao' },
        { value: 'cancelled', label: 'Đã huỷ' },
      ];
    }
    return [
      { value: 'all', label: 'Tất cả trạng thái' },
      { value: 'draft', label: 'Nháp (chưa gửi kho)' },
      { value: 'pending', label: 'Chờ xuất kho' },
      { value: 'picking', label: 'Đang soạn hàng' },
      { value: 'dispatched', label: 'Đã xuất kho' },
      { value: 'delivered', label: 'Đã giao thành công' },
      { value: 'cancelled', label: 'Đã huỷ' },
    ];
  }, [isWarehouse]);

  const warehouseOptions = React.useMemo(() => {
    return [
      { value: 'all', label: 'Tất cả kho xuất' },
      ...warehouses.map((w) => ({ value: w.id, label: w.name })),
    ];
  }, [warehouses]);

  const priorityOptions = [
    { value: 'all', label: 'Tất cả mức độ ưu tiên' },
    { value: 'normal', label: 'Bình thường' },
    { value: 'urgent', label: 'Gấp (Ưu tiên xuất trước)' },
  ];

  return (
    <AdvancedSearchDrawer
      open={open}
      onClose={onClose}
      onApply={onApply}
      onReset={onReset}
      title="Bộ Lọc Nâng Cao Yêu Cầu Xuất Kho"
      width={420}
    >
      <div className="flex flex-col gap-4 text-xs">
        {/* Status */}
        <div>
          <label className="mb-2 block font-semibold text-text-secondary">
            Trạng thái xử lý
          </label>
          <Select
            value={draftFilters.status}
            onChange={(val) =>
              setDraftFilters((prev) => ({ ...prev, status: val as string }))
            }
            options={statusOptions}
            className="w-full h-9! text-xs"
          />
        </div>

        {/* Warehouse */}
        <div>
          <label className="mb-2 block font-semibold text-text-secondary">
            Kho xuất hàng
          </label>
          <Select
            value={draftFilters.warehouseId}
            disabled={isWarehouse}
            onChange={(val) =>
              setDraftFilters((prev) => ({ ...prev, warehouseId: val as string }))
            }
            options={warehouseOptions}
            className="w-full h-9! text-xs"
          />
          {isWarehouse && (
            <p className="mt-1 text-(length:--font-size-sm) text-text-muted italic">
              * Nhân viên kho chỉ lọc trong kho được phân công trực thuộc.
            </p>
          )}
        </div>

        {/* Priority */}
        <div>
          <label className="mb-2 block font-semibold text-text-secondary">
            Mức độ ưu tiên
          </label>
          <Select
            value={draftFilters.priority}
            onChange={(val) =>
              setDraftFilters((prev) => ({ ...prev, priority: val as string }))
            }
            options={priorityOptions}
            className="w-full h-9! text-xs"
          />
        </div>

        {/* Created date range */}
        <div className="rounded-md border border-border-divider bg-bg-card p-3 space-y-2">
          <span className="block font-semibold text-text-main">
            Khoảng ngày lập yêu cầu
          </span>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="mb-1 block text-(length:--font-size-sm) text-text-muted">Từ ngày</span>
              <Input
                type="date"
                value={draftFilters.fromDate}
                onChange={(e) =>
                  setDraftFilters((prev) => ({ ...prev, fromDate: e.target.value }))
                }
                className="w-full h-8! text-xs"
              />
            </div>
            <div>
              <span className="mb-1 block text-(length:--font-size-sm) text-text-muted">Đến ngày</span>
              <Input
                type="date"
                value={draftFilters.toDate}
                onChange={(e) =>
                  setDraftFilters((prev) => ({ ...prev, toDate: e.target.value }))
                }
                className="w-full h-8! text-xs"
              />
            </div>
          </div>
        </div>

        {/* Delivery date range */}
        <div className="rounded-md border border-border-divider bg-bg-card p-3 space-y-2">
          <span className="block font-semibold text-text-main">
            Khoảng ngày hẹn giao hàng
          </span>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="mb-1 block text-(length:--font-size-sm) text-text-muted">Từ ngày</span>
              <Input
                type="date"
                value={draftFilters.fromDeliveryDate}
                onChange={(e) =>
                  setDraftFilters((prev) => ({
                    ...prev,
                    fromDeliveryDate: e.target.value,
                  }))
                }
                className="w-full h-8! text-xs"
              />
            </div>
            <div>
              <span className="mb-1 block text-(length:--font-size-sm) text-text-muted">Đến ngày</span>
              <Input
                type="date"
                value={draftFilters.toDeliveryDate}
                onChange={(e) =>
                  setDraftFilters((prev) => ({
                    ...prev,
                    toDeliveryDate: e.target.value,
                  }))
                }
                className="w-full h-8! text-xs"
              />
            </div>
          </div>
        </div>
      </div>
    </AdvancedSearchDrawer>
  );
});

IssueRequestsAdvancedDrawer.displayName = 'IssueRequestsAdvancedDrawer';

