import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, PageHeader, Table, Tabs, Tag } from '@shared/ui';
import { InboundProcessBar } from '@shared/components';
import { useHasPermission } from '@shared/hooks';
import type { ReceivingDocument } from '@features/purchase-orders/api/receivingApi';
import { useGetAwaitingPutawayQueueQuery, useListPutawayTasksQuery, type PutawayListItem } from '../api/putawayApi';

const statusLabels: Record<string, string> = { OPEN: 'Chờ cất', PARTIAL: 'Đã cất một phần', CONFIRMED: 'Đã cất xong', CANCELLED: 'Đã hủy' };

export function PutawayTasksListPage() {
  const [tab, setTab] = useState('queue');
  const [queuePage, setQueuePage] = useState(1);
  const [taskPage, setTaskPage] = useState(1);
  const canPlan = useHasPermission('putaway_task:create');
  const canReadQueue = useHasPermission('goods_receipt_inspection:read');
  const queue = useGetAwaitingPutawayQueueQuery({ page: queuePage, limit: 10 }, { skip: tab !== 'queue' || !canReadQueue });
  const tasks = useListPutawayTasksQuery({ page: taskPage, limit: 10 }, { skip: canReadQueue && tab !== 'tasks' });
  const currentTab = canReadQueue ? tab : 'tasks';
  return <div className="w-full min-w-0 space-y-4 p-6">
    <InboundProcessBar activeKeyOverride="putaway" />
    <PageHeader title="Lệnh cất hàng" extra={<div className="flex gap-2">
      <Button leftIcon={<ReloadOutlined />} onClick={() => void (currentTab === 'queue' ? queue.refetch() : tasks.refetch())}>Tải lại</Button>
      {canPlan && canReadQueue && <Button type="primary" leftIcon={<PlusOutlined />} to="/putaway-tasks/create">Lập lệnh cất</Button>}
    </div>} />
    <Tabs activeKey={currentTab} onChange={setTab} items={[
      ...(canReadQueue ? [{ key: 'queue', label: 'Phiếu chờ cất', children: <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
        {queue.isError && <Alert type="error" message="Không tải được phiếu chờ cất" />}
        <Table<ReceivingDocument> rowKey="_id" loading={queue.isFetching} dataSource={queue.data?.data.items ?? []}
          pagination={{ current: queuePage, pageSize: 10, total: queue.data?.data.total, onChange: setQueuePage, showSizeChanger: false }}
          columns={[
            { title: 'Số phiếu nhập', dataIndex: 'documentNo', render: (number: string, row) => <Link className="text-brand" to={`/receipts/${encodeURIComponent(row._id)}?kind=PURCHASE`}>{number}</Link> },
            { title: 'Đơn mua hàng', render: (_, row) => row.header.purchaseOrderId || '—' },
            { title: 'Số dòng', align: 'right', render: (_, row) => row.lines?.length ?? 0 },
            { title: 'Thời điểm ghi tồn', render: (_, row) => row.header.postedAt ? new Date(row.header.postedAt).toLocaleString('vi-VN') : '—' },
            ...(canPlan ? [{ title: 'Thao tác', render: (_: unknown, row: ReceivingDocument) => <Button size="small" to={`/putaway-tasks/create?receiptId=${encodeURIComponent(row._id)}`}>Lập lệnh cất</Button> }] : []),
          ]} />
      </div> }] : []),
      { key: 'tasks', label: 'Lệnh cất', children: <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
        {tasks.isError && <Alert type="error" message="Không tải được lệnh cất" />}
        <Table<PutawayListItem> rowKey="_id" loading={tasks.isFetching} dataSource={tasks.data?.data.items ?? []}
          pagination={{ current: taskPage, pageSize: 10, total: tasks.data?.data.total, onChange: setTaskPage, showSizeChanger: false }}
          columns={[
            { title: 'Số lệnh', dataIndex: 'documentNo', render: (number: string, row) => <Link className="text-brand" to={`/putaway-tasks/${encodeURIComponent(row._id)}`}>{number}</Link> },
            { title: 'Phiếu nhập', render: (_, row) => <Link className="text-brand" to={`/receipts/${encodeURIComponent(row.sourceReceipt.id)}?kind=PURCHASE`}>{row.sourceReceipt.documentNo ?? row.sourceReceipt.id}</Link> },
            { title: 'Cần cất', dataIndex: 'plannedQtyBase', align: 'right' },
            { title: 'Đã cất', dataIndex: 'actualQtyBase', align: 'right' },
            { title: 'Còn lại', dataIndex: 'remainingQtyBase', align: 'right' },
            { title: 'Trạng thái', render: (_, row) => <Tag>{statusLabels[row.workflowStatus] ?? '—'}</Tag> },
          ]} />
      </div> },
    ]} />
  </div>;
}
