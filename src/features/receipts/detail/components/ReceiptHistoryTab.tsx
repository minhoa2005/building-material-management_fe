import React from 'react';
import { ClockCircleOutlined, UserOutlined } from '@ant-design/icons';
import { Card, EmptyState, Table, Tag } from '@shared/ui';
import type { ColumnsType } from 'antd/es/table';
import type { GoodsReceiptHistoryEntry } from '@features/receipts/goodsReceiptTypes';

export interface ReceiptHistoryTabProps {
  history: GoodsReceiptHistoryEntry[];
}

export const ReceiptHistoryTab: React.FC<ReceiptHistoryTabProps> = ({ history }) => {
  // Sort old -> new per checklist
  const sortedHistory = [...history];

  const columns: ColumnsType<GoodsReceiptHistoryEntry> = [
    {
      title: 'Thời gian',
      dataIndex: 'timestamp',
      key: 'timestamp',
      width: 170,
      render: (val) => (
        <span className='text-xs text-slate-600 flex items-center gap-1.5'>
          <ClockCircleOutlined className='text-slate-400' />
          {val}
        </span>
      ),
    },
    {
      title: 'Người thực hiện',
      key: 'actor',
      width: 200,
      render: (_, r) => (
        <div className='text-xs'>
          <div className='font-semibold text-slate-800 flex items-center gap-1'>
            <UserOutlined className='text-slate-400' />
            {r.actor}
          </div>
          <Tag color='default' className='text-[10px] mt-0.5 px-1 py-0'>
            {r.role === 'warehouse'
              ? 'Thủ kho'
              : r.role === 'accountant'
              ? 'Kế toán'
              : r.role === 'owner'
              ? 'Chủ cửa hàng'
              : r.role}
          </Tag>
        </div>
      ),
    },
    {
      title: 'Thao tác',
      dataIndex: 'action',
      key: 'action',
      width: 220,
      render: (val) => (
        <span className='text-xs font-semibold text-slate-900'>{val}</span>
      ),
    },
    {
      title: 'Chi tiết nội dung',
      key: 'description',
      render: (_, r) => (
        <div className='text-xs text-slate-700'>
          <div>{r.description}</div>
          {r.note && (
            <div className='text-slate-500 italic mt-0.5'>Ghi chú: {r.note}</div>
          )}
        </div>
      ),
    },
  ];

  return (
    <Card className='shadow-sm border border-slate-200'>
      <div className='flex items-center justify-between mb-3'>
        <span className='font-bold text-slate-800 text-sm uppercase flex items-center gap-2'>
          <ClockCircleOutlined /> Nhật ký thao tác & Thay đổi ({history.length})
        </span>
      </div>

      {sortedHistory.length === 0 ? (
        <EmptyState
          description='Chưa có nhật ký ghi nhận. Các thao tác cập nhật số lượng, kiểm hàng và thay đổi trạng thái sẽ được ghi lại tại đây.'
        />
      ) : (
        <Table<GoodsReceiptHistoryEntry>
          rowKey='id'
          columns={columns}
          dataSource={sortedHistory}
          pagination={false}
        />
      )}
    </Card>
  );
};

