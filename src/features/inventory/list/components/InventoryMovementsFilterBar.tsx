import { CloseCircleOutlined } from '@ant-design/icons';
import type { FC } from 'react';

import { Button, SearchFilterInput, Tag } from '@shared/ui';

import type { MovementDocType } from '@features/inventory/movementTypes';

export interface InventoryMovementsFilterBarProps {
  activeDocTypeTab: 'all' | MovementDocType;
  onSelectDocTypeTab: (tab: 'all' | MovementDocType) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  hasActiveAdvancedFilters: boolean;
  onOpenAdvancedDrawer: () => void;
  activeFilterTags: Array<{ key: string; label: string; onRemove: () => void }>;
  onClearAllFilters: () => void;
}

export const InventoryMovementsFilterBar: FC<InventoryMovementsFilterBarProps> = ({
  activeDocTypeTab,
  onSelectDocTypeTab,
  searchQuery,
  onSearchChange,
  hasActiveAdvancedFilters,
  onOpenAdvancedDrawer,
  activeFilterTags,
  onClearAllFilters,
}) => {
  const tabs: Array<{ key: 'all' | MovementDocType; label: string }> = [
    { key: 'all', label: 'Tất cả' },
    { key: 'receipt', label: 'Nhập kho' },
    { key: 'issue', label: 'Xuất kho' },
    { key: 'location_move', label: 'Chuyển vị trí' },
    { key: 'transfer', label: 'Chuyển kho' },
    { key: 'adjustment', label: 'Điều chỉnh' },
    { key: 'stocktake', label: 'Kiểm kê' },
    { key: 'customer_return', label: 'Khách trả' },
    { key: 'supplier_return', label: 'Trả NCC' },
    { key: 'status_change', label: 'Đổi trạng thái' },
  ];

  return (
    <div className="space-y-3">
      {/* Top row: Quick Tabs on Left, SearchFilterInput on Right */}
      <div className="flex flex-col items-stretch justify-between gap-3 xl:flex-row xl:items-center">
        {/* Quick DocType Tabs */}
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-50/70 p-1 text-xs">
          {tabs.map((tab) => {
            const isActive = activeDocTypeTab === tab.key;
            return (
              <Button
                key={tab.key}
                variant={isActive ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => onSelectDocTypeTab(tab.key)}
                className={`flex items-center gap-1.5 px-2.5! py-1! text-xs font-medium transition-all ${
                  isActive
                    ? 'font-bold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
              </Button>
            );
          })}
        </div>

        {/* SearchFilterInput căn bên phải */}
        <div className="flex items-center justify-end">
          <SearchFilterInput
            value={searchQuery}
            onChange={onSearchChange}
            onOpenFilter={onOpenAdvancedDrawer}
            hasActiveFilter={hasActiveAdvancedFilters}
            placeholder="Tìm theo mã biến động, chứng từ, SKU, lô, kho..."
            width={380}
            className="w-full sm:w-[380px]"
          />
        </div>
      </div>

      {/* Bottom row: Active Filter Tags */}
      {activeFilterTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <span className="font-medium text-slate-500">Đang lọc theo:</span>
          {activeFilterTags.map((tag) => (
            <Tag
              key={tag.key}
              closable
              onClose={(e) => {
                e.preventDefault();
                tag.onRemove();
              }}
              color="blue"
              className="flex items-center gap-1 py-0.5 text-xs font-medium"
            >
              {tag.label}
            </Tag>
          ))}
          <Button
            size="sm"
            variant="ghost"
            icon={<CloseCircleOutlined />}
            onClick={onClearAllFilters}
            className="text-xs text-rose-600 hover:text-rose-700"
          >
            Xóa tất cả
          </Button>
        </div>
      )}
    </div>
  );
};

