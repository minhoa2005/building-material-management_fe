import { isReceiptCreateKindVisible } from '@config/salesVisibility';
import { ExcelExportButton } from '@shared/components/ExcelExportButton';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ClearOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, CollapsibleFilters, DatePicker, EmptyState, Input, PageContainer, PageHeader, Pagination, Select, Table, TableSkeleton, Tabs, Tag } from '@shared/ui';
import { useIsMobile, useSessionPermissions, useStatusTabParam, type StatusTabDefinition } from '@shared/hooks';
import { useDebounce } from '@shared/hooks/useDebounce';
import { useGetWarehouseOptionsQuery } from '@shared/api/warehouseLocationsApi';
import { formatDate } from '@shared/lib';
import { useUnitName } from '@shared/lib/useUnitName';
import { getReceiptStatusTag } from '../detail/utils';
import { GOODS_RECEIPT_KINDS, receiptCreatePermission, useGetReceiptsListQuery } from '../api/receiptsApi';
import { canReadReceiptKind } from '../api/receiptPermissions';
import type { GenericReceiptDocument } from '@shared/types/receipts/receipt.types';

const RECEIPT_STATUS_TABS: readonly StatusTabDefinition[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'pending_approval', label: getReceiptStatusTag('PENDING_APPROVAL').label, status: 'PENDING_APPROVAL' },
  { key: 'approved', label: getReceiptStatusTag('APPROVED').label, status: 'APPROVED' },
  { key: 'posted', label: getReceiptStatusTag('POSTED').label, status: 'POSTED' },
  { key: 'reversed', label: getReceiptStatusTag('REVERSED').label, status: 'REVERSED' },
  { key: 'cancelled', label: getReceiptStatusTag('CANCELLED').label, status: 'CANCELLED' },
  { key: 'draft', label: getReceiptStatusTag('DRAFT').label, status: 'DRAFT' },
];

function monthRange(month: string) {
  if (!/^\d{4}-\d{2}$/.test(month)) return {};
  const start = new Date(`${month}-01T00:00:00+07:00`);
  const [year, value] = month.split('-').map(Number);
  const nextMonth = new Date(Date.UTC(year, value, 1) - 7 * 3_600_000);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(nextMonth.getTime())) return {};
  return { from: start.toISOString(), to: new Date(nextMonth.getTime() - 1).toISOString() };
}

