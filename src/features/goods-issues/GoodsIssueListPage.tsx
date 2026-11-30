import { isGoodsIssueKindVisible } from '@config/salesVisibility';
import { ExcelExportButton } from '@shared/components/ExcelExportButton';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import { Alert, Button, Input, Select, Table, Tag, SearchFilterInput } from '@shared/ui';
import { PageContainer, PageHeader, AdvancedSearchDrawer, SectionCard } from '@shared/components';
import { useCurrentRole, useHasPermission, useDebounce } from '@shared/hooks';
import { useGoodsIssuesQuery, type GoodsIssue } from './api';
import { issueStatuses, issuePath, issueReason, errorText, dateLabel, issueDateFilters } from './presentation';

export function GoodsIssueListPage() {
  const role = useCurrentRole(), allowed = useHasPermission('goods_issue:read'), createPermission = useHasPermission('goods_issue:create');
  const canCreate = createPermission && role !== 'sales';
  const [q, setSearch] = useState(''), search = useDebounce(q.trim(), 300);
  const [page, setPage] = useState(1), [drawer, setDrawer] = useState(false);
  const [filters, setFilters] = useState({ sourceRequest: '', status: '', from: '', to: '', issueKind: '' }), [draft, setDraft] = useState(filters);
  const [params] = useSearchParams();
  const salesOrderId = params.get('salesOrderId') || undefined, warehouseId = params.get('warehouseId') || undefined;
  const query = useGoodsIssuesQuery({ page, salesOrderId, warehouseId, ...(search && { q: search }), ...(filters.sourceRequest && { sourceRequest: filters.sourceRequest }), ...(filters.status && { status: filters.status }), ...(filters.issueKind && { issueKind: filters.issueKind }), ...issueDateFilters(filters.from, filters.to) }, { skip: !allowed });
  const active = Object.values(filters).some(Boolean);
  return <PageContainer><PageHeader className="max-[769px]:[&_.page-heading-actions]:w-full max-[769px]:[&_.page-heading-actions>a]:w-full" title="Phiếu xuất kho" subtitle="Tra cứu phiếu theo mã tham chiếu, ngày xuất và trạng thái." extra={canCreate && <Button className="w-full min-[769px]:w-auto" to="/goods-issues/create" leftIcon={<PlusOutlined aria-hidden />}>Tạo phiếu xuất</Button>} />
    {!allowed ? <Alert type="error" title="Bạn không có quyền xem phiếu xuất." /> : <>
      <ExcelExportButton url="/goods-issues" title="Phiếu xuất kho" params={{ salesOrderId, warehouseId, q: search || undefined, sourceRequest: filters.sourceRequest || undefined, status: filters.status || undefined, issueKind: filters.issueKind || undefined, ...issueDateFilters(filters.from, filters.to), limit: 20 }} filterRows={rows => rows.filter(row => { const header = row.header as GoodsIssue['header'] | undefined; return isGoodsIssueKindVisible(header?.issueKind, header?.fulfillmentMode); })} disabled={query.isFetching || !!query.error} /><div className="flex flex-col gap-4 md:flex-row md:justify-between"><Button variant="outline" leftIcon={<ReloadOutlined aria-hidden />} onClick={() => void query.refetch()}>Làm mới</Button><SearchFilterInput width="100%" className="md:max-w-sm" value={q} placeholder="Tìm số phiếu xuất" onChange={value => { setSearch(value); setPage(1); }} hasActiveFilter={active} onOpenFilter={() => { setDraft(filters); setDrawer(true); }} /></div>
      {salesOrderId && <p>Yêu cầu mua hàng: {salesOrderId} · <Link to="/goods-issues">Xem tất cả phiếu xuất</Link></p>}
      {active && <div className="flex flex-wrap gap-2">{Object.entries(filters).filter(([, value]) => value).map(([key, value]) => <Tag key={key} closable onClose={() => { setFilters(current => ({ ...current, [key]: '' })); setPage(1); }}>{({ sourceRequest: 'Yêu cầu', status: 'Trạng thái', from: 'Từ', to: 'Đến', issueKind: 'Loại phiếu' }[key])}: {key === 'issueKind' ? issueReason(value) : issueStatuses[value] || value}</Tag>)}</div>}
      {query.error ? <Alert type="error" title={errorText(query.error)} action={<Button onClick={() => void query.refetch()}>Thử lại</Button>} /> : <SectionCard><Table<GoodsIssue> rowKey="id" loading={query.isFetching} dataSource={(query.currentData?.items ?? []).filter(row => isGoodsIssueKindVisible(row.header?.issueKind, row.header?.fulfillmentMode))} scroll={{ x: 'max-content' }} locale={{ emptyText: 'Chưa có phiếu xuất phù hợp.' }} pagination={{ current: page, pageSize: 20, total: query.currentData?.total ?? 0, onChange: setPage, showSizeChanger: false }} columns={[
        { title: 'Số phiếu', render: (_, row) => <Link to={issuePath(row.id, row.header?.issueKind)}>{row.documentNo}</Link> },
        { title: 'Tham chiếu', render: (_, row) => row.header?.referenceNo || '—' },
        { title: 'Lý do xuất', render: (_, row) => issueReason(row.header?.issueKind) },
        { title: 'Kho xuất', render: (_, row) => row.warehouse?.name ?? '—' },
        { title: 'Ngày xuất', render: (_, row) => dateLabel(row.occurredAt) },
        { title: 'Trạng thái', render: (_, row) => <Tag>{issueStatuses[row.workflowStatus] ?? row.workflowStatus}</Tag> },
        { title: 'Thao tác', render: (_, row) => <Button variant="link" to={issuePath(row.id, row.header?.issueKind)}>Xem chi tiết</Button> },
      ]} /></SectionCard>}
      <AdvancedSearchDrawer open={drawer} onClose={() => setDrawer(false)} onApply={() => { if (!draft.from || !draft.to || draft.from <= draft.to) { setFilters(draft); setPage(1); } }} onReset={() => { const empty = { sourceRequest: '', status: '', from: '', to: '', issueKind: '' }; setDraft(empty); setFilters(empty); setPage(1); }}>
        <label className="space-y-2"><span>Mã đơn / chứng từ nguồn</span><Input aria-label="Mã đơn / chứng từ nguồn" value={draft.sourceRequest} onChange={e => setDraft({ ...draft, sourceRequest: e.target.value })} /></label>
        <label className="space-y-2"><span>Loại phiếu</span><Select aria-label="Loại phiếu" className="w-full" allowClear
          value={draft.issueKind || undefined} options={['SALE', 'OTHER', ...(role !== 'sales' ? ['SUPPLIER_RETURN', 'SUPPLIER_CUSTODY_RELEASE', 'TRANSFER'] : [])].map(value => ({ value, label: issueReason(value) }))}
          onChange={value => setDraft({ ...draft, issueKind: value || '' })} /></label>
        <label className="space-y-2"><span>Trạng thái</span><Select aria-label="Trạng thái" className="w-full" allowClear value={draft.status || undefined} options={['PENDING_APPROVAL', 'DRAFT', 'PICKED', 'POSTED', 'CANCELLED'].map(value => ({ value, label: issueStatuses[value] }))} onChange={value => setDraft({ ...draft, status: value || '' })} /></label>
        <label className="space-y-2"><span>Ngày xuất từ</span><Input aria-label="Ngày xuất từ" type="date" value={draft.from} max={draft.to || undefined} onChange={e => setDraft({ ...draft, from: e.target.value })} /></label>
        <label className="space-y-2"><span>Ngày xuất đến</span><Input aria-label="Ngày xuất đến" type="date" value={draft.to} min={draft.from || undefined} onChange={e => setDraft({ ...draft, to: e.target.value })} /></label>
        {draft.from && draft.to && draft.from > draft.to && <Alert type="error" title="Ngày kết thúc phải từ ngày bắt đầu trở đi." />}
      </AdvancedSearchDrawer>
    </>}</PageContainer>;
}
