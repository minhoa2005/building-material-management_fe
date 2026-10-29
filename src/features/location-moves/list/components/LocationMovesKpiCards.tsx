import React from 'react';
import {
  CheckCircleFilled,
  ClockCircleFilled,
  DropboxOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import { Card, Typography } from '@shared/ui';
import type { LocationMove } from '@features/location-moves/locationMoveTypes';

const { Text } = Typography;

export interface LocationMovesKpiCardsProps {
  moves: LocationMove[];
}

export const LocationMovesKpiCards: React.FC<LocationMovesKpiCardsProps> = ({ moves }) => {
  const totalMoves = moves.length;
  const inProgressMoves = moves.filter((m) => m.status === 'in_progress').length;
  const completedMoves = moves.filter((m) => m.status === 'completed').length;
  const totalBoxes = moves.reduce((sum, m) => sum + m.totalBoxes, 0);
  const totalSqm = Number(moves.reduce((sum, m) => sum + m.totalSqm, 0).toFixed(2));

  return (
    <div className='grid w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4'>
      {/* 1. Tổng số phiếu */}
      <Card className='border border-gray-100 shadow-sm'>
        <div className='flex items-start justify-between'>
          <div className='space-y-1'>
            <Text type='secondary' className='text-xs font-semibold uppercase tracking-wider text-gray-500'>
              Tổng số phiếu chuyển
            </Text>
            <div className='text-2xl font-bold text-gray-900'>
              {totalMoves} <span className='text-base font-normal text-gray-500'>phiếu</span>
            </div>
            <Text type='secondary' className='text-xs text-gray-500'>
              Tất cả các phiếu điều chuyển vị trí
            </Text>
          </div>
          <div className='flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700'>
            <FileTextOutlined className='text-xl' />
          </div>
        </div>
      </Card>

      {/* 2. Đang thực hiện */}
      <Card className='border border-gray-100 shadow-sm'>
        <div className='flex items-start justify-between'>
          <div className='space-y-1'>
            <Text type='secondary' className='text-xs font-semibold uppercase tracking-wider text-gray-500'>
              Đang thực hiện
            </Text>
            <div className='text-2xl font-bold text-blue-600'>
              {inProgressMoves} <span className='text-base font-normal text-gray-500'>phiếu</span>
            </div>
            <Text type='secondary' className='text-xs text-gray-500'>
              Đang di dời kiện hàng giữa các kệ
            </Text>
          </div>
          <div className='flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700'>
            <ClockCircleFilled className='text-xl' />
          </div>
        </div>
      </Card>

      {/* 3. Đã hoàn tất */}
      <Card className='border border-gray-100 shadow-sm'>
        <div className='flex items-start justify-between'>
          <div className='space-y-1'>
            <Text type='secondary' className='text-xs font-semibold uppercase tracking-wider text-gray-500'>
              Đã hoàn tất
            </Text>
            <div className='text-2xl font-bold text-green-600'>
              {completedMoves} <span className='text-base font-normal text-gray-500'>phiếu</span>
            </div>
            <Text type='secondary' className='text-xs text-gray-500'>
              Đã cập nhật số dư tồn kho tại kệ đích
            </Text>
          </div>
          <div className='flex h-11 w-11 items-center justify-center rounded-xl bg-green-50 text-green-700'>
            <CheckCircleFilled className='text-xl' />
          </div>
        </div>
      </Card>

      {/* 4. Tổng số lượng chuyển */}
      <Card className='border border-gray-100 shadow-sm'>
        <div className='flex items-start justify-between'>
          <div className='space-y-1'>
            <Text type='secondary' className='text-xs font-semibold uppercase tracking-wider text-gray-500'>
              Tổng số lượng luân chuyển
            </Text>
            <div className='text-2xl font-bold text-purple-900'>
              {totalBoxes.toLocaleString('vi-VN')}{' '}
              <span className='text-base font-normal text-gray-500'>hộp</span>
            </div>
            <div className='text-xs font-medium text-gray-600'>
              Quy đổi diện tích: <span className='font-semibold text-purple-700'>~{totalSqm.toLocaleString('vi-VN')} m²</span>
            </div>
          </div>
          <div className='flex h-11 w-11 items-center justify-center rounded-xl bg-purple-50 text-purple-700'>
            <DropboxOutlined className='text-xl' />
          </div>
        </div>
      </Card>
    </div>
  );
};

