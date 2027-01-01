import { useSessionPermissions } from '@shared/hooks';
import { useState } from 'react';
import { ReloadOutlined } from '@ant-design/icons';
import { Link, useSearchParams } from 'react-router-dom';
import { AdvancedSearchDrawer } from '@shared/components/AdvancedSearchDrawer';
import { issuePath } from '@features/goods-issues/presentation';
import { useDebounce } from '@shared/hooks/useDebounce';
import { formatDateTimeVi } from '@shared/lib/format';
import { Alert, Button, EmptyState, PageContainer, PageHeader, SearchFilterInput, Select, Table, Tabs, Tag } from '@shared/ui';
import type { ColumnsType } from '@shared/ui/Table';
import { useReturnInspectionsQuery, useWorkflowOptionsQuery, type ReturnInspectionFlow, type ReturnInspectionRow, type ReturnInspectionStatus } from '../api';
import { inspectionFlows, inspectionStatuses } from '../inspectionLabels';

const pageSize = 10;
const flowOptions = Object.entries(inspectionFlows).map(([value, label]) => ({ value, label }));
const statusTabs = [{ key: 'all', label: 'Tất cả' }, ...Object.entries(inspectionStatuses).map(([key, status]) => ({ key, label: status.label }))];

function parentPath(row: ReturnInspectionRow) {
  return (row.flow === 'CUSTOMER' ? '/returns/' : '/supplier-returns/') + encodeURIComponent(row.returnId);
}

function inspectionUrl(row: ReturnInspectionRow, queue: string) {
  const search = new URLSearchParams({ from: 'return-inspections' });
  if (queue) search.set('queue', queue);
  if (row.editMode) search.set('inspection', row.editMode);
  if (row.inspectionId) search.set('inspectionRecord', row.inspectionId);
  return parentPath(row) + '?' + search;
}

const nextActionLabels = {
  OPEN_RECEIPT_DRAFT: 'Mở phiếu nhập nháp',
  OPEN_DISPATCH_DRAFT: 'Mở phiếu xuất nháp',
  REVIEW_REVERSED_RECEIPT: 'Đối chiếu nhập đã hoàn tác',
  REVIEW_REVERSED_DISPATCH: 'Đối chiếu xuất đã hoàn tác',
  REPLACE_INSPECTION: 'Mở phiếu kiểm thay thế',
} satisfies Record<NonNullable<ReturnInspectionRow['nextAction']>, string>;

function nextActionUrl(row: ReturnInspectionRow, queue: string) {
  if (row.nextAction === 'OPEN_RECEIPT_DRAFT' && row.postingDraftId) {
    return `/receipts/${encodeURIComponent(row.postingDraftId)}?kind=CUSTOMER_RETURN`;
  }
  if (row.nextAction === 'OPEN_DISPATCH_DRAFT') {
    if (row.postingDraftId) return issuePath(row.postingDraftId);
    const params = new URLSearchParams({ posting: 'dispatch', from: 'return-inspections' });
    if (queue) params.set('queue', queue);
    return parentPath(row) + '?' + params;
  }
  return inspectionUrl(row, queue);
}

const columns = (queue: string): ColumnsType<ReturnInspectionRow> => [
  { title: 'Phiếu kiểm', key: 'inspection', render: (_, row) => (
    <Link to={inspectionUrl(row, queue)} className="font-semibold text-brand hover:underline" aria-label={`Mở phiếu kiểm ${row.returnNo}${row.sequence ? `, lần ${row.sequence}` : ''}`}>
      {row.sequence ? `Lần kiểm ${row.sequence}` : 'Kiểm hàng'}
    </Link>
  ) },
  { title: 'Đề nghị trả hàng', key: 'request', render: (_, row) => (
    <Link className="break-words font-semibold text-brand hover:underline" to={parentPath(row)}>{row.returnNo}</Link>
  ) },
  { title: 'Luồng trả hàng', dataIndex: 'flow', render: (flow: ReturnInspectionFlow) => inspectionFlows[flow] },
  { title: 'Kho', key: 'warehouse', render: (_, row) => row.warehouseCode || row.warehouseName || '—' },
  { title: 'Cập nhật', key: 'date', render: (_, row) => <span className="tabular-nums">{formatDateTimeVi(row.recordedAt)}</span> },
  { title: 'Trạng thái', dataIndex: 'status', render: (value: ReturnInspectionStatus) => (
    <Tag color={inspectionStatuses[value].color}>{inspectionStatuses[value].label}</Tag>
  ) },
  { title: 'Bước tiếp theo', key: 'action', render: (_, row) => (
    <Button size="small" variant="outline" to={nextActionUrl(row, queue)}>
      {row.nextAction ? nextActionLabels[row.nextAction] :
        row.status === 'WAITING' ? 'Bắt đầu kiểm' : row.editMode ? 'Mở bản nháp' : 'Xem kết quả kiểm'}
    </Button>
  ) },
];

