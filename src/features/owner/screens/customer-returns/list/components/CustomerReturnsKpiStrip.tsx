import React from 'react';
import { Card, Typography } from '@shared/ui';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  DollarOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import { formatCurrency } from '@shared/lib/format';

const { Text } = Typography;

export interface CustomerReturnsKpiStripProps {
  stats: {
    total: number;
    pendingConfirmation: number;
    received: number;
    rejected: number;
    draft: number;
    totalAmount: number;
  };
  activeTab: string;
  onSelectTab: (tab: string) => void;
}

export const CustomerReturnsKpiStrip: React.FC<CustomerReturnsKpiStripProps> = React.memo(({
  stats,
  activeTab,
  onSelectTab,
}) => {
  const cards = [
    {
      key: 'all',
      title: 'Tổng số phiếu',
      value: stats.total,
      icon: <FileTextOutlined className='text-purple-600' />,
      bg: 'bg-purple-50',
    },
    {
      key: 'pending_confirmation',
      title: 'Chờ kho xác nhận',
      value: stats.pendingConfirmation,
      icon: <ClockCircleOutlined className='text-amber-600' />,
      bg: 'bg-amber-50',
    },
    {
      key: 'received',
      title: 'Đã nhận lại',
      value: stats.received,
      icon: <CheckCircleOutlined className='text-green-600' />,
      bg: 'bg-green-50',
    },
    {
      key: 'rejected',
      title: 'Từ chối nhận',
      value: stats.rejected,
      icon: <CloseCircleOutlined className='text-red-600' />,
      bg: 'bg-red-50',
    },
    {
      key: 'amount',
      title: 'Tổng giá trị hàng trả',
      value: formatCurrency(stats.totalAmount),
      icon: <DollarOutlined className='text-blue-600' />,
      bg: 'bg-blue-50',
      isText: true,
    },
  ];

  return (
    <div className='w-full grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3'>
      {cards.map((c) => {
        const isSelected = activeTab === c.key;
        return (
          <Card
            key={c.key}
            size='small'
            onClick={() => !c.isText && onSelectTab(c.key)}
            className={`border rounded-lg transition-all ${
              !c.isText ? 'cursor-pointer hover:border-[#11025e]' : ''
            } ${isSelected ? '!border-[#11025e] ring-1 ring-[#11025e] bg-purple-50/20' : 'border-gray-200'}`}
          >
            <div className='flex items-center justify-between'>
              <div>
                <Text type='secondary' className='text-xs block'>
                  {c.title}
                </Text>
                <span className={`font-bold block mt-0.5 ${c.isText ? 'text-sm text-[#11025e]' : 'text-lg text-gray-900'}`}>
                  {c.value}
                </span>
              </div>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${c.bg}`}>
                {c.icon}
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
});
