import React from 'react';
import { Card, EmptyState, Table, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import type { PurchaseOrder, PurchaseOrderHistoryEntry } from '@features/purchase-orders/purchaseOrderTypes';
import { PURCHASE_ORDER_STATUS_LABELS } from '@features/purchase-orders/purchaseOrderTypes';

export interface PurchaseOrderHistoryTabProps {
  order: PurchaseOrder;
}

const ACTION_LABELS: Record<string, string> = {
  RESCHEDULE_PO_EXPECTED_ON: 'Đổi ngày dự kiến giao hàng',
};

export const PurchaseOrderHistoryTab: React.FC<PurchaseOrderHistoryTabProps> = ({ order }) => {
  const historyList = order.history || [];

  const columns: ColumnsType<PurchaseOrderHistoryEntry> = [
    {
      title: 'Thời Gian',
      dataIndex: 'timestamp',
      key: 'timestamp',
      width: 170,
      render: (ts) => <span className="font-mono text-xs text-text-main">{ts}</span>,
    },
    {
      title: 'Người Thực Hiện',
      key: 'actor',
      width: 180,
      render: (_, r) => (
        <div>
          <span className="font-semibold text-text-main text-xs">{r.actor}</span>
          <span className="block text-[10px] text-text-muted capitalize">{r.role}</span>
        </div>
      ),
    },
    {
      title: 'Hành Động Nghiệp Vụ',
      dataIndex: 'action',
      key: 'action',
      width: 220,
      render: (action) => (
        <span className="font-medium text-text-main text-xs">{ACTION_LABELS[action] || action}</span>
      ),
    },
    {
      title: 'Thay Đổi Trạng Thái',
      key: 'statusChange',
      width: 220,
      render: (_, r) => {
        if (!r.fromStatus || !r.toStatus || r.fromStatus === r.toStatus) {
          return <span className="text-text-muted text-xs">—</span>;
        }
        return (
          <div className="flex items-center gap-1.5 text-xs">
            <Tag color="default">{PURCHASE_ORDER_STATUS_LABELS[r.fromStatus]}</Tag>
            <span>→</span>
            <Tag color="processing">{PURCHASE_ORDER_STATUS_LABELS[r.toStatus]}</Tag>
          </div>
        );
      },
    },
    {
      title: 'Ghi Chú / Chi Tiết',
      dataIndex: 'note',
      key: 'note',
      render: (note) => (
        <span className="text-text-secondary text-xs italic">{note || '—'}</span>
      ),
    },
  ];

  return (
    <Card className="border-border-divider p-0 overflow-hidden shadow-xs">
      <div className="p-4 border-b border-border-divider flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-text-main">Nhật Ký Sự Kiện & Lịch Sử Xử Lý</h2>
          <p className="text-xs text-text-secondary mt-0.5">
            Lưu vết quá trình phê duyệt, trao đổi nhà cung cấp và nhập kho thực tế.
          </p>
        </div>
        <Tag className="rounded-full border-border-brand bg-brand-light text-brand text-xs font-semibold">
          {historyList.length} bản ghi
        </Tag>
      </div>

      <Table<PurchaseOrderHistoryEntry>
        columns={columns}
        dataSource={historyList}
        rowKey="id"
        pagination={false}
        scroll={{ x: 900 }}
        locale={{
          emptyText: <EmptyState description="Chưa có lịch sử thay đổi nào" />,
        }}
      />
    </Card>
  );
};

