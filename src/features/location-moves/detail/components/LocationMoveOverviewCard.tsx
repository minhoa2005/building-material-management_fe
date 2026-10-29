import React from 'react';
import {
  AppstoreOutlined,
  CheckCircleFilled,
  DropboxOutlined,
  EnvironmentOutlined,
  FieldTimeOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Card, Space, Tag, Typography } from '@shared/ui';
import type { LocationMove } from '@features/location-moves/locationMoveTypes';

const { Text } = Typography;

export interface LocationMoveOverviewCardProps {
  move: LocationMove;
}

export const LocationMoveOverviewCard: React.FC<LocationMoveOverviewCardProps> = ({ move }) => {
  return (
    <div className='grid w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4'>
      {/* 1. Tổng dòng hàng */}
      <Card className='border border-gray-100 shadow-sm'>
        <div className='flex items-start justify-between'>
          <div className='space-y-1'>
            <Text type='secondary' className='text-xs font-semibold uppercase tracking-wider text-gray-500'>
              Số dòng hàng
            </Text>
            <div className='text-2xl font-bold text-gray-900'>
              {move.totalLines} <span className='text-base font-normal text-gray-500'>dòng</span>
            </div>
            <Text type='secondary' className='text-xs text-gray-500'>
              Chi tiết mặt hàng gạch cần dời
            </Text>
          </div>
          <div className='flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700'>
            <AppstoreOutlined className='text-xl' />
          </div>
        </div>
      </Card>

      {/* 2. Tổng số lượng chuyển */}
      <Card className='border border-gray-100 shadow-sm'>
        <div className='flex items-start justify-between'>
          <div className='space-y-1'>
            <Text type='secondary' className='text-xs font-semibold uppercase tracking-wider text-gray-500'>
              Tổng số lượng chuyển
            </Text>
            <div className='text-2xl font-bold text-gray-900'>
              {move.totalBoxes.toLocaleString('vi-VN')}{' '}
              <span className='text-base font-normal text-gray-500'>hộp</span>
            </div>
            <div className='text-xs font-medium text-gray-600'>
              Quy đổi: <span className='font-semibold text-indigo-700'>~{move.totalSqm.toLocaleString('vi-VN')} m²</span>
            </div>
          </div>
          <div className='flex h-11 w-11 items-center justify-center rounded-xl bg-purple-50 text-purple-700'>
            <DropboxOutlined className='text-xl' />
          </div>
        </div>
      </Card>

      {/* 3. Kho & Lý do */}
      <Card className='border border-gray-100 shadow-sm'>
        <div className='flex items-start justify-between'>
          <div className='space-y-1'>
            <Text type='secondary' className='text-xs font-semibold uppercase tracking-wider text-gray-500'>
              Kho & Lý do chuyển
            </Text>
            <div className='text-base font-bold text-gray-900 line-clamp-1'>
              {move.warehouseName}
            </div>
            <Space size='small' className='pt-1'>
              <Tag color='purple' className='font-medium'>
                {move.reason}
              </Tag>
            </Space>
          </div>
          <div className='flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700'>
            <EnvironmentOutlined className='text-xl' />
          </div>
        </div>
      </Card>

      {/* 4. Người thực hiện & Trạng thái tiến độ */}
      <Card className='border border-gray-100 shadow-sm'>
        <div className='flex items-start justify-between'>
          <div className='space-y-1'>
            <Text type='secondary' className='text-xs font-semibold uppercase tracking-wider text-gray-500'>
              Nhân sự & Thời gian
            </Text>
            <div className='text-sm font-bold text-gray-900 flex items-center gap-1.5'>
              <UserOutlined className='text-gray-400' />
              <span>{move.assignedTo || move.creator}</span>
            </div>
            <div className='text-xs text-gray-500 flex items-center gap-1'>
              {move.completedAt ? (
                <>
                  <CheckCircleFilled className='text-green-600' />
                  <span>Xong: {move.completedAt}</span>
                </>
              ) : (
                <>
                  <FieldTimeOutlined className='text-amber-500' />
                  <span>Tạo: {move.createdAt}</span>
                </>
              )}
            </div>
          </div>
          <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${move.completedAt ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>
            {move.completedAt ? <CheckCircleFilled className='text-xl' /> : <FieldTimeOutlined className='text-xl' />}
          </div>
        </div>
      </Card>
    </div>
  );
};

