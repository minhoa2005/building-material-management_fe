import React from 'react';
import {
  AdvancedSearchDrawer,
  Form,
  Input,
  Select,
} from '@shared/ui';
import type { LocationMoveFilterOptions } from '@features/location-moves/locationMoveTypes';

export interface LocationMovesAdvancedDrawerProps {
  open: boolean;
  filters: LocationMoveFilterOptions;
  draftFilters: LocationMoveFilterOptions;
  onChangeDraft: (newDraft: LocationMoveFilterOptions) => void;
  onClose: () => void;
  onApply: () => void;
  onReset: () => void;
}

export const LocationMovesAdvancedDrawer: React.FC<LocationMovesAdvancedDrawerProps> = ({
  open,
  draftFilters,
  onChangeDraft,
  onClose,
  onApply,
  onReset,
}) => {
  return (
    <AdvancedSearchDrawer
      open={open}
      onClose={onClose}
      onApply={onApply}
      onReset={onReset}
      title='Bộ Lọc Chuyển Vị Trí Nâng Cao'
      width={420}
    >
      <div className='space-y-4'>
        {/* Kho lưu trữ */}
        <Form.Item label={<span className='text-xs font-semibold text-gray-700'>Kho lưu trữ</span>} className='mb-2!'>
          <Select
            value={draftFilters.warehouseId || 'all'}
            onChange={(val) => onChangeDraft({ ...draftFilters, warehouseId: val })}
            options={[
              { value: 'all', label: 'Tất cả kho' },
              { value: 'wh-01', label: 'Kho Hà Nội (Kho Tổng)' },
              { value: 'wh-02', label: 'Kho TP.HCM (Kho CN)' },
              { value: 'wh-03', label: 'Kho Đà Nẵng (Kho CN)' },
            ]}
            className='w-full'
          />
        </Form.Item>

        {/* Trạng thái phiếu */}
        <Form.Item label={<span className='text-xs font-semibold text-gray-700'>Trạng thái</span>} className='mb-2!'>
          <Select
            value={draftFilters.status || 'all'}
            onChange={(val) => onChangeDraft({ ...draftFilters, status: val })}
            options={[
              { value: 'all', label: 'Tất cả trạng thái' },
              { value: 'in_progress', label: 'Đang chuyển' },
              { value: 'completed', label: 'Hoàn tất' },
              { value: 'draft', label: 'Nháp' },
              { value: 'cancelled', label: 'Đã huỷ' },
            ]}
            className='w-full'
          />
        </Form.Item>

        {/* Vị trí nguồn */}
        <Form.Item label={<span className='text-xs font-semibold text-gray-700'>Vị trí nguồn</span>} className='mb-2!'>
          <Input
            placeholder='Ví dụ: K1-A-01-05, DOCK-01...'
            value={draftFilters.fromLocationCode || ''}
            onChange={(e) => onChangeDraft({ ...draftFilters, fromLocationCode: e.target.value })}
            allowClear
          />
        </Form.Item>

        {/* Vị trí đích */}
        <Form.Item label={<span className='text-xs font-semibold text-gray-700'>Vị trí đích</span>} className='mb-2!'>
          <Input
            placeholder='Ví dụ: K1-A-01-02, HCM-A-01-01...'
            value={draftFilters.toLocationCode || ''}
            onChange={(e) => onChangeDraft({ ...draftFilters, toLocationCode: e.target.value })}
            allowClear
          />
        </Form.Item>

        {/* Mã SKU hoặc Tên sản phẩm */}
        <Form.Item label={<span className='text-xs font-semibold text-gray-700'>Mã sản phẩm / SKU</span>} className='mb-2!'>
          <Input
            placeholder='Ví dụ: GK-PRI-8080-A1...'
            value={draftFilters.productSku || ''}
            onChange={(e) => onChangeDraft({ ...draftFilters, productSku: e.target.value })}
            allowClear
          />
        </Form.Item>

        {/* Người thực hiện / lập phiếu */}
        <Form.Item label={<span className='text-xs font-semibold text-gray-700'>Người thực hiện / lập phiếu</span>} className='mb-2!'>
          <Input
            placeholder='Ví dụ: Lê Văn Thắng, Nguyễn Văn An...'
            value={draftFilters.actor || ''}
            onChange={(e) => onChangeDraft({ ...draftFilters, actor: e.target.value })}
            allowClear
          />
        </Form.Item>
      </div>
    </AdvancedSearchDrawer>
  );
};

