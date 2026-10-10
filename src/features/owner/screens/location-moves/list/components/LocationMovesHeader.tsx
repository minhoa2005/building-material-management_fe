import React from 'react';
import { DragOutlined, PlusOutlined } from '@ant-design/icons';
import { Breadcrumb, Button, Space, Typography } from '@shared/ui';

const { Title, Text } = Typography;

export interface LocationMovesHeaderProps {
  onOpenCreateDrawer: () => void;
}

export const LocationMovesHeader: React.FC<LocationMovesHeaderProps> = ({
  onOpenCreateDrawer,
}) => {
  return (
    <div className='w-full space-y-4'>
      {/* Breadcrumb */}
      <Breadcrumb
        items={[
          { title: 'Trang chủ', href: '/' },
          { title: 'Chuyển Vị Trí Trong Kho' },
        ]}
      />

      {/* Main Header Row */}
      <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
        <div className='space-y-1'>
          <div className='flex items-center gap-3'>
            <div className='flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 shadow-2xs'>
              <DragOutlined className='text-xl' />
            </div>
            <div>
              <Title level={2} className='!mb-0 text-gray-900'>
                Quản Lý Chuyển Vị Trí Trong Kho
              </Title>
              <Text type='secondary' className='text-sm text-gray-500'>
                Lập phiếu điều chuyển vị trí kệ hàng, gom lô lẻ và tối ưu hoá luồng di chuyển trong kho (UC-57).
              </Text>
            </div>
          </div>
        </div>

        {/* Action Button */}
        <Space size='middle'>
          <Button
            type='primary'
            icon={<PlusOutlined />}
            onClick={onOpenCreateDrawer}
            className='!border-[#11025e] !bg-[#11025e] text-white hover:!bg-[#1c0880]'
          >
            Tạo phiếu chuyển vị trí
          </Button>
        </Space>
      </div>
    </div>
  );
};
