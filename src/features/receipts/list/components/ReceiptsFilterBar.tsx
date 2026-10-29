import React from 'react';
import { Button, SearchFilterInput, Tabs, Tag } from '@shared/ui';
import type { ActiveFilterTag } from '../hooks/useReceiptsList';

export interface ReceiptsFilterBarProps {
  statusTab: string;
  onSelectStatusTab: (status: string) => void;
  tabCounts: Record<string, number>;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  hasActiveAdvancedFilters: boolean;
  onOpenAdvancedDrawer: () => void;
  activeFilterTags: ActiveFilterTag[];
  onClearAllFilters: () => void;
}

export const ReceiptsFilterBar: React.FC<ReceiptsFilterBarProps> = ({
  statusTab,
  onSelectStatusTab,
  tabCounts,
  searchQuery,
  onSearchChange,
  hasActiveAdvancedFilters,
  onOpenAdvancedDrawer,
  activeFilterTags,
  onClearAllFilters,
}) => {
  const tabItems = [
    {
      key: 'all',
      label: `Tất cả (${tabCounts.all ?? 0})`,
    },
    {
      key: 'draft',
      label: `Nháp (${tabCounts.draft ?? 0})`,
    },
    {
      key: 'inspecting',
      label: `Đang kiểm hàng (${tabCounts.inspecting ?? 0})`,
    },
    {
      key: 'discrepancy_pending',
      label: `Chờ xử lý chênh lệch (${tabCounts.discrepancy_pending ?? 0})`,
    },
    {
      key: 'completed',
      label: `Hoàn tất (${tabCounts.completed ?? 0})`,
    },
    {
      key: 'cancelled',
      label: `Đã huỷ (${tabCounts.cancelled ?? 0})`,
    },
  ];

  return (
    <div className="space-y-3">
      {/* Tab trạng thái nhanh & Thanh tìm kiếm căn phải */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-2">
        <div className="flex-1 overflow-x-auto">
          <Tabs
            activeKey={statusTab}
            onChange={onSelectStatusTab}
            items={tabItems}
            className="custom-filter-tabs [&_.ant-tabs-nav]:mb-0"
          />
        </div>

        <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
          <SearchFilterInput
            value={searchQuery}
            onChange={onSearchChange}
            onOpenFilter={onOpenAdvancedDrawer}
            hasActiveFilter={hasActiveAdvancedFilters}
            placeholder="Tìm mã phiếu, PO, chứng từ NCC..."
            width={340}
          />
        </div>
      </div>

      {/* Tags các tiêu chí lọc nâng cao đang áp dụng */}
      {(activeFilterTags.length > 0 || searchQuery) && (
        <div className="flex items-center flex-wrap gap-2 text-xs">
          <span className="text-slate-500 font-medium">Bộ lọc đang áp dụng:</span>

          {searchQuery && (
            <Tag
              closable
              onClose={() => onSearchChange('')}
              className="bg-slate-100 text-slate-700 border-slate-300"
            >
              Từ khoá: &quot;{searchQuery}&quot;
            </Tag>
          )}

          {activeFilterTags.map((tag) => (
            <Tag
              key={tag.key}
              closable
              onClose={tag.onRemove}
              className="bg-indigo-50 text-[#11025e] border-indigo-200 font-medium"
            >
              {tag.label}
            </Tag>
          ))}

          <Button
            type="link"
            size="small"
            onClick={onClearAllFilters}
            className="text-xs text-red-600 hover:text-red-700 p-0 h-auto font-medium"
          >
            Xoá tất cả
          </Button>
        </div>
      )}
    </div>
  );
};
