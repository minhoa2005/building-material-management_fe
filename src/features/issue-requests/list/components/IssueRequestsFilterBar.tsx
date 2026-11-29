import React from 'react';
import { SearchFilterInput, Tag, Button, Checkbox } from '@shared/ui';
import { CloseOutlined, RedoOutlined } from '@ant-design/icons';

interface FilterTag {
  key: string;
  label: string;
  onRemove: () => void;
}

interface IssueRequestsFilterBarProps {
  isWarehouse: boolean;
  isSales: boolean;
  quickStatusTab: string;
  setQuickStatusTab: (status: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onlyMyRequests: boolean;
  setOnlyMyRequests: (val: boolean) => void;
  onOpenDrawer: () => void;
  activeFilterTags: FilterTag[];
  onResetFilters: () => void;
}

export const IssueRequestsFilterBar: React.FC<IssueRequestsFilterBarProps> = React.memo(({
  isWarehouse,
  isSales,
  quickStatusTab,
  setQuickStatusTab,
  searchQuery,
  setSearchQuery,
  onlyMyRequests,
  setOnlyMyRequests,
  onOpenDrawer,
  activeFilterTags,
  onResetFilters,
}) => {
  const statusTabs = React.useMemo(() => {
    if (isWarehouse) {
      return [
        { key: 'all', label: 'Tất cả' },
        { key: 'pending', label: 'Chờ xuất kho' },
        { key: 'picking', label: 'Đang soạn hàng' },
        { key: 'dispatched', label: 'Đã xuất kho' },
      ];
    }
    return [
      { key: 'all', label: 'Tất cả' },
      { key: 'pending', label: 'Chờ xuất kho' },
      { key: 'picking', label: 'Đang soạn hàng' },
      { key: 'dispatched', label: 'Đã xuất kho' },
      { key: 'delivered', label: 'Đã giao' },
      { key: 'draft', label: 'Bản nháp' },
      { key: 'cancelled', label: 'Đã huỷ' },
    ];
  }, [isWarehouse]);

  return (
    <div className="space-y-3">
      {/* Top Filter Bar: Tabs on left, Quick Toggles & Search on right */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Quick Status Tabs */}
        <div className="flex flex-wrap items-center gap-2 overflow-x-auto pb-1 text-xs sm:pb-0">
          {statusTabs.map((tab) => {
            const isActive = quickStatusTab === tab.key;
            return (
              <Button
                key={tab.key}
                htmlType="button"
                variant={isActive ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setQuickStatusTab(tab.key)}
                className={`h-8! px-3 rounded-md text-xs font-medium transition-colors ${
                  isActive
                    ? '!bg-brand !text-white shadow-sm'
                    : 'text-text-secondary hover:bg-bg-brand-soft! hover:text-brand! border border-border-divider'
                }`}
              >
                {tab.label}
              </Button>
            );
          })}
        </div>

        {/* Right side: Only My Requests + SearchFilterInput */}
        <div className="flex flex-wrap items-center justify-end gap-3">
          {isSales && (
            <div className="flex items-center rounded-md border border-border-divider bg-bg-card px-3 py-2">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-text-secondary select-none">
                <Checkbox
                  checked={onlyMyRequests}
                  onChange={(e) => setOnlyMyRequests(e.target.checked)}
                />
                <span>Chỉ yêu cầu của tôi</span>
              </label>
            </div>
          )}

          <SearchFilterInput
            value={searchQuery}
            onChange={setSearchQuery}
            onOpenFilter={onOpenDrawer}
            hasActiveFilter={activeFilterTags.length > 0}
            placeholder={
              isWarehouse
                ? 'Tìm mã phiếu, khách, SĐT, SKU...'
                : 'Tìm mã yêu cầu, khách hàng, SĐT...'
            }
            width={320}
          />
        </div>
      </div>

      {/* Active Filter Tags */}
      {activeFilterTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <span className="text-text-muted font-medium">Bộ lọc đang áp dụng:</span>
          {activeFilterTags.map((tag) => (
            <Tag
              key={tag.key}
              closable
              onClose={tag.onRemove}
              closeIcon={<CloseOutlined className="text-(length:--font-size-sm) text-text-muted hover:text-text-main" />}
              className="inline-flex items-center gap-2 rounded-md border border-brand/20 bg-bg-brand-soft px-3 py-1 text-xs font-medium text-brand"
            >
              {tag.label}
            </Tag>
          ))}
          <Button
            type="ghost"
            variant="ghost"
            size="sm"
            onClick={onResetFilters}
            className="h-6! px-2! flex items-center gap-1 text-(length:--font-size-sm) text-text-muted hover:text-status-danger cursor-pointer"
          >
            <RedoOutlined className="text-(length:--font-size-sm)" />
            Xoá bộ lọc
          </Button>
        </div>
      )}
    </div>
  );
});

IssueRequestsFilterBar.displayName = 'IssueRequestsFilterBar';
