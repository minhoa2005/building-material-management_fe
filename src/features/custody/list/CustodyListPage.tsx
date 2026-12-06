import { ExcelExportButton } from '@shared/components/ExcelExportButton';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, EmptyState, PageContainer, PageHeader, Pagination, Table, TableSkeleton, Tabs, Tag } from '@shared/ui';
import { useHasPermission, useIsMobile, useStatusTabParam, type StatusTabDefinition } from '@shared/hooks';
import type { ReceivingDocument } from '@shared/types/receiving/receiving.types';
import { useListCustodyReceiptsQuery } from '../api/custodyApi';
import { formatDateTimeVi } from '@shared/lib/format';

const labels: Record<string, string> = {
  DRAFT: 'Chờ cất giữ',
  POSTED: 'Đang tạm giữ',
  CLOSED: 'Đã đóng',
  CANCELLED: 'Đã hủy',
  REVERSED: 'Đã đảo',
};

const CUSTODY_STATUS_TABS: readonly StatusTabDefinition[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'posted', label: labels.POSTED, status: 'POSTED' },
  { key: 'reversed', label: labels.REVERSED, status: 'REVERSED' },
  { key: 'cancelled', label: labels.CANCELLED, status: 'CANCELLED' },
  { key: 'draft', label: labels.DRAFT, status: 'DRAFT' },
];

function statusColor(status: string) {
  if (status === 'DRAFT') return 'warning';
  if (status === 'POSTED') return 'success';
  if (status === 'CANCELLED' || status === 'REVERSED') return 'error';
  return 'default';
}

export function CustodyListPage() {
  const isMobile = useIsMobile();
  const canInspect = useHasPermission('goods_receipt_inspection:create');
  const [page, setPage] = useState(1);
  const { activeKey: activeTab, statusParam: status, tabItems, handleTabChange } = useStatusTabParam({
    tabs: CUSTODY_STATUS_TABS,
    onChangeTab: () => setPage(1),
  });
  const { data, isLoading, isFetching, isError, refetch } = useListCustodyReceiptsQuery({ page, limit: 10, status });
  const items = data?.data.items ?? [];
  const total = data?.data.total;
  return <PageContainer>
    <PageHeader title="Hàng tạm giữ" />
    <div className="flex flex-wrap items-center justify-end gap-2 max-[768px]:w-full max-[768px]:[&>a]:w-full">
      <Button variant="outline" leftIcon={<ReloadOutlined />} loading={isFetching} className="flex-1 min-[769px]:flex-none" onClick={() => void refetch()}>Làm mới</Button>
      {canInspect && <Button type="primary" leftIcon={<PlusOutlined />} className="w-full min-[769px]:w-auto" to="/inspections/create">Kiểm hàng</Button>}
      <div className="flex-1 min-[769px]:flex-none [&_button]:w-full min-[769px]:[&_button]:w-auto">
        <ExcelExportButton url="/custody-receipts" title="Hang tam giu" params={{ limit: 10, status }} disabled={isFetching || isError} />
      </div>
    </div>
    <div className="bg-white rounded-xl border border-border-divider shadow-xs p-4 md:p-6 space-y-4">
      <Tabs
        activeKey={activeTab}
        className="status-tabs-wrap [&_.ant-tabs-nav]:mb-0"
        onChange={handleTabChange}
        items={tabItems}
      />
      {isError && <Alert type="error" showIcon message="Không tải được danh sách phiếu tạm giữ" />}
      {isMobile ? (
        isLoading ? (
          <TableSkeleton rows={4} columns={3} ariaLabel="Đang tải danh sách phiếu tạm giữ" />
        ) : items.length === 0 ? (
          <div className="py-6">
            <EmptyState description={status ? 'Không tìm thấy phiếu tạm giữ phù hợp.' : 'Chưa có phiếu tạm giữ nào.'} />
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((row) => (
              <article key={row._id} className="rounded-lg border border-border-divider bg-bg-card p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <Link className="font-semibold text-(length:--font-size-md) text-brand hover:underline break-all" to={`/custody-receipts/${encodeURIComponent(row._id)}`}>
                    {row.documentNo}
                  </Link>
                  <Tag color={statusColor(row.workflowStatus)} className="m-0 shrink-0 text-(length:--font-size-sm) text-text-main!">
                    {labels[row.workflowStatus] ?? '—'}
                  </Tag>
                </div>
                <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-2 text-(length:--font-size-sm)">
                  <div className="min-w-0">
                    <dt className="text-text-secondary">Đơn mua hàng</dt>
                    <dd className="m-0 font-medium text-text-main break-words">{row.header.purchaseOrderNo ?? row.header.purchaseOrderId ?? '—'}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-text-secondary">Phiếu kiểm nguồn</dt>
                    <dd className="m-0 font-medium text-text-main break-words">{row.sourceInspection?.documentNo ?? '—'}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-text-secondary">Kho</dt>
                    <dd className="m-0 text-text-main break-words">{row.header.warehouseName ?? '—'}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-text-secondary">Số dòng</dt>
                    <dd className="m-0 tabular-nums font-medium text-text-main">{row.lines?.length ?? 0}</dd>
                  </div>
                  <div className="min-w-0 col-span-2">
                    <dt className="text-text-secondary">Ngày tạo</dt>
                    <dd className="m-0 tabular-nums text-text-main">{row.createdAt ? formatDateTimeVi(row.createdAt) : '—'}</dd>
                  </div>
                </dl>
              </article>
            ))}
            {(total ?? 0) > 10 && (
              <div className="flex justify-center pt-2">
                <Pagination current={page} pageSize={10} total={total} showSizeChanger={false} onChange={setPage} />
              </div>
            )}
          </div>
        )
      ) : (
        <Table<ReceivingDocument> rowKey="_id" scroll={{ x: 'max-content' }} loading={isFetching && items.length > 0} dataSource={items}
          pagination={{ current: page, pageSize: 10, total, onChange: setPage, showSizeChanger: false }}
          locale={{ emptyText: isLoading ? <TableSkeleton rows={5} columns={7} ariaLabel="Đang tải danh sách phiếu tạm giữ" /> : <div className="py-6"><EmptyState description={status ? 'Không tìm thấy phiếu tạm giữ phù hợp.' : 'Chưa có phiếu tạm giữ nào.'} /></div> }}
          columns={[
            { title: 'Số phiếu', dataIndex: 'documentNo', render: (name: string, row) => <Link className="font-semibold text-brand hover:underline" to={`/custody-receipts/${encodeURIComponent(row._id)}`}>{name}</Link> },
            { title: 'Đơn mua hàng', render: (_, row) => row.header.purchaseOrderNo ?? row.header.purchaseOrderId ?? '—' },
            { title: 'Phiếu kiểm nguồn', render: (_, row) => row.sourceInspection?.documentNo ?? '—' },
            { title: 'Kho', render: (_, row) => row.header.warehouseName ?? '—' },
            { title: 'Số dòng', align: 'right', className: 'tabular-nums', render: (_, row) => row.lines?.length ?? 0 },
            { title: 'Ngày tạo', className: 'tabular-nums', render: (_, row) => row.createdAt ? formatDateTimeVi(row.createdAt) : '—' },
            { title: 'Trạng thái', render: (_, row) => <Tag color={statusColor(row.workflowStatus)} className="text-(length:--font-size-sm) text-text-main!">{labels[row.workflowStatus] ?? '—'}</Tag> },
          ]} />
      )}
    </div>
  </PageContainer>;
}
