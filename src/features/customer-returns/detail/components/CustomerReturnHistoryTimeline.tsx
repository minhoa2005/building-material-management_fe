import React from 'react';
import { Card, Timeline, Typography } from '@shared/ui';
import { HistoryOutlined } from '@ant-design/icons';
import type { CustomerReturnHistoryItem } from '@features/customer-returns/customerReturnTypes';

const { Text } = Typography;

export interface CustomerReturnHistoryTimelineProps {
  history?: CustomerReturnHistoryItem[];
}

export const CustomerReturnHistoryTimeline: React.FC<CustomerReturnHistoryTimelineProps> = React.memo(({
  history = [],
}) => {
  if (history.length === 0) return null;

  const items = history.map((h) => ({
    children: (
      <div className='text-xs space-y-0.5 pb-2'>
        <div className='flex items-center justify-between'>
          <Text strong className='text-gray-900'>{h.action}</Text>
          <Text type='secondary' className='text-[11px] font-mono'>{h.timestamp}</Text>
        </div>
        <div className='text-gray-600 font-medium'>{h.actor}</div>
        {h.note && (
          <div className='text-gray-500 italic bg-gray-50 p-1.5 rounded border border-gray-100 text-[11px] mt-1'>
            {h.note}
          </div>
        )}
      </div>
    ),
  }));

  return (
    <Card
      className='border border-gray-200 shadow-sm rounded-lg bg-white'
      title={
        <div className='flex items-center gap-2 text-sm font-semibold text-[#11025e]'>
          <HistoryOutlined />
          <span>Lịch Sử Xử Lý Phiếu ({history.length})</span>
        </div>
      }
    >
      <div className='pt-2'>
        <Timeline items={items} />
      </div>
    </Card>
  );
});

