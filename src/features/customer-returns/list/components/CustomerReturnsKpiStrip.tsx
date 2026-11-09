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
      icon: <FileTextOutlined className='text-slate-700' />,
      bg: 'bg-slate-100',
    },
    {
      key: 'pending_confirmation',
      title: 'Chờ kho xác nhận',
      value: stats.pendingConfirmation,
      icon: <ClockCircleOutlined className='text-slate-700' />,
      bg: 'bg-slate-100',
    },
    {
      key: 'received',
      title: 'Đã nhận lại',
      value: stats.received,
      icon: <CheckCircleOutlined className='text-slate-700' />,
      bg: 'bg-slate-100',
    },
    {
      key: 'rejected',
      title: 'Từ chối nhận',
      value: stats.rejected,
      icon: <CloseCircleOutlined className='text-slate-700' />,
      bg: 'bg-slate-100',
    },
    {
      key: 'amount',
      title: 'Tổng giá trị hàng trả',
      value: formatCurrency(stats.totalAmount),
      icon: <DollarOutlined className='text-slate-700' />,
      bg: 'bg-slate-100',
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
              !c.isText ? 'cursor-pointer hover:border-slate-400' : ''
            } ${isSelected ? '!border-slate-800 ring-1 ring-slate-800 bg-slate-50/50' : 'border-gray-200'}`}
          >
            <div className='flex items-center justify-between'>
              <div>
                <Text type='secondary' className='text-xs block'>
                  {c.title}
                </Text>
                <span className={`font-bold block mt-0.5 ${c.isText ? 'text-sm text-slate-900' : 'text-lg text-slate-900'}`}>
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
