import { isOperationalShortcutVisible } from '@config/salesVisibility';
import { BellOutlined, EllipsisOutlined } from '@ant-design/icons';
import clsx from 'clsx';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useHasPermission } from '@shared/hooks';
import { baseApi } from '@shared/lib';
import { Badge, Button, Dropdown, Popover } from '@shared/ui';
import type { NotificationListDto, NotificationUnreadCountDto } from './types';
import { formatDateTimeVi } from '@shared/lib/format';

const PAGE_SIZE = 20;

const api = baseApi.enhanceEndpoints({ addTagTypes: ['Notifications'] }).injectEndpoints({
  endpoints: builder => ({
    inbox: builder.infiniteQuery<NotificationListDto, { unread: boolean }, number>({
      infiniteQueryOptions: {
        initialPageParam: 1,
        getNextPageParam: data => data.page * data.limit < data.total ? data.page + 1 : undefined,
      },
      query: ({ queryArg, pageParam }) => ({ url: '/notifications', params: { page: pageParam, limit: PAGE_SIZE, unread: queryArg.unread } }),
      transformResponse: (response: { data: NotificationListDto }) => response.data,
      providesTags: ['Notifications'],
    }),
    inboxCount: builder.query<NotificationUnreadCountDto, void>({
      query: () => '/notifications/unread-count',
      transformResponse: (response: { data: NotificationUnreadCountDto }) => response.data,
      providesTags: ['Notifications'],
    }),
    markNotificationRead: builder.mutation<void, string>({
      query: id => ({ url: '/notifications/' + encodeURIComponent(id) + '/read', method: 'POST' }),
      invalidatesTags: ['Notifications'],
    }),
    markAllNotificationsRead: builder.mutation<{ data: { markedCount: number } }, void>({
      query: () => ({ url: '/notifications/read-all', method: 'POST' }),
      invalidatesTags: (_result, error) => error ? [] : ['Notifications'],
    }),
  }),
});

const pill = (active: boolean) => clsx('h-8! rounded-full! px-4! text-(length:--font-size-md) font-medium',
  active ? 'border-brand! bg-brand! text-text-inverse!' : 'border-border-standard! bg-bg-card! text-text-secondary!');

