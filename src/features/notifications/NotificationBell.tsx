import { useAccessibleHref } from '@app/useAccessibleHref';
import { warehouseTransfersVisible } from '@config/salesVisibility';
import { BellOutlined, EllipsisOutlined } from '@ant-design/icons';
import clsx from 'clsx';
import { useEffect, useState } from 'react';
import { PageContainer } from '@shared/components/PageContainer';
import { Link } from 'react-router-dom';
import { useHasPermission } from '@shared/hooks';
import { baseApi } from '@shared/lib';
import { Badge, Button, Dropdown, Popover } from '@shared/ui';
import type { NotificationListDto, NotificationUnreadCountDto } from './types';
import { formatDateTimeVi } from '@shared/lib/format';

const PAGE_SIZE = 6;
const view = warehouseTransfersVisible ? 'operational-with-transfers' : 'operational';

const api = baseApi.enhanceEndpoints({ addTagTypes: ['Notifications'] }).injectEndpoints({
  endpoints: builder => ({
    inbox: builder.infiniteQuery<NotificationListDto, { unread: boolean; page: boolean }, string>({
      keepUnusedDataFor: 0,
      infiniteQueryOptions: {
        initialPageParam: 'start',
        getNextPageParam: data => data.nextCursor ?? undefined,
      },
      query: ({ queryArg, pageParam }) => ({ url: '/notifications', params: { after: pageParam, limit: PAGE_SIZE, unread: queryArg.unread, view } }),
      transformResponse: (response: { data: NotificationListDto }) => response.data,
      providesTags: ['Notifications'],
    }),
    inboxCount: builder.query<NotificationUnreadCountDto, void>({
      query: () => '/notifications/unread-count?cap=100&view=' + view,
      transformResponse: (response: { data: NotificationUnreadCountDto }) => response.data,
      providesTags: ['Notifications'],
    }),
    markNotificationRead: builder.mutation<void, string>({
      query: id => ({ url: '/notifications/' + encodeURIComponent(id) + '/read', method: 'POST' }),
      invalidatesTags: ['Notifications'],
    }),
    markAllNotificationsRead: builder.mutation<{ data: { markedCount: number } }, void>({
      query: () => ({ url: '/notifications/read-all?view=' + view, method: 'POST' }),
      invalidatesTags: (_result, error) => error ? [] : ['Notifications'],
    }),
  }),
});

const pill = (active: boolean) => clsx('h-8! rounded-full! px-4! text-(length:--font-size-md) font-medium',
  active ? 'border-brand! bg-brand! text-text-inverse!' : 'border-border-standard! bg-bg-card! text-text-secondary!');

export function NotificationBell() {
  const allowed = useHasPermission('notification:read');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(() => !document.hidden);
  const count = api.useInboxCountQuery(undefined, { skip: !allowed, pollingInterval: active ? 15_000 : 0 });
  const refetchCount = count.refetch;

  useEffect(() => {
    const update = () => {
      const visible = !document.hidden;
      setActive(visible);
      if (visible && allowed) void refetchCount();
    };
    document.addEventListener('visibilitychange', update);
    window.addEventListener('focus', update);
    return () => {
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('focus', update);
    };
  }, [allowed, refetchCount]);

  if (!allowed) return null;
  const totalUnread = count.currentData?.count ?? 0;
  return <Popover trigger="click" placement="bottomRight" open={open} arrow={false} onOpenChange={setOpen}
    destroyOnHidden content={<NotificationList onClose={() => setOpen(false)} />}>
    <Button id="notification-bell" type="text" aria-label={'Thông báo, ' + (totalUnread >= 100 ? '99+' : totalUnread) + ' chưa đọc'}
      aria-expanded={open} icon={<Badge count={totalUnread} size="small"><BellOutlined /></Badge>} />
  </Popover>;
}

export function NotificationsPage() {
  return <PageContainer><div className="mx-auto max-w-3xl rounded-xl border border-border-divider bg-bg-card p-4 md:p-6">
    <NotificationList page />
  </div></PageContainer>;
}