export function ReturnInspectionsPage() {
  const [params, setParams] = useSearchParams();
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftFilters, setDraftFilters] = useState<{ flow?: ReturnInspectionFlow; warehouseId?: string }>({});
  const term = params.get('q')?.slice(0, 100) ?? '';
  const debouncedTerm = useDebounce(term.trim(), 300);
  const rawStatus = params.get('status');
  const status = statusTabs.some(tab => tab.key === rawStatus) && rawStatus !== 'all' ? rawStatus as ReturnInspectionStatus : undefined;
  const permissions = useSessionPermissions();
  const customer = permissions.includes('customer_return:read') && permissions.includes('customer_return:inspect');
  const supplier = permissions.includes('supplier_return:read') && permissions.includes('supplier_return:dispatch');
  const permittedFlows = flowOptions.filter(option => option.value === 'CUSTOMER' ? customer : supplier);
  const rawFlow = params.get('flow');
  const flow = permittedFlows.some(option => option.value === rawFlow) ? rawFlow as ReturnInspectionFlow : undefined;
  // A customer-only session can request its exact flow. The API scopes an unfiltered supplier-only request to all supplier flows.
  const queryFlow = customer && !supplier ? 'CUSTOMER' : flow;
  const rawWarehouse = params.get('warehouse');
  const warehouseId = rawWarehouse && /^[a-f\d]{24}$/i.test(rawWarehouse) ? rawWarehouse : undefined;
  const requestedPage = Number(params.get('page'));
  const page = Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 10000 ? requestedPage : 1;
  const { currentData, isFetching, isError, refetch } = useReturnInspectionsQuery({ page, status, flow: queryFlow, warehouseId, search: term.trim() ? debouncedTerm : undefined }, { skip: !customer && !supplier });
  const options = useWorkflowOptionsQuery(undefined, { skip: !permissions.includes('warehouse_location:read') || (!filterOpen && !warehouseId) });
  const warehouses = options.data?.warehouses ?? [];
  const warehouse = warehouses.find(item => item._id === warehouseId);
  const filtered = Boolean(term || status || flow || warehouseId);

  function update(changes: Record<string, string | undefined>, replace = false) {
    const next = new URLSearchParams(params);
    next.delete('page');
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next, { replace });
  }

  return <PageContainer>
    <PageHeader title="Phiếu kiểm hàng trả" subtitle="Theo dõi kiểm hàng khách trả và kiểm hàng trước khi trả nhà cung cấp." />
    <div className="min-w-0 space-y-4">
      <Tabs activeKey={status ?? 'all'} items={statusTabs} onChange={key => update({ status: key === 'all' ? undefined : key })} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex w-full flex-wrap items-center gap-2 md:w-auto">
          <Button variant="outline" className="w-full md:w-auto" leftIcon={<ReloadOutlined aria-hidden />} onClick={() => void refetch()} disabled={isFetching}>Làm mới</Button>
          {currentData && <span aria-live="polite" className="text-sm text-text-secondary">Tổng số: <strong>{currentData.total}</strong> kết quả</span>}
        </div>
        <div className="w-full md:w-80">
          <SearchFilterInput width="100%" placeholder="Tìm theo mã đề nghị trả hàng" value={term}
            onChange={value => update({ q: value.slice(0, 100) }, true)}
            onOpenFilter={() => { setDraftFilters({ flow, warehouseId }); setFilterOpen(true); }}
            hasActiveFilter={Boolean(flow || warehouseId)} />
        </div>
      </div>
      {(flow || warehouseId) && <div className="flex flex-wrap items-center gap-2" aria-label="Bộ lọc đang áp dụng">
        {flow && <Tag closable onClose={() => update({ flow: undefined })}>{inspectionFlows[flow]}</Tag>}
        {warehouseId && <Tag closable onClose={() => update({ warehouse: undefined })}>{warehouse?.code ?? 'Kho đã chọn'}</Tag>}
      </div>}
      {isError ? <Alert type="error" showIcon message="Không tải được danh sách phiếu kiểm."
        action={<Button variant="outline" onClick={() => void refetch()}>Thử lại</Button>} />
        : <Table<ReturnInspectionRow>
          rowKey={row => `${row.flow}:${row.returnId}:${row.inspectionId ?? row.status}`}
          columns={columns(params.toString())} dataSource={(currentData?.items ?? []).filter(row => row.flow === 'CUSTOMER' ? customer : supplier)} loading={isFetching}
          scroll={{ x: 'max-content' }}
          pagination={{ current: page, pageSize, total: currentData?.total, showSizeChanger: false, onChange: next => update({ page: next === 1 ? undefined : String(next) }) }}
          locale={{ emptyText: !isFetching && <EmptyState variant="simple"
            description={filtered ? 'Không có phiếu kiểm phù hợp với bộ lọc.' : 'Chưa có đề nghị cần kiểm hoặc phiếu kiểm hàng trả.'}
            action={filtered && <Button variant="outline" onClick={() => setParams({})}>Xóa bộ lọc</Button>} /> }}
        />}
    </div>
    <AdvancedSearchDrawer open={filterOpen} onClose={() => setFilterOpen(false)} onReset={() => setDraftFilters({})}
      onApply={() => update({ flow: draftFilters.flow, warehouse: draftFilters.warehouseId })}>
      {supplier && <div className="flex flex-col gap-1">
        <label htmlFor="return-inspection-flow">Luồng trả hàng</label>
        <Select id="return-inspection-flow" allowClear placeholder="Tất cả luồng" value={draftFilters.flow}
          options={permittedFlows} onChange={value => setDraftFilters(current => ({ ...current, flow: value }))} />
      </div>}
      {permissions.includes('warehouse_location:read') && <div className="flex flex-col gap-1">
        <label htmlFor="return-inspection-warehouse">Kho</label>
        <Select id="return-inspection-warehouse" allowClear placeholder="Tất cả kho" value={draftFilters.warehouseId} loading={options.isFetching}
          options={warehouses.map(item => ({ value: item._id, label: [item.code, item.name].filter(Boolean).join(' · ') }))}
          onChange={value => setDraftFilters(current => ({ ...current, warehouseId: value }))} />
        {options.isError && <Alert type="error" message="Không tải được danh sách kho." action={<Button onClick={() => void options.refetch()}>Thử lại</Button>} />}
      </div>}
    </AdvancedSearchDrawer>
  </PageContainer>;
}
