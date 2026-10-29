import React from 'react';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  FileTextOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Alert, Card, Tag, Timeline } from '@shared/ui';
import type { LocationMoveEvent } from '@features/location-moves/locationMoveTypes';

export interface LocationMoveHistoryTimelineProps {
  events: LocationMoveEvent[];
  isCompleted: boolean;
  completedAt?: string;
  isCancelled: boolean;
}

export const LocationMoveHistoryTimeline: React.FC<LocationMoveHistoryTimelineProps> = ({
  events,
  isCompleted,
  completedAt,
  isCancelled,
}) => {
  const getEventIcon = (action: string) => {
    if (action.includes('hoàn tất') || action.includes('Hoàn tất')) {
      return <CheckCircleOutlined className='text-green-600' />;
    }
    if (action.includes('huỷ') || action.includes('Huỷ')) {
      return <CloseCircleOutlined className='text-red-500' />;
    }
    if (action.includes('Tạo phiếu') || action.includes('Lập phiếu')) {
      return <FileTextOutlined className='text-indigo-600' />;
    }
    return <ClockCircleOutlined className='text-blue-500' />;
  };

  return (
    <Card
      title={<span className='text-base font-bold text-gray-900'>Nhật Ký & Lịch Sử Thao Tác</span>}
      className='w-full border border-gray-100 shadow-sm'
    >
      <div className='space-y-6'>
        {isCompleted && (
          <Alert
            title='Phiếu chuyển vị trí đã hoàn tất thành công'
            description={`Đã xác nhận hoàn tất lúc ${completedAt || 'hôm nay'}. Số dư tồn kho tại các vị trí đã được tự động cập nhật và biến động kho đã được ghi sổ.`}
            type='success'
            showIcon
            className='border-green-200 bg-green-50'
          />
        )}

        {isCancelled && (
          <Alert
            title='Phiếu chuyển vị trí đã bị huỷ'
            description='Phiếu đã bị huỷ bỏ và không thực hiện bất kỳ thay đổi nào đối với số dư tồn kho.'
            type='error'
            showIcon
            className='border-red-200 bg-red-50'
          />
        )}

        <Timeline
          items={events.map((event) => ({
            icon: getEventIcon(event.action),
            content: (
              <div className='pb-4 space-y-1.5'>
                <div className='flex flex-wrap items-center gap-2'>
                  <span className='font-semibold text-gray-900'>{event.action}</span>
                  <Tag className='border-gray-200 bg-gray-50 text-xs text-gray-600'>
                    {event.timestamp}
                  </Tag>
                </div>

                <div className='flex items-center gap-1.5 text-xs text-gray-600'>
                  <UserOutlined className='text-gray-400' />
                  <span>
                    {event.actor} {event.actorRole ? `(${event.actorRole})` : ''}
                  </span>
                </div>

                {event.notes && (
                  <div className='rounded bg-gray-50 p-2 text-xs text-gray-700 italic border border-gray-100'>
                    {event.notes}
                  </div>
                )}
              </div>
            ),
          }))}
        />
      </div>
    </Card>
  );
};

