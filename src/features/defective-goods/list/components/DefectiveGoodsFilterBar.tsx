import React from 'react';
import { Button, SearchFilterInput, Tag } from '@shared/ui';
import type { DefectiveGoodStatus } from '@features/defective-goods/defectiveGoodTypes';

export interface DefectiveGoodsFilterBarProps {
  activeTab: 'all' | DefectiveGoodStatus;
  onSelectTab: (tab: 'all' | DefectiveGoodStatus) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  hasActiveAdvancedFilters: boolean;
  onOpenAdvancedDrawer: () => void;
  activeFilterTags: { key: string; label: string; onRemove: () => void }[];
  onClearAllFilters: () => void;
  stats: {
    totalCount: number;
    pendingCount: number;
    processingCount: number;
    resolvedCount: number;
  };
}

export const DefectiveGoodsFilterBar: React.FC<DefectiveGoodsFilterBarProps> = ({
  activeTab,
  onSelectTab,
  searchQuery,
  onSearchChange,
  hasActiveAdvancedFilters,
  onOpenAdvancedDrawer,
  activeFilterTags,
  onClearAllFilters,
  stats,
}) => {
  const tabs = [
    { key: 'all', label: 'Tất cả', count: stats.totalCount },
    { key: 'pending', label: 'Chờ xử lý', count: stats.pendingCount },
    { key: 'processing', label: 'Đang xử lý', count: stats.processingCount },
    { key: 'resolved', label: 'Đã giải quyết', count: stats.resolvedCount },
  ];

  return (
    <div className="space-y-3">
      {/* Top row: Status Tabs on Left, SearchFilterInput on Right */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-bg-neutral/60 rounded-xl border border-border-divider text-xs">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <Button
                key={tab.key}
                variant={isActive ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => onSelectTab(tab.key as 'all' | DefectiveGoodStatus)}
                className={`px-3! py-1! rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
                  isActive
                    ? 'font-bold shadow-xs'
                    : 'text-text-secondary hover:text-text-main'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                    isActive
                      ? 'bg-white/20 text-white font-bold'
                      : 'bg-bg-neutral text-text-muted'
                  }`}
                >
                  {tab.count}
                </span>
              </Button>
            );
          })}
        </div>

        {/* SearchFilterInput (Right aligned) */}
        <div className="flex items-center justify-end">
          <SearchFilterInput
            value={searchQuery}
            onChange={onSearchChange}
            onOpenFilter={onOpenAdvancedDrawer}
            placeholder="Tìm mã biên bản, SKU, lô, vị trí, chứng từ..."
            width={340}
            hasActiveFilter={hasActiveAdvancedFilters}
            className="w-full sm:w-[340px]"
          />
        </div>
      </div>

      {/* Bottom row: Active filter tags (if any) */}
      {activeFilterTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-border-divider/50">
          <span className="text-xs text-text-muted font-medium">Bộ lọc đang áp dụng:</span>
          {activeFilterTags.map((tag) => (
            <Tag
              key={tag.key}
              closable
              onClose={tag.onRemove}
              className="rounded-full px-2.5 py-0.5 text-xs bg-brand-light text-brand border border-border-brand/30 flex items-center gap-1 font-medium"
            >
              {tag.label}
            </Tag>
          ))}
          <Button
            variant="ghost"
            size="sm"
            onClick={onClearAllFilters}
            className="text-xs text-text-secondary hover:text-status-error px-1.5!"
          >
            Xoá tất cả
          </Button>
        </div>
      )}
    </div>
  );
};

