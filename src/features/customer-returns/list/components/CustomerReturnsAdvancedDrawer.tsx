import React from 'react';
import {
  AdvancedSearchDrawer,
  Checkbox,
  Input,
  Select,
} from '@shared/ui';
import {
  CUSTOMER_RETURN_REASON_LABELS,
  CUSTOMER_RETURN_CONDITION_LABELS,
  CUSTOMER_RETURN_STATUS_META,
  type CustomerReturnReason,
  type CustomerReturnStatus,
  type CustomerReturnCondition,
} from '@features/customer-returns/customerReturnTypes';
import type { CustomerReturnFilters } from '../hooks/useCustomerReturnsList';
import type { Warehouse } from '@features/warehouses/types';

export interface CustomerReturnsAdvancedDrawerProps {
  open: boolean;
  onClose: () => void;
  onApply: () => void;
  onReset: () => void;
  filters: CustomerReturnFilters;
  onFiltersChange: React.Dispatch<React.SetStateAction<CustomerReturnFilters>>;
  warehouses: Warehouse[];
  isWarehouse: boolean;
  isSales: boolean;
}

export const CustomerReturnsAdvancedDrawer: React.FC<CustomerReturnsAdvancedDrawerProps> = React.memo(({
  open,
  onClose,
  onApply,
  onReset,
  filters,
  onFiltersChange,
  warehouses,
  isWarehouse,
  isSales,
}) => {
  return (
    <AdvancedSearchDrawer
      open={open}
      onClose={onClose}
      onApply={onApply}
      onReset={onReset}
      title='Bộ Lọc Nâng Cao Hàng Khách Trả'
      width={400}
    >
      <div className='space-y-4 text-xs'>
        {/* 1. Trạng thái */}
        <div>
          <label className='font-semibold text-gray-700 block mb-1'>Trạng thái phiếu:</label>
          <Select
            value={filters.status}
            onChange={(val) => onFiltersChange((prev) => ({ ...prev, status: val }))}
            className='w-full text-xs'
            options={[
              { value: 'all', label: 'Tất cả trạng thái' },
              ...(Object.keys(CUSTOMER_RETURN_STATUS_META) as CustomerReturnStatus[]).map(
                (st) => ({
                  value: st,
                  label: CUSTOMER_RETURN_STATUS_META[st].label,
                }),
              ),
            ]}
          />
        </div>

        {/* 2. Kho tiếp nhận */}
        <div>
          <label className='font-semibold text-gray-700 block mb-1'>Kho tiếp nhận:</label>
          <Select
            value={filters.warehouseId}
            disabled={isWarehouse}
            onChange={(val) => onFiltersChange((prev) => ({ ...prev, warehouseId: val }))}
            className='w-full text-xs'
            options={[
              { value: 'all', label: 'Tất cả các kho' },
              ...warehouses.map((w) => ({
                value: w.id,
                label: w.name,
              })),
            ]}
          />
          {isWarehouse && (
            <span className='text-[11px] text-gray-400 mt-0.5 block'>
              * Giới hạn theo kho được phân công của thủ kho
            </span>
          )}
        </div>

        {/* 3. Lý do trả chính */}
        <div>
          <label className='font-semibold text-gray-700 block mb-1'>Lý do trả chính:</label>
          <Select
            value={filters.mainReason}
            onChange={(val) => onFiltersChange((prev) => ({ ...prev, mainReason: val }))}
            className='w-full text-xs'
            options={[
              { value: 'all', label: 'Tất cả lý do' },
              ...(Object.keys(CUSTOMER_RETURN_REASON_LABELS) as CustomerReturnReason[]).map(
                (r) => ({
                  value: r,
                  label: CUSTOMER_RETURN_REASON_LABELS[r],
                }),
              ),
            ]}
          />
        </div>

        {/* 4. Tình trạng gạch */}
        <div>
          <label className='font-semibold text-gray-700 block mb-1'>Tình trạng gạch:</label>
          <Select
            value={filters.condition}
            onChange={(val) => onFiltersChange((prev) => ({ ...prev, condition: val }))}
            className='w-full text-xs'
            options={[
              { value: 'all', label: 'Tất cả tình trạng' },
              ...(Object.keys(CUSTOMER_RETURN_CONDITION_LABELS) as CustomerReturnCondition[]).map(
                (c) => ({
                  value: c,
                  label: CUSTOMER_RETURN_CONDITION_LABELS[c],
                }),
              ),
            ]}
          />
        </div>

        {/* 5. Khoảng ngày khách trả */}
        <div>
          <label className='font-semibold text-gray-700 block mb-1'>Khoảng ngày trả:</label>
          <div className='grid grid-cols-2 gap-2'>
            <div>
              <span className='text-[10px] text-gray-400 block'>Từ ngày</span>
              <Input
                type='date'
                value={filters.fromDate}
                onChange={(e) =>
                  onFiltersChange((prev) => ({ ...prev, fromDate: e.target.value }))
                }
                className='text-xs h-8!'
              />
            </div>
            <div>
              <span className='text-[10px] text-gray-400 block'>Đến ngày</span>
              <Input
                type='date'
                value={filters.toDate}
                onChange={(e) =>
                  onFiltersChange((prev) => ({ ...prev, toDate: e.target.value }))
                }
                className='text-xs h-8!'
              />
            </div>
          </div>
        </div>

        {/* 6. Chỉ phiếu của tôi (Sales) */}
        {isSales && (
          <div className='pt-2 border-t border-gray-100'>
            <Checkbox
              checked={filters.onlyMine}
              onChange={(e) =>
                onFiltersChange((prev) => ({ ...prev, onlyMine: e.target.checked }))
              }
            >
              <span className='text-xs text-gray-800 font-medium'>
                Chỉ hiển thị các phiếu do tôi ghi nhận
              </span>
            </Checkbox>
          </div>
        )}
      </div>
    </AdvancedSearchDrawer>
  );
});


