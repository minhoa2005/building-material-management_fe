import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CloseOutlined } from '@ant-design/icons';
import { Alert, AdvancedSearchDrawer, Breadcrumb, Button, Empty, Form, Input, Select, SearchFilterInput, Table, Tag, type ColumnsType } from '@shared/ui';
import { useDebounce } from '@shared/hooks/useDebounce';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { errorText } from '@shared/lib/documentError';
import { stocktakeTime } from '../components/StocktakeOverview';
import { useStocktakePlanListQuery, type StocktakePlan } from './api';
import { DueTag, dueStateOptions, frequencyText, periodLabel, periodMonthKey, planStatusColor, planStatusText, statusOptions } from './labels';

const pageClass = 'operations-page w-full min-w-0 space-y-6 p-6';

type Filters = { warehouseId: string; status: string; dueState: string; month: string };
const emptyFilters: Filters = { warehouseId: '', status: '', dueState: '', month: '' };
const PAGE_SIZE = 20;
/** The server has no month filter: with one set, take the largest page it allows and filter and page here. */
const MONTH_FETCH_LIMIT = 100;
const optionLabel = (options: { value: string; label: string }[], value: string) => options.find(o => o.value === value)?.label ?? value;

/** List of recurring stocktake plans with the due notice of each plan's next period. */
export function StocktakePlansPage() {
  const [page, setPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  const [applied, setApplied] = useState<Filters>(emptyFilters);
  const [draft, setDraft] = useState<Filters>(emptyFilters);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const debounced = useDebounce(searchText.trim(), 300);
  const search = searchText.trim() ? debounced : '';
  const canCreate = useHasPermission('stocktake:create');
  const byMonth = !!applied.month;
  const q = useStocktakePlanListQuery({ page: byMonth ? 1 : page, ...(byMonth && { limit: MONTH_FETCH_LIMIT }), ...(search && { q: search }), ...(applied.warehouseId && { warehouseId: applied.warehouseId }), ...(applied.status && { status: applied.status }), ...(applied.dueState && { dueState: applied.dueState }) });
  const warehouses = q.data?.lookups.warehouses ?? [];
  const warehouseName = (id: string) => { const w = warehouses.find(row => row.id === id); return w ? `${w.code}, ${w.name}` : id; };
  const warehouseOptions = warehouses.map(w => ({ value: w.id, label: `${w.code}, ${w.name}` }));
  const monthItems = byMonth ? (q.data?.items ?? []).filter(plan => periodMonthKey(plan.header.nextDueAt) === applied.month) : undefined;
  const total = monthItems ? monthItems.length : q.data?.total ?? 0;
  // A refetch can shrink the filtered set below the current page; clamp so the table never shows an empty page.
  const currentPage = monthItems ? Math.min(page, Math.max(1, Math.ceil(total / PAGE_SIZE))) : page;
  const rows = monthItems ? monthItems.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE) : q.data?.items ?? [];
  const monthTruncated = byMonth && (q.data?.total ?? 0) > MONTH_FETCH_LIMIT;
  const filtered = !!search || Object.values(applied).some(Boolean);

  const apply = (next: Filters) => { setApplied(next); setPage(1); setDrawerOpen(false); };
  const tags = [
    applied.warehouseId && { key: 'warehouseId', label: `Kho: ${warehouseName(applied.warehouseId)}` },
    applied.status && { key: 'status', label: `Trạng thái: ${optionLabel(statusOptions, applied.status)}` },
    applied.dueState && { key: 'dueState', label: `Hạn: ${optionLabel(dueStateOptions, applied.dueState)}` },
    applied.month && { key: 'month', label: `Kỳ: Tháng ${applied.month.slice(5)}/${applied.month.slice(0, 4)}` },
  ].filter((tag): tag is { key: keyof Filters; label: string } => !!tag);

  const columns: ColumnsType<StocktakePlan> = [
    { title: 'Mã kế hoạch', dataIndex: 'documentNo', render: (value: string, plan) => <Link to={`/stocktake-plans/${plan.id}`}>{value}</Link> },
    { title: 'Tiêu đề', render: (_, plan) => plan.header.title },
    { title: 'Kho', render: (_, plan) => warehouseName(plan.header.warehouseId) },
    { title: 'Tần suất', render: (_, plan) => frequencyText[plan.header.frequency] },
    { title: 'Kỳ tiếp theo', render: (_, plan) => <span className="flex flex-wrap items-center gap-2">
      {plan.header.nextDueAt ? <>{stocktakeTime(plan.header.nextDueAt)}, {periodLabel(plan.header.nextDueAt)}</> : '—'}<DueTag plan={plan}/>
    </span> },
    { title: 'Trạng thái', render: (_, plan) => <Tag color={planStatusColor[plan.workflowStatus]}>{planStatusText[plan.workflowStatus] ?? plan.workflowStatus}</Tag> },
    { title: 'Phiếu đã tạo', align: 'right', render: (_, plan) => <span className="tabular-nums">{plan.header.generatedCount} phiếu</span> },
  ];

  return <main className={pageClass}>
    <section className="space-y-2">
      <Breadcrumb items={[{ title: <Link to="/stocktakes">Kiểm kê</Link> }, { title: 'Kế hoạch kiểm kê' }]}/>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Kế hoạch kiểm kê</h1>
        <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
          <div className="w-full sm:w-80">
            <SearchFilterInput width="100%" className="max-w-full" value={searchText} placeholder="Tìm theo mã hoặc tiêu đề kế hoạch" hasActiveFilter={tags.length > 0}
              onChange={v => { setSearchText(v); setPage(1); }} onOpenFilter={() => { setDraft(applied); setDrawerOpen(true); }}/>
          </div>
          <Button variant="outline" onClick={() => q.refetch()}>Tải lại</Button>
          {/* <Button variant="outline" to="/stocktakes">Phiếu kiểm kho</Button> */}
          {canCreate && <Button to="/stocktake-plans/create">Lập kế hoạch kiểm kê</Button>}
        </div>
      </div>
      {tags.length > 0 && <div className="flex flex-wrap items-center justify-end gap-2">
        {tags.map(tag => <Tag key={tag.key} closable closeIcon={<CloseOutlined aria-label={`Bỏ bộ lọc ${tag.label}`}/>} onClose={e => { e.preventDefault(); apply({ ...applied, [tag.key]: '' }); }}>{tag.label}</Tag>)}
        <Button variant="ghost" size="sm" onClick={() => { apply(emptyFilters); setSearchText(''); }}>Xóa bộ lọc</Button>
      </div>}
    </section>
    {monthTruncated && <Alert type="warning" showIcon message={`Bộ lọc tháng chỉ áp dụng cho ${MONTH_FETCH_LIMIT} kế hoạch đầu tiên trong ${q.data?.total} kế hoạch khớp. Hãy thu hẹp bằng kho, trạng thái hoặc từ khóa.`}/>}
    {q.error
      ? <Alert type="error" showIcon message={errorText(q.error)} action={<Button onClick={() => q.refetch()}>Thử lại</Button>}/>
      : <Table<StocktakePlan> rowKey="id" loading={q.isLoading || q.isFetching} columns={columns} dataSource={rows}
        locale={{ emptyText: filtered
          ? <Empty description="Không có kế hoạch nào khớp tìm kiếm và bộ lọc."><Button variant="link" onClick={() => { apply(emptyFilters); setSearchText(''); }}>Xóa bộ lọc</Button></Empty>
          : <Empty description="Chưa có kế hoạch kiểm kê nào"/> }}
        pagination={{ current: currentPage, pageSize: PAGE_SIZE, total, onChange: setPage, showSizeChanger: false, showTotal: total => `Tổng cộng ${total} kế hoạch` }}/>}
    <AdvancedSearchDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} onApply={() => apply(draft)} onReset={() => setDraft(emptyFilters)} title="Tìm kiếm nâng cao kế hoạch kiểm kê" width={420}>
      <Form layout="vertical" className="flex flex-col gap-4">
        <Form.Item label="Kho" className="mb-0!">
          <Select<string> aria-label="Kho" allowClear showSearch optionFilterProp="label" placeholder="Tất cả kho được phép" value={draft.warehouseId || undefined} options={warehouseOptions}
            onChange={v => setDraft({ ...draft, warehouseId: v ?? '' })}/>
        </Form.Item>
        <Form.Item label="Trạng thái" className="mb-0!">
          <Select<string> aria-label="Trạng thái" allowClear placeholder="Tất cả trạng thái" value={draft.status || undefined} options={statusOptions} onChange={v => setDraft({ ...draft, status: v ?? '' })}/>
        </Form.Item>
        <Form.Item label="Kỳ kiểm kê (tháng/năm)" className="mb-0!">
          <Input type="month" aria-label="Kỳ kiểm kê" value={draft.month} onChange={event => setDraft({ ...draft, month: event.target.value })}/>
        </Form.Item>
        <Form.Item label="Hạn kiểm kê" className="mb-0!">
          <Select<string> aria-label="Hạn kiểm kê" allowClear placeholder="Tất cả" value={draft.dueState || undefined} options={dueStateOptions} onChange={v => setDraft({ ...draft, dueState: v ?? '' })}/>
        </Form.Item>
      </Form>
    </AdvancedSearchDrawer>
  </main>;
}
