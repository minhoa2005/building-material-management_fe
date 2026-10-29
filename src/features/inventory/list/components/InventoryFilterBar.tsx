import {
  AppstoreOutlined,
  CloseCircleOutlined,
  EnvironmentOutlined,
  TableOutlined,
} from '@ant-design/icons';
import type { FC } from 'react';

import { Button, SearchFilterInput, Tag } from '@shared/ui';

import type { InventoryViewMode } from '@features/inventory/inventoryTypes';

export interface InventoryFilterBarProps {
  isSales: boolean;
  canGroup: boolean;
  activeStatusTab: string;
  onSelectStatusTab: (status: string) => void;
  viewMode: InventoryViewMode;
  onViewModeChange: (mode: InventoryViewMode) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  hasActiveAdvancedFilters: boolean;
  onOpenAdvancedDrawer: () => void;
  activeFilterTags: Array<{ key: string; label: string; onRemove: () => void }>;
  onClearAllFilters: () => void;
}

export const InventoryFilterBar: FC<InventoryFilterBarProps> = ({
  isSales,
  canGroup,
  activeStatusTab,
  onSelectStatusTab,
  viewMode,
  onViewModeChange,
  searchQuery,
  onSearchChange,
  hasActiveAdvancedFilters,
  onOpenAdvancedDrawer,
  activeFilterTags,
  onClearAllFilters,
}) => {
  const statusTabs = isSales
    ? [
        { key: 'all', label: 'Tất cả trạng thái' },
        { key: 'available', label: 'Khả dụng' },
        { key: 'reserved', label: 'Giữ chỗ' },
      ]
    : [
        { key: 'all', label: 'Tất cả trạng thái' },
        { key: 'available', label: 'Khả dụng' },
        { key: 'reserved', label: 'Giữ chỗ' },
        { key: 'pending', label: 'Chờ xử lý' },
        { key: 'damaged', label: 'Hư hỏng' },
      ];

  return (
    <div className="space-y-3">
      {/* Top row: Status Tabs & Grouping Toggle on Left, SearchFilterInput on Right */}
      <div className="flex flex-col items-stretch justify-between gap-3 xl:flex-row xl:items-center">
        <div className="flex flex-wrap items-center gap-3">
          {/* Status Tabs */}
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-50/70 p-1 text-xs">
            {statusTabs.map((tab) => {
              const isActive = activeStatusTab === tab.key;
              return (
                <Button
                  key={tab.key}
                  variant={isActive ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => onSelectStatusTab(tab.key)}
                  className={`flex items-center gap-1.5 px-3! py-1! text-xs font-medium transition-all ${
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

          {/* Grouping Toggle (Warehouse / Owner) */}
          {canGroup && (
            <div className="flex items-center gap-1 rounded-xl border border-slate-200/80 bg-white p-1 text-xs shadow-2xs">
              <span className="px-2 text-slate-400 font-medium text-[11px]">Chế độ xem:</span>
              <Button
                size="sm"
                variant={viewMode === 'by_product' ? 'outline' : 'ghost'}
                icon={<AppstoreOutlined />}
                onClick={() => onViewModeChange('by_product')}
                className={`px-2.5! py-1! text-xs ${
                  viewMode === 'by_product'
                    ? '!border-brand-primary font-bold text-brand-primary'
                    : 'text-slate-600'
                }`}
              >
                Theo sản phẩm
              </Button>
              <Button
                size="sm"
                variant={viewMode === 'by_location' ? 'outline' : 'ghost'}
                icon={<EnvironmentOutlined />}
                onClick={() => onViewModeChange('by_location')}
                className={`px-2.5! py-1! text-xs ${
                  viewMode === 'by_location'
                    ? '!border-brand-primary font-bold text-brand-primary'
                    : 'text-slate-600'
                }`}
              >
                Theo vị trí
              </Button>
              <Button
                size="sm"
                variant={viewMode === 'flat' ? 'outline' : 'ghost'}
                icon={<TableOutlined />}
                onClick={() => onViewModeChange('flat')}
                className={`px-2.5! py-1! text-xs ${
                  viewMode === 'flat'
                    ? '!border-brand-primary font-bold text-brand-primary'
                    : 'text-slate-600'
                }`}
              >
                Bảng phẳng
              </Button>
            </div>
          )}
        </div>

        {/* SearchFilterInput căn bên phải */}
        <div className="flex items-center justify-end">
          <SearchFilterInput
            value={searchQuery}
            onChange={onSearchChange}
            onOpenFilter={onOpenAdvancedDrawer}
            hasActiveFilter={hasActiveAdvancedFilters}
            placeholder="Tìm SKU, tên gạch, lô, tone, cỡ, vị trí..."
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
            Xóa tất cả bộ lọc
          </Button>
        </div>
      )}
    </div>
  );
};

