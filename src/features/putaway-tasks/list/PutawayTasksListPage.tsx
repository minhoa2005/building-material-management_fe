import { ExcelExportButton } from '@shared/components/ExcelExportButton';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ClearOutlined, PlusOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import { Alert, Button, Input, PageContainer, PageHeader, Select, Table, Tabs, Tag } from '@shared/ui';
import { useHasPermission, useSessionPermissions } from '@shared/hooks';
import { useDebounce } from '@shared/hooks/useDebounce';
import { useGetWarehouseOptionsQuery } from '@shared/api/warehouseLocationsApi';
import type { ReceivingDocument } from '@features/purchase-orders/api/receivingApi';
import { useGetAwaitingPutawayQueueQuery, useListPutawayTasksQuery, type PutawayListItem } from '../api/putawayApi';

const statusLabels: Record<string, string> = { OPEN: 'Chờ cất', PARTIAL: 'Đã cất một phần', CONFIRMED: 'Đã cất xong', CANCELLED: 'Đã hủy' };

export function PutawayTasksListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState(() => (searchParams.get('tab') === 'tasks' || searchParams.has('receiptId') ? 'tasks' : 'queue'));
  const [queuePage, setQueuePage] = useState(1);
  const [taskPage, setTaskPage] = useState(1);
  const [search, setSearch] = useState('');
  const [warehouseId, setWarehouseId] = useState<string>();
  const [status, setStatus] = useState<string>();

  const debouncedSearch = useDebounce(search.trim(), 300);
  const q = search.trim() ? debouncedSearch : undefined;
  const purchaseOrderId = searchParams.get('purchaseOrderId')?.trim() || undefined;
  const receiptId = searchParams.get('receiptId')?.trim() || undefined;

  const canPlan = useHasPermission('putaway_task:create');
  const canReadQueue = useHasPermission('goods_receipt_inspection:read');
  const permissions = useSessionPermissions();
  const canListWarehouses = permissions.includes('warehouse_location:read');
  const warehouses = useGetWarehouseOptionsQuery(undefined, { skip: !canListWarehouses });

  const currentTab = canReadQueue ? tab : 'tasks';
  const queue = useGetAwaitingPutawayQueueQuery(
    { page: queuePage, limit: 10, warehouseId, purchaseOrderId, q },
    { skip: currentTab !== 'queue' || !canReadQueue },
  );
  const tasks = useListPutawayTasksQuery(
    { page: taskPage, limit: 10, warehouseId, status, receiptId, purchaseOrderId, q },
    { skip: canReadQueue && currentTab !== 'tasks' },
  );

  const hasActiveFilters = Boolean(
    search ||
    warehouseId ||
    (currentTab === 'tasks' && status) ||
    purchaseOrderId ||
    (currentTab === 'tasks' && receiptId)
  );

  const handleClearFilters = () => {
    setSearch('');
    setWarehouseId(undefined);
    setStatus(undefined);
    setQueuePage(1);
    setTaskPage(1);
    if (purchaseOrderId || receiptId) {
      const next = new URLSearchParams(searchParams);
      next.delete('purchaseOrderId');
      next.delete('receiptId');
      setSearchParams(next, { replace: true });
    }
  };

  return <PageContainer>
    <PageHeader title="Cất hàng lên kệ" />
      <ExcelExportButton url={currentTab === "queue" ? "/purchase-receiving/queue" : "/putaway-tasks"} title={currentTab === "queue" ? "Hang cho cat" : "Lenh cat hang"} params={{ limit: 10, warehouseId, purchaseOrderId, q, ...(currentTab === "tasks" ? { status, receiptId } : { stage: "AWAITING_PUTAWAY" }) }} />
    <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
      <div className="flex flex-wrap items-end gap-4">
        <Input
          aria-label={currentTab === 'queue' ? 'Tìm số phiếu nhập' : 'Tìm mã lệnh cất'}
          placeholder={currentTab === 'queue' ? 'Tìm mã phiếu nhập...' : 'Tìm mã lệnh cất...'}
          allowClear
          maxLength={100}
          prefix={<SearchOutlined className="text-slate-400" />}
          className="w-56"
          value={search}
          onChange={e => {
            setSearch(e.target.value);
            setQueuePage(1);
            setTaskPage(1);
          }}
        />
        {currentTab === 'tasks' && (
          <label className="space-y-1">
            <span className="block text-xs text-slate-600">Trạng thái</span>
            <Select
              aria-label="Trạng thái lệnh cất"
              allowClear
              placeholder="Tất cả trạng thái"
              className="w-44"
              value={status}
              options={Object.entries(statusLabels).map(([value, label]) => ({ value, label }))}
              onChange={value => {
                setStatus(value);
                setTaskPage(1);
              }}
            />
          </label>
        )}
        {canListWarehouses && (
          <label className="space-y-1">
            <span className="block text-xs text-slate-600">Kho</span>
            <Select
              aria-label="Kho"
              allowClear
              placeholder="Tất cả kho"
              className="w-48"
              value={warehouseId}
              options={(warehouses.data?.data.warehouses ?? []).map(row => ({ value: row.id, label: row.name }))}
              onChange={value => {
                setWarehouseId(value);
                setQueuePage(1);
                setTaskPage(1);
              }}
            />
          </label>
        )}
        {hasActiveFilters && <Button icon={<ClearOutlined />} onClick={handleClearFilters}>Xóa lọc</Button>}
      </div>
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <Button variant="outline" leftIcon={<ReloadOutlined />} onClick={() => void (currentTab === 'queue' ? queue.refetch() : tasks.refetch())}>Làm mới</Button>
        {canPlan && canReadQueue && <Button type="primary" leftIcon={<PlusOutlined />} to="/putaway-tasks/create">Tạo lệnh</Button>}
      </div>
    </div>
    <Tabs activeKey={currentTab} onChange={setTab} className="[&_.ant-tabs-nav]:mb-0" items={[
      ...(canReadQueue ? [{ key: 'queue', label: 'Phiếu chờ cất', children: <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
        {queue.isError && <Alert type="error" message="Không tải được phiếu chờ cất" />}
        <Table<ReceivingDocument> rowKey="_id" loading={queue.isFetching} dataSource={queue.data?.data.items ?? []}
          pagination={{ current: queuePage, pageSize: 10, total: queue.data?.data.total, onChange: setQueuePage, showSizeChanger: false }}
          locale={{ emptyText: 'Chưa có phiếu chờ cất phù hợp.' }}
          columns={[
            { title: 'Số phiếu nhập', dataIndex: 'documentNo', render: (number: string, row) => <Link className="text-brand" to={`/receipts/${encodeURIComponent(row._id)}?kind=PURCHASE`}>{number}</Link> },
            { title: 'Đơn mua hàng', render: (_, row) => row.header.purchaseOrderId || '—' },
            { title: 'Số dòng', align: 'right', render: (_, row) => row.lines?.length ?? 0 },
            { title: 'Ngày nhập kho', render: (_, row) => row.header.postedAt ? new Date(row.header.postedAt).toLocaleString('vi-VN') : '—' },
            ...(canPlan ? [{ title: 'Thao tác', render: (_: unknown, row: ReceivingDocument) => <Button size="small" leftIcon={<PlusOutlined />} to={`/putaway-tasks/create?receiptId=${encodeURIComponent(row._id)}`}>Tạo lệnh</Button> }] : []),
          ]} />
      </div> }] : []),
      { key: 'tasks', label: 'Lệnh cất', children: <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
        {tasks.isError && <Alert type="error" message="Không tải được lệnh cất" />}
        <Table<PutawayListItem> rowKey="_id" loading={tasks.isFetching} dataSource={tasks.data?.data.items ?? []}
          pagination={{ current: taskPage, pageSize: 10, total: tasks.data?.data.total, onChange: setTaskPage, showSizeChanger: false }}
          locale={{ emptyText: 'Chưa có lệnh cất phù hợp.' }}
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
  </PageContainer>;
}
