import { ExcelExportButton } from '@shared/components/ExcelExportButton';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, EmptyState, PageContainer, PageHeader, Table, TableSkeleton, Tabs, Tag } from '@shared/ui';
import { useHasPermission, useStatusTabParam, type StatusTabDefinition } from '@shared/hooks';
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
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Button variant="outline" leftIcon={<ReloadOutlined />} loading={isFetching} onClick={() => void refetch()}>Làm mới</Button>
      {canInspect && <Button type="primary" leftIcon={<PlusOutlined />} to="/inspections/create">Kiểm hàng</Button>}
      <ExcelExportButton url="/custody-receipts" title="Hang tam giu" params={{ limit: 10, status }} disabled={isFetching || isError} />
    </div>
    <div className="bg-white rounded-xl border border-border-divider shadow-xs p-6 space-y-4">
      <Tabs
        activeKey={activeTab}
        className="[&_.ant-tabs-nav]:mb-0"
        onChange={handleTabChange}
        items={tabItems}
      />
      {isError && <Alert type="error" showIcon message="Không tải được danh sách phiếu tạm giữ" />}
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
    </div>
  </PageContainer>;
}
