import { Link } from 'react-router-dom';
import { useAccessibleHref } from '@app/useAccessibleHref';
import { useHasPermission } from '@shared/hooks';
import { Alert, Button, EmptyState, Loader, PageContainer, PageHeader, SectionCard } from '@shared/ui';
import { useWarehouseOverviewQuery, useWarehouseWorkQueueQuery } from './api';
import { errorText } from './common';

export function NativeWarehouseOverview() {
  const canReadQueue = useHasPermission('stock_transfer:receive');
  const accessibleHref = useAccessibleHref();
  const stats = useWarehouseOverviewQuery(undefined, { refetchOnMountOrArgChange: true });
  const queue = useWarehouseWorkQueueQuery(undefined, { skip: !canReadQueue, refetchOnMountOrArgChange: true });
  const work = (queue.currentData?.items ?? []).flatMap(item => {
    const path = item.key === 'putaway-open' ? '/putaways?status=OPEN'
      : item.key === 'putaway-partial' ? '/putaways?status=PARTIAL' : item.href;
    const href = accessibleHref(path);
    return href ? [{ ...item, href, filtered: path !== item.href }] : [];
  });

  const scope = [
    { label: 'Kho được giao', value: stats.data?.warehouseCount, href: '/warehouses' },
    { label: 'Vị trí lưu trữ', value: stats.data?.storageLocationCount, href: '/warehouses' },
    { label: 'Vị trí có hàng', value: stats.data?.occupiedLocationCount, href: '/warehouses' },
    { label: 'Sản phẩm', value: stats.data?.productCount, href: '/products' },
    { label: 'Số dư có hàng', value: stats.data?.balanceCount, href: '/inventory' },
  ];
  return <PageContainer>
    <PageHeader title="Tổng quan kho" />
    {canReadQueue && <SectionCard title="Việc cần làm" extra={
      <Button variant="outline" loading={queue.isFetching} onClick={() => void queue.refetch()}>Làm mới công việc</Button>
    }>
      {queue.isError && <Alert type="error" title={errorText(queue.error)} />}
      {queue.isLoading ? <Loader text="Đang tải công việc…" /> : work.length > 0
        ? <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {work.map(item => <li key={item.key} className="space-y-2 rounded-md border border-border-divider bg-bg-card p-4">
            <div className="flex justify-between gap-2"><strong>{item.label}</strong><span className="tabular-nums">{item.count}</span></div>
            <p className="text-sm text-text-secondary">{item.hint}</p>
            <Link to={item.href} className="text-text-brand">{item.filtered ? 'Xem công việc' : 'Xem tất cả'}</Link>
          </li>)}
        </ul>
        : !queue.isError && <EmptyState description="Không có công việc trong phạm vi được phép." />}
    </SectionCard>}
    <SectionCard title="Số liệu kho" extra={
      <Button variant="outline" loading={stats.isFetching} onClick={() => void stats.refetch()}>Làm mới số liệu</Button>
    }>
      {stats.isError && <Alert type="error" title={errorText(stats.error)} />}
      {stats.isLoading ? <Loader text="Đang tải số liệu kho…" /> : stats.data && <dl className="grid gap-4 sm:grid-cols-3">
        {scope.map(item => {
          const href = accessibleHref(item.href);
          return <div key={item.label} className="rounded-md border border-border-divider bg-bg-card p-4">
            <dt>{href ? <Link to={href} className="text-text-brand">{item.label}</Link> : item.label}</dt>
            <dd className="text-xl font-semibold tabular-nums">{item.value ?? '—'}</dd>
          </div>;
        })}
      </dl>}
    </SectionCard>
  </PageContainer>;
}