export function NotificationBell() {
  const allowed = useHasPermission('notification:read');
  const canMark = useHasPermission('notification:mark_read');
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(false);
  const [active, setActive] = useState(() => !document.hidden);
  const scroller = useRef<HTMLDivElement>(null);
  const count = api.useInboxCountQuery(undefined, { skip: !allowed, pollingInterval: active ? 15_000 : 0 });
  const refetchCount = count.refetch;
  const list = api.useInboxInfiniteQuery({ unread }, { skip: !allowed || !open, refetchOnMountOrArgChange: true });
  const [markRead, markState] = api.useMarkNotificationReadMutation();
  const [markAllRead, markAllState] = api.useMarkAllNotificationsReadMutation();
  const { hasNextPage, isFetching, fetchNextPage } = list;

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

  // Items hidden by the shortcut filter can leave the panel without a scrollbar; keep loading until it scrolls.
  useEffect(() => {
    const el = scroller.current;
    if (el && el.clientHeight > 0 && el.scrollHeight <= el.clientHeight && hasNextPage && !isFetching) void fetchNextPage();
  }, [list.data, hasNextPage, isFetching, fetchNextPage]);

  if (!allowed) return null;

  const read = (id: string) => {
    if (!markAllState.isLoading) void markRead(id).unwrap().catch(() => undefined);
  };
  const loadMore = () => {
    const el = scroller.current;
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 120 && hasNextPage && !isFetching) void fetchNextPage();
  };

  // Offset pages can repeat a row when a new notification arrives between page loads.
  const seen = new Set<string>();
  const items = (list.data?.pages ?? []).flatMap(page => page.items)
    .filter(item => !seen.has(item.id) && seen.add(item.id) && isOperationalShortcutVisible(item.href));
  const totalUnread = count.currentData?.count ?? 0;
  const loadingFirst = list.isFetching && !list.data;

  const content = <section aria-label="Danh sách thông báo" className="flex w-[min(24rem,calc(100vw-2rem))] flex-col" onKeyDown={event => {
    if (event.key === 'Escape') {
      setOpen(false);
      document.getElementById('notification-bell')?.focus();
    }
  }}>
    <header className="flex items-center justify-between gap-2 px-1 pb-3">
      <h2 className="m-0 text-(length:--font-size-xl) leading-tight font-bold text-text-main">Thông báo</h2>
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
    <div ref={scroller} onScroll={loadMore} className="-mx-3 max-h-[min(32rem,65vh)] overflow-y-auto border-t border-border-divider">
      {loadingFirst && <p role="status" className="px-4 py-6 text-center text-(length:--font-size-md) text-text-secondary">Đang tải thông báo…</p>}
      {list.isError && !list.data && <p role="alert" className="px-4 py-6 text-center text-(length:--font-size-md) text-text-secondary">
        Không tải được thông báo. <Button size="small" variant="link" onClick={() => void list.refetch()}>Thử lại</Button>
      </p>}
      {list.data && !list.isError && items.length === 0 && !hasNextPage && <div className="flex flex-col items-center gap-2 px-4 py-10 text-text-secondary">
        <BellOutlined className="text-(length:--font-size-2xl)" />
        <p className="m-0 text-(length:--font-size-md)">{unread ? 'Bạn đã đọc hết thông báo.' : 'Không có thông báo.'}</p>
      </div>}
      <ul className="m-0 list-none p-0">
        {items.map(item => <li key={item.id} className={clsx('group relative flex items-start gap-2 border-b border-border-divider last:border-b-0 px-4 py-3 transition-colors hover:bg-dropdown-hover-bg',
          !item.readAt && 'bg-brand-50')}>
          <Link to={item.href} className="min-w-0 flex-1 text-inherit! no-underline!" onClick={() => {
            if (canMark && !item.readAt) read(item.id);
            setOpen(false);
          }}>
            <span className={clsx('block text-(length:--font-size-lg) leading-snug text-text-main', item.readAt ? 'font-semibold' : 'font-bold')}>{item.title}</span>
            {item.message && item.message !== item.title &&
              <span className="mt-1 line-clamp-2 text-(length:--font-size-md) leading-normal text-text-secondary">{item.message}</span>}
            <time dateTime={item.occurredAt} className={clsx('mt-1 block text-(length:--font-size-sm) tabular-nums', item.readAt ? 'text-text-secondary' : 'font-semibold text-text-brand')}>
              {formatDateTimeVi(item.occurredAt)}
            </time>
          </Link>
          {!item.readAt && (canMark
            ? <Button type="text" aria-label="Đánh dấu đã đọc" title="Đánh dấu đã đọc" disabled={markAllState.isLoading}
              onClick={() => read(item.id)} className="h-8! w-8! shrink-0 rounded-full! p-0!"
              icon={<span className="block h-2.5 w-2.5 rounded-full bg-brand" />} />
            : <span role="img" aria-label="Chưa đọc" className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-brand" />)}
        </li>)}
      </ul>
      {list.isFetchingNextPage && <p role="status" className="py-3 text-center text-(length:--font-size-md) text-text-secondary">Đang tải thêm…</p>}
      {list.isError && list.data && <p role="alert" className="py-3 text-center text-(length:--font-size-md) text-text-secondary">
        Không tải thêm được. <Button size="small" variant="link" onClick={() => void fetchNextPage()}>Thử lại</Button>
      </p>}
    </div>
  </section>;

  return <Popover trigger="click" placement="bottomRight" open={open} arrow={false} onOpenChange={next => {
    setOpen(next);
    if (next) void count.refetch();
  }} content={content}>
    <Button id="notification-bell" type="text" aria-label={'Thông báo, ' + totalUnread + ' chưa đọc'}
      aria-expanded={open} icon={<Badge count={totalUnread} size="small"><BellOutlined /></Badge>} />
  </Popover>;
}
