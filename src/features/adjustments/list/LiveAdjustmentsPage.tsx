import { useMemo, useState } from 'react';
import { CloseOutlined } from '@ant-design/icons';
import { ExcelExportButton } from '@shared/components/ExcelExportButton';
import { Alert, Button, Result, SearchFilterInput, Tag } from '@shared/ui';
import { useDebounce } from '@shared/hooks/useDebounce';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { errorText } from '@features/sales-execution';
import { useStocktakeLabels, useStocktakeLookupsQuery } from '@features/stocktakes';
import { useResolutionPlanListQuery } from '../resolutionApi';
import { userName, userNameMap } from '../format';
import { AdjustmentFilterDrawer } from './components/AdjustmentFilterDrawer';
import { AdjustmentRequestsTable, buildRequestColumns } from './components/AdjustmentRequestsTable';
import { buildListParams, emptyFilters, filterTags, hasFilters, removeFilter, type AdjustmentFilters } from './liveFilters';

const pageClass = 'operations-page w-full min-w-0 space-y-6 p-6';
const pageStyle = { maxWidth: 'none' } as const;

export function LiveAdjustmentsPage() {
  const canRead = useHasPermission('stock_adjustment:read');
  const canOpenStocktake = useHasPermission('stocktake:read');
  const canLookup = useHasPermission('inventory:read');
  const canSearchLots = useHasPermission('product_lot:read');
  const [page, setPage] = useState(1);
  const [searchText, setSearchText] = useState('');
  const [applied, setApplied] = useState<AdjustmentFilters>(emptyFilters);
  const [draft, setDraft] = useState<AdjustmentFilters>(emptyFilters);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const debounced = useDebounce(searchText.trim(), 300);
  const search = searchText.trim() ? debounced : '';

  const q = useResolutionPlanListQuery(buildListParams(page, search, applied), { skip: !canRead });
  const lookups = useStocktakeLookupsQuery(undefined, { skip: !canLookup });
  const labels = useStocktakeLabels();
  const users = useMemo(() => userNameMap(q.data?.lookups.users), [q.data]);
  const columns = useMemo(() => buildRequestColumns({
    user: id => userName(users, id),
    canOpenStocktake,
  }), [users, canOpenStocktake]);
  const tags = filterTags(applied, labels);
  const filtered = !!search || hasFilters(applied);

  if (!canRead) return <main className={pageClass} style={pageStyle}><Result status="403" title="Bạn không có quyền xem lịch sử phương án"/></main>;

  const apply = (next: AdjustmentFilters) => { setApplied(next); setPage(1); };
  const openDrawer = () => { setDraft(applied); setDrawerOpen(true); };
  const clearAll = () => { apply(emptyFilters); setSearchText(''); };

  return <main className={pageClass} style={pageStyle}>
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Lịch sử phương án</h1>
        <p className="text-text-secondary">Chỉ xem: các phương án xử lý chênh lệch kiểm kê lập trước ngày 22/11/2026. Từ nay Chủ cửa hàng duyệt chênh lệch ngay trên phiếu kiểm kê.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => q.refetch()}>Tải lại</Button>
        <ExcelExportButton url="/stocktakes/resolution-plans" title="Lịch sử phương án" params={buildListParams(1, search, applied)} disabled={q.isFetching || !!q.error} />
      </div>
    </div>
    <div className="flex flex-col items-end gap-2">
      <SearchFilterInput width={360} className="max-w-full" value={searchText} placeholder="Tìm theo mã phương án hoặc mã phiếu kiểm kê" hasActiveFilter={hasFilters(applied)}
        onChange={v => { setSearchText(v); setPage(1); }} onOpenFilter={openDrawer}/>
      {tags.length > 0 && <div className="flex flex-wrap items-center justify-end gap-2">
        {tags.map(t => <Tag key={t.key} closable closeIcon={<CloseOutlined aria-label={`Bỏ bộ lọc ${t.label}`}/>}
          onClose={e => { e.preventDefault(); apply(removeFilter(applied, t.key)); }}>{t.label}</Tag>)}
        <Button variant="ghost" size="sm" onClick={clearAll}>Xóa bộ lọc</Button>
      </div>}
    </div>
    {q.error
      ? <Alert type="error" showIcon message={errorText(q.error)} action={<Button onClick={() => q.refetch()}>Thử lại</Button>}/>
      : <AdjustmentRequestsTable columns={columns} items={q.data?.items ?? []} loading={q.isLoading || q.isFetching} filtered={filtered}
          page={page} total={q.data?.total ?? 0} onPage={setPage} onClear={clearAll}/>}
    <AdjustmentFilterDrawer open={drawerOpen} draft={draft} warehouses={lookups.data?.warehouses ?? []} locations={lookups.data?.locations ?? []}
      canSearchLots={canSearchLots} onChange={setDraft} onApply={() => apply(draft)} onReset={() => setDraft(emptyFilters)} onClose={() => setDrawerOpen(false)}/>
  </main>;
}
