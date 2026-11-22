import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CloseOutlined } from '@ant-design/icons';
import { ExcelExportButton } from '@shared/components/ExcelExportButton';
import { Alert, Button, SearchFilterInput, Tag } from '@shared/ui';
import { useDebounce } from '@shared/hooks/useDebounce';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { errorText } from '@features/sales-execution';
import { useStocktakeListQuery, useStocktakeLookupsQuery } from '../api';
import { useStocktakeLabels } from '../labels';
import { LiveStocktakeFilterDrawer } from './components/LiveStocktakeFilterDrawer';
import { LiveStocktakeTable, buildListColumns } from './components/LiveStocktakeTable';
import { buildListParams, cutoffRangeError, emptyFilters, filterTags, hasFilters, removeFilter, type FilterTagKey, type StocktakeListFilters } from './liveFilters';

const pageClass = 'operations-page w-full min-w-0 space-y-6 p-6';
const pageStyle = { maxWidth: 'none' } as const;

export function LiveStocktakesPage() {
  const [page, setPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  // Deep links (for example the pending-reconciliation notice) may open the list with a status already applied.
  const [params] = useSearchParams();
  const initial = useMemo<StocktakeListFilters>(() => ({ ...emptyFilters, status: params.get('status') ?? '' }), [params]);
  const [applied, setApplied] = useState<StocktakeListFilters>(initial);
  const [draft, setDraft] = useState<StocktakeListFilters>(initial);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [rejected, setRejected] = useState('');
  const debounced = useDebounce(searchText.trim(), 300);
  const search = searchText.trim() ? debounced : '';

  const q = useStocktakeListQuery(buildListParams(page, search, applied));
  const canCreate = useHasPermission('stocktake:create');
  const canLookup = useHasPermission('inventory:read');
  const lookups = useStocktakeLookupsQuery(undefined, { skip: !canLookup });
  const labels = useStocktakeLabels();
  const columns = useMemo(() => buildListColumns(labels.warehouse), [labels]);
  const tags = filterTags(applied, labels);
  const filtered = !!search || hasFilters(applied);

  const apply = (next: StocktakeListFilters) => { setApplied(next); setPage(1); setRejected(''); };
  // A rejected draft stays editable instead of being replaced by the applied filters.
  const openDrawer = () => { if (!rejected) setDraft(applied); setDrawerOpen(true); };
  const submitDraft = () => {
    const error = cutoffRangeError(draft);
    if (error) setRejected(error); else apply(draft);
  };
  const clearAll = () => { apply(emptyFilters); setSearchText(''); };

  return <main className={pageClass} style={pageStyle}>
    <section className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Phiếu kiểm kho</h1>
        <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
          <div className="w-full sm:w-80">
            <SearchFilterInput width="100%" className="max-w-full" value={searchText} placeholder="Tìm theo mã phiếu kiểm kho" hasActiveFilter={hasFilters(applied)}
              onChange={v => { setSearchText(v); setPage(1); }} onOpenFilter={openDrawer}/>
          </div>
          <Button onClick={() => q.refetch()}>Tải lại</Button>
          <ExcelExportButton url="/stocktakes" title="Phieu kiem kho" params={buildListParams(1, search, applied)} disabled={q.isFetching || !!q.error} />
          <Button variant="outline" className="w-full md:w-auto" to="/stocktake-plans">Kế hoạch kiểm kê</Button>
          {canCreate && <Button className="w-full md:w-auto" to="/stocktakes/create">Tạo phiếu kiểm kho</Button>}
        </div>
      </div>
      {tags.length > 0 && <div className="flex flex-wrap items-center justify-end gap-2">
        {tags.map(t => <Tag key={t.key} closable closeIcon={<CloseOutlined aria-label={`Bỏ bộ lọc ${t.label}`}/>} onClose={e => { e.preventDefault(); apply(removeFilter(applied, t.key as FilterTagKey)); }}>{t.label}</Tag>)}
        <Button variant="ghost" size="sm" onClick={clearAll}>Xóa bộ lọc</Button>
      </div>}
    </section>
    {rejected && <Alert type="warning" showIcon message={`${rejected} Bộ lọc chưa được áp dụng; giá trị đã nhập được giữ lại.`}
      action={<Button size="sm" onClick={openDrawer}>Sửa bộ lọc</Button>}/>}
    {q.error
      ? <Alert type="error" showIcon message={errorText(q.error)} action={<Button onClick={() => q.refetch()}>Thử lại</Button>}/>
      : <LiveStocktakeTable columns={columns} items={q.data?.items ?? []} loading={q.isLoading || q.isFetching} filtered={filtered}
          page={page} total={q.data?.total ?? 0} onPage={setPage} onClear={clearAll}/>}
    <LiveStocktakeFilterDrawer open={drawerOpen} draft={draft} warehouses={lookups.data?.warehouses ?? []} locations={lookups.data?.locations ?? []}
      onChange={setDraft} onApply={submitDraft} onReset={() => { setDraft(emptyFilters); setRejected(''); }} onClose={() => setDrawerOpen(false)}/>
  </main>;
}