export function ReceiptsListPage() {
  const isMobile = useIsMobile();
  const unitName = useUnitName();
  const [params, setParams] = useSearchParams();
  const permissions = useSessionPermissions();
  const [page, setPage] = useState(1);
  const { activeKey: activeTab, statusParam: status, tabItems, handleTabChange } = useStatusTabParam({
    tabs: RECEIPT_STATUS_TABS,
    onChangeTab: () => setPage(1),
  });
  const visibleKinds = GOODS_RECEIPT_KINDS.filter(item => canReadReceiptKind(item.value, permissions));
  const kind = visibleKinds.find(item => item.value === params.get('kind'))?.value;
  const setKind = (value: GenericReceiptDocument['documentKind'] | undefined) => setParams(previous => {
    const next = new URLSearchParams(previous);
    if (value) next.set('kind', value);
    else next.delete('kind');
    return next;
  }, { replace: true });
  const [search, setSearch] = useState('');
  const [month, setMonth] = useState('');
  const [warehouseId, setWarehouseId] = useState<string>();
  const q = useDebounce(search.trim(), 300);
  const canListWarehouses = permissions.includes('warehouse_location:read');
  const warehouses = useGetWarehouseOptionsQuery(undefined, { skip: !canListWarehouses });
  const query = useGetReceiptsListQuery({ page, limit: 10, status, kind, warehouseId, q: q || undefined, ...monthRange(month) });
  const canCreateDirect = GOODS_RECEIPT_KINDS.some(
    item => item.value !== 'PURCHASE' && isReceiptCreateKindVisible(item.value) && permissions.includes(receiptCreatePermission[item.value]),
  );
  const canCreatePurchase = permissions.includes(receiptCreatePermission.PURCHASE);
  const hasToolbarFilters = Boolean(kind || warehouseId || month || search);
  const hasActiveFilters = Boolean(kind || status || warehouseId || month || q);

  return <PageContainer>
    <PageHeader title="Phiếu nhập kho" />
    <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
      <CollapsibleFilters activeCount={[kind, warehouseId, month, search].filter(Boolean).length} className="grid grid-cols-1 gap-3 md:flex md:flex-wrap md:items-end md:gap-4">
        <label className="w-full space-y-1 md:w-auto"><span className="block text-xs text-text-secondary">Loại phiếu</span>
          <Select aria-label="Loại phiếu" allowClear className="w-full md:w-48" placeholder="Tất cả loại phiếu" options={visibleKinds}
            value={kind} onChange={value => { setKind(value); setPage(1); }} /></label>
        {canListWarehouses && <label className="w-full space-y-1 md:w-auto"><span className="block text-xs text-text-secondary">Kho nhập</span>
          <Select aria-label="Kho nhập" allowClear className="w-full md:w-44" placeholder="Tất cả kho" value={warehouseId}
            loading={warehouses.isFetching}
            options={(warehouses.data?.data.warehouses ?? []).map(row => ({ value: row.id, label: row.name }))}
            onChange={value => { setWarehouseId(value); setPage(1); }} /></label>}
        <div className="w-full space-y-1 md:w-auto">
          <label htmlFor="receipts-month-filter" className="block text-(length:--font-size-sm) text-text-secondary">
            Tháng lập phiếu
          </label>
          <DatePicker
            id="receipts-month-filter"
            picker="month"
            aria-label="Tháng lập phiếu"
            placeholder="Tất cả các tháng"
            className="w-full md:w-44"
            value={month}
            onValueChange={(next) => {
              setMonth(next);
              setPage(1);
            }}
          />
        </div>
        <Input aria-label="Tìm số phiếu" allowClear placeholder="Tìm số phiếu" className="w-full md:w-52" value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }} />
        {hasToolbarFilters && <Button icon={<ClearOutlined />} className="w-full md:w-auto" onClick={() => {
          setKind(undefined); setWarehouseId(undefined); setMonth(''); setSearch(''); setPage(1);
        }}>Xóa lọc</Button>}
      </CollapsibleFilters>
      <div className="flex flex-wrap items-center gap-2 shrink-0 max-[768px]:w-full max-[768px]:[&>a]:w-full">
        <Button variant="outline" leftIcon={<ReloadOutlined />} loading={query.isFetching} className="flex-1 min-[769px]:flex-none" onClick={() => void query.refetch()}>Làm mới</Button>
        {canCreateDirect ? (
          <Button type="primary" className="w-full min-[769px]:w-auto" leftIcon={<PlusOutlined aria-hidden />} to="/receipts/create">
            Tạo phiếu
          </Button>
        ) : canCreatePurchase ? (
          <Button type="primary" className="w-full min-[769px]:w-auto" leftIcon={<PlusOutlined aria-hidden />} to="/inspections/create">
            Tạo phiếu nhập mua
          </Button>
        ) : null}
        <div className="flex-1 min-[769px]:flex-none [&_button]:w-full min-[769px]:[&_button]:w-auto">
          <ExcelExportButton url="/goods-receipts" title="Phieu nhap kho" params={{ limit: 10, status, kind, warehouseId, q: q || undefined, ...monthRange(month) }} filterRows={rows => rows.filter(row => canReadReceiptKind(String(row.documentKind), permissions))} disabled={query.isFetching || query.isError} />
        </div>
      </div>
    </div>
    <div className="bg-white rounded-xl border border-border-divider shadow-xs p-4 md:p-6 space-y-4">
      <Tabs
        activeKey={activeTab}
        className="status-tabs-wrap [&_.ant-tabs-nav]:mb-0"
        onChange={handleTabChange}
        items={tabItems}
      />
      {query.isError && <Alert type="error" showIcon message="Không tải được phiếu nhập kho" action={<Button icon={<ReloadOutlined />} onClick={() => void query.refetch()}>Thử lại</Button>} />}
      {isMobile ? (
        (() => {
          const visibleItems = (query.currentData?.data.items ?? []).filter(row => canReadReceiptKind(String(row.documentKind), permissions));
          const total = query.currentData?.data.total ?? 0;
          if (query.isLoading) {
            return <TableSkeleton rows={4} columns={3} ariaLabel="Đang tải danh sách phiếu nhập kho" />;
          }
          if (visibleItems.length === 0) {
            return <div className="py-6"><EmptyState description={hasActiveFilters ? 'Chưa có phiếu nhập kho phù hợp.' : 'Chưa có phiếu nhập kho nào.'} /></div>;
          }
          return (
            <div className="space-y-3">
              {visibleItems.map((row) => {
                const statusTag = getReceiptStatusTag(row.workflowStatus);
                const kindLabel = GOODS_RECEIPT_KINDS.find(item => item.value === row.documentKind)?.label ?? '—';
                const detailHref = `/receipts/${encodeURIComponent(row._id)}?kind=${row.documentKind}`;
                return (
                  <article key={row._id} className="rounded-lg border border-border-divider bg-bg-card p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <Link className="font-semibold text-(length:--font-size-md) text-brand hover:underline break-all" to={detailHref}>
                        {row.documentNo}
                      </Link>
                      <Tag color={statusTag.color} className="m-0 text-(length:--font-size-sm) text-text-main!">
                        {statusTag.label}
                      </Tag>
                    </div>
                    <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-2 text-(length:--font-size-sm)">
                      <div className="min-w-0">
                        <dt className="text-text-secondary">Loại phiếu</dt>
                        <dd className="m-0 font-medium text-text-main break-words">{kindLabel}</dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-text-secondary">Ngày lập</dt>
                        <dd className="m-0 tabular-nums text-text-main">{formatDate(row.createdAt, 'Asia/Ho_Chi_Minh') || '—'}</dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-text-secondary">Kho nhập</dt>
                        <dd className="m-0 font-medium text-text-main break-words">{row.header.warehouseName ?? '—'}</dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-text-secondary">Nhà cung cấp</dt>
                        <dd className="m-0 text-text-main break-words">{row.header.supplierName ?? '—'}</dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-text-secondary">Số dòng</dt>
                        <dd className="m-0 tabular-nums font-medium text-text-main">{row.lineCount ?? 0}</dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-text-secondary">Tổng số lượng</dt>
                        <dd className="m-0 tabular-nums font-semibold text-text-main">
                          {row.totalsByBaseUnit?.length
                            ? row.totalsByBaseUnit.map(({ quantity, unit }, index) => (
                                <div key={unit ?? index}>{quantity} {unit ? unitName(unit) : 'Không rõ đơn vị'}</div>
                              ))
                            : '—'}
                        </dd>
                      </div>
                    </dl>
                    <div className="border-t border-border-divider pt-3">
                      <Button variant="outline" to={detailHref} className="w-full">
                        Xem chi tiết
                      </Button>
                    </div>
                  </article>
                );
              })}
              {total > 10 && (
                <div className="flex justify-center pt-2">
                  <Pagination current={page} pageSize={10} total={total} onChange={setPage} showSizeChanger={false} />
                </div>
              )}
            </div>
          );
        })()
      ) : (
        <Table<GenericReceiptDocument> rowKey="_id" scroll={{ x: 'max-content' }} loading={query.isFetching && Boolean(query.currentData?.data.items?.length)} dataSource={(query.currentData?.data.items ?? []).filter(row => canReadReceiptKind(String(row.documentKind), permissions))}
          pagination={{ current: page, pageSize: 10, total: query.currentData?.data.total, onChange: setPage, showSizeChanger: false }}
          locale={{ emptyText: query.isLoading ? <TableSkeleton rows={5} columns={8} ariaLabel="Đang tải danh sách phiếu nhập kho" /> : <div className="py-6"><EmptyState description={hasActiveFilters ? 'Chưa có phiếu nhập kho phù hợp.' : 'Chưa có phiếu nhập kho nào.'} /></div> }}
          columns={[
            { title: 'Số phiếu', dataIndex: 'documentNo', render: (number: string, row) =>
              <Link className="font-semibold text-brand hover:underline" to={`/receipts/${encodeURIComponent(row._id)}?kind=${row.documentKind}`}>{number}</Link> },
            { title: 'Loại phiếu', render: (_, row) => GOODS_RECEIPT_KINDS.find(kind => kind.value === row.documentKind)?.label ?? '—' },
            { title: 'Ngày lập', className: 'tabular-nums', render: (_, row) => formatDate(row.createdAt, 'Asia/Ho_Chi_Minh') || '—' },
            { title: 'Kho nhập', render: (_, row) => row.header.warehouseName ?? '—' },
            { title: 'Nhà cung cấp', render: (_, row) => row.header.supplierName ?? '—' },
            { title: 'Số dòng', dataIndex: 'lineCount', align: 'right', className: 'tabular-nums' },
            { title: 'Tổng số lượng', align: 'right', className: 'tabular-nums', render: (_, row) => row.totalsByBaseUnit?.length
              ? row.totalsByBaseUnit.map(({ quantity, unit }, index) => <div key={unit ?? index}>{quantity} {unit ? unitName(unit) : 'Không rõ đơn vị'}</div>)
              : '—' },
            { title: 'Trạng thái', render: (_, row) => {
              const status = getReceiptStatusTag(row.workflowStatus);
              return <Tag color={status.color} className="text-(length:--font-size-sm) text-text-main!">{status.label}</Tag>;
            } },
          ]} />
      )}
    </div>
  </PageContainer>;
}