function NotificationList({ page = false, onClose }: { page?: boolean; onClose?: () => void }) {
  const canMark = useHasPermission('notification:mark_read');
  const accessibleHref = useAccessibleHref();
  const [unread, setUnread] = useState(false);
  const count = api.useInboxCountQuery();
  const list = api.useInboxInfiniteQuery({ unread, page });
  const [markRead, markState] = api.useMarkNotificationReadMutation();
  const [markAllRead, markAllState] = api.useMarkAllNotificationsReadMutation();
  const { hasNextPage, isFetching, fetchNextPage, currentData } = list;

  const read = (id: string) => {
    if (!markAllState.isLoading) void markRead(id).unwrap().catch(() => undefined);
  };
  const items = (currentData?.pages ?? []).flatMap(batch => batch.items);
  const totalUnread = count.currentData?.count ?? 0;
  const loadingFirst = isFetching && !currentData;
  const Heading = page ? 'h1' : 'h2';

  return <section aria-label="Danh sách thông báo" className={clsx('flex flex-col', !page && 'w-[min(24rem,calc(100vw-2rem))]')} onKeyDown={event => {
    if (onClose && event.key === 'Escape') {
      onClose();
      document.getElementById('notification-bell')?.focus();
    }
  }}>
    <header className="flex items-center justify-between gap-2 px-1 pb-3">
      <Heading className="m-0 text-(length:--font-size-xl) leading-tight font-bold text-text-main">Thông báo</Heading>
      {canMark && <Dropdown trigger={['click']} placement="bottomRight" menu={{
        items: [{ key: 'read-all', label: 'Đánh dấu tất cả đã đọc', disabled: !totalUnread || count.isFetching || markState.isLoading || markAllState.isLoading }],
        onClick: () => void markAllRead().unwrap().catch(() => undefined),
      }}>
        <Button type="text" aria-label="Tùy chọn thông báo" loading={markAllState.isLoading}
          icon={<EllipsisOutlined className="text-(length:--font-size-lg)" />} className="h-8! w-8! rounded-full! p-0!" />
      </Dropdown>}
    </header>
    <div role="group" aria-label="Lọc thông báo" className="flex gap-2 px-1 pb-3">
      <Button aria-pressed={!unread} className={pill(!unread)} onClick={() => setUnread(false)}>Tất cả</Button>
      <Button aria-pressed={unread} className={pill(unread)} onClick={() => setUnread(true)}>
        Chưa đọc{totalUnread > 0 && <span className="ml-1 tabular-nums">({totalUnread > 99 ? '99+' : totalUnread})</span>}
      </Button>
    </div>
    {(markState.isError || markAllState.isError) && <p role="alert" className="mx-1 mb-2 text-(length:--font-size-sm) text-text-danger">Không cập nhật được trạng thái đã đọc.</p>}
    <div className={clsx('border-t border-border-divider', !page && '-mx-3 max-h-[min(32rem,65vh)] overflow-y-auto')}>
      {loadingFirst && <p role="status" className="px-4 py-6 text-center text-(length:--font-size-md) text-text-secondary">Đang tải thông báo…</p>}
      {list.isError && !currentData && <p role="alert" className="px-4 py-6 text-center text-(length:--font-size-md) text-text-secondary">
        Không tải được thông báo. <Button size="small" variant="link" onClick={() => void list.refetch()}>Thử lại</Button>
      </p>}
      {currentData && !list.isError && items.length === 0 && !hasNextPage && <div className="flex flex-col items-center gap-2 px-4 py-10 text-text-secondary">
        <BellOutlined className="text-(length:--font-size-2xl)" />
        <p className="m-0 text-(length:--font-size-md)">{unread ? 'Bạn đã đọc hết thông báo.' : 'Không có thông báo.'}</p>
      </div>}
      <ul className="m-0 list-none p-0">
        {items.map(item => {
          const href = accessibleHref(item.href);
          const content = <>
            <span className={clsx('block text-(length:--font-size-lg) leading-snug text-text-main', item.readAt ? 'font-semibold' : 'font-bold')}>{item.title}</span>
            {item.message && item.message !== item.title &&
              <span className="mt-1 line-clamp-2 text-(length:--font-size-md) leading-normal text-text-secondary">{item.message}</span>}
            <time dateTime={item.occurredAt} className={clsx('mt-1 block text-(length:--font-size-sm) tabular-nums', item.readAt ? 'text-text-secondary' : 'font-semibold text-text-brand')}>
              {formatDateTimeVi(item.occurredAt)}
            </time>
          </>;
          return <li key={item.id} className={clsx('group relative flex items-start gap-2 border-b border-border-divider last:border-b-0 px-4 py-3 transition-colors hover:bg-dropdown-hover-bg',
            !item.readAt && 'bg-brand-50')}>
            {href ? <Link to={href} className="min-w-0 flex-1 text-inherit! no-underline!" onClick={() => {
              if (canMark && !item.readAt) read(item.id);
              onClose?.();
            }}>{content}</Link> : <div className="min-w-0 flex-1">{content}</div>}
            {!item.readAt && (canMark
              ? <Button type="text" aria-label="Đánh dấu đã đọc" title="Đánh dấu đã đọc" disabled={markAllState.isLoading}
                onClick={() => read(item.id)} className="h-8! w-8! shrink-0 rounded-full! p-0!"
                icon={<span className="block h-2.5 w-2.5 rounded-full bg-brand" />} />
              : <span role="img" aria-label="Chưa đọc" className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-brand" />)}
          </li>;
        })}
      </ul>
      {list.isError && currentData && <p role="alert" className="text-center text-text-secondary">Không tải được thông báo trước đó.</p>}
      {hasNextPage && <div className="p-2">
        <Button block disabled={isFetching} loading={list.isFetchingNextPage} onClick={() => void fetchNextPage()}>Xem trước đó</Button>
      </div>}
    </div>
    {!page && <Link to="/notifications" onClick={onClose} className="border-t border-border-divider pt-3 text-center font-semibold text-text-brand">
      Xem tất cả thông báo
    </Link>}
  </section>;
}
