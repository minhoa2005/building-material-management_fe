import React from 'react';
import { SearchFilterInput, Tag } from '@shared/ui';
import type { ActiveFilterTag } from '../hooks/useCustomerReturnsList';

export interface CustomerReturnsFilterBarProps {
  activeTab: string;
  onSelectTab: (tab: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  hasActiveAdvancedFilters: boolean;
  onOpenAdvancedDrawer: () => void;
  activeFilterTags: ActiveFilterTag[];
  onClearAllFilters: () => void;
}

export const CustomerReturnsFilterBar: React.FC<CustomerReturnsFilterBarProps> = React.memo(({
  activeTab,
  onSelectTab,
  searchQuery,
  onSearchChange,
  hasActiveAdvancedFilters,
  onOpenAdvancedDrawer,
  activeFilterTags,
  onClearAllFilters,
}) => {
  const tabs = [
    { key: 'all', label: 'Tất cả' },
    { key: 'pending_confirmation', label: 'Chờ kho xác nhận' },
    { key: 'received', label: 'Đã nhận lại' },
    { key: 'rejected', label: 'Từ chối nhận' },
    { key: 'draft', label: 'Nháp' },
  ];

  return (
    <div className='w-full space-y-2.5'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        {/* Quick status tabs */}
        <div className='flex items-center gap-1 bg-gray-100 p-1 rounded-lg border border-gray-200 overflow-x-auto'>
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <span
                key={tab.key}
                onClick={() => onSelectTab(tab.key)}
                className={`text-xs font-medium px-3 py-1.5 rounded-md cursor-pointer transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-white text-[#11025e] shadow-sm font-semibold'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
                }`}
              >
                {tab.label}
              </span>
            );
          })}
        </div>

        {/* Search & Filter Input aligned right */}
        <SearchFilterInput
          value={searchQuery}
          onChange={onSearchChange}
          onOpenFilter={onOpenAdvancedDrawer}
          hasActiveFilter={hasActiveAdvancedFilters}
          placeholder='Tìm theo mã phiếu, khách hàng, SĐT, mã YCXK...'
          width={360}
        />
      </div>

      {/* Active Filter Tags */}
      {activeFilterTags.length > 0 && (
        <div className='flex flex-wrap items-center gap-1.5 pt-1 text-xs'>
          <span className='text-gray-500 font-medium'>Đang lọc theo:</span>
          {activeFilterTags.map((tag) => (
            <Tag
              key={tag.key}
              closable
              onClose={tag.onRemove}
              className='text-xs bg-purple-50 text-[#11025e] border-purple-200 py-0.5 px-2 rounded'
            >
              {tag.label}
            </Tag>
          ))}
          <span
            onClick={onClearAllFilters}
            className='text-xs text-blue-600 hover:text-blue-800 cursor-pointer ml-1 underline'
          >
            Xóa tất cả bộ lọc
          </span>
        </div>
      )}
    </div>
  );
});
