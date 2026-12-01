import { isOperationalShortcutVisible } from '@config/salesVisibility';
import { BellOutlined } from '@ant-design/icons';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useHasPermission } from '@shared/hooks';
import { baseApi } from '@shared/lib';
import { Badge, Button, Pagination, Popover } from '@shared/ui';
import type { NotificationListDto, NotificationListParams, NotificationUnreadCountDto } from './types';
import { formatDateTimeVi } from '@shared/lib/format';

const api = baseApi.enhanceEndpoints({ addTagTypes: ['Notifications'] }).injectEndpoints({
  endpoints: builder => ({
    inbox: builder.query<NotificationListDto, NotificationListParams>({
      query: params => ({ url: '/notifications', params }),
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

export function NotificationBell() {
  const allowed = useHasPermission('notification:read');
  const canMark = useHasPermission('notification:mark_read');
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(false);
  const [page, setPage] = useState(1);
  const [active, setActive] = useState(() => !document.hidden);
  const count = api.useInboxCountQuery(undefined, { skip: !allowed, pollingInterval: active ? 15_000 : 0 });
  const refetchCount = count.refetch;
  const list = api.useInboxQuery({ page, unread }, { skip: !allowed || !open, refetchOnMountOrArgChange: true });
  const [markRead, markState] = api.useMarkNotificationReadMutation();
  const [markAllRead, markAllState] = api.useMarkAllNotificationsReadMutation();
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

  function read(id: string) {
    if (markAllState.isLoading) return;
    void markRead(id).unwrap().then(() => {
      if (unread && page > 1 && list.currentData?.items.length === 1) setPage(page - 1);
    }, () => undefined);
  }

  const visibleItems = (list.currentData?.items ?? []).filter(item => isOperationalShortcutVisible(item.href));
  const totalUnread = count.currentData?.count ?? 0;
  return <Popover trigger="click" placement="bottomRight" open={open} onOpenChange={next => {
    setOpen(next);
    if (next) void count.refetch();
  }} title="Thông báo" content={
    <section aria-label="Danh sách thông báo" onKeyDown={event => {
      if (event.key === 'Escape') {
        setOpen(false);
        document.getElementById('notification-bell')?.focus();
      }
    }} className="max-h-[65vh] w-[min(22rem,calc(100vw-3rem))] overflow-y-auto">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="small" aria-pressed={unread} onClick={() => { setUnread(!unread); setPage(1); }}>
          Chỉ chưa đọc
        </Button>
        {canMark && <Button variant="ghost" size="small" loading={markAllState.isLoading}
          disabled={!totalUnread || count.isFetching || markState.isLoading} onClick={() => {
            void markAllRead().unwrap().then(() => {
              if (unread) setPage(1);
            }, () => undefined);
          }}>Đánh dấu tất cả đã đọc</Button>}
      </div>
      {list.isFetching && <p role="status">Đang tải thông báo…</p>}
      {list.isError && <p role="alert">Không tải được thông báo. <Button size="small" onClick={() => void list.refetch()}>Thử lại</Button></p>}
      {(markState.isError || markAllState.isError) && <p role="alert">Không cập nhật được trạng thái đã đọc.</p>}
      {!list.isFetching && list.currentData && visibleItems.length === 0 && <p>Không có thông báo.</p>}
      <ul className="divide-y divide-border-divider">
        {visibleItems.map(item => <li key={item.id} className="py-2">
          <Link to={item.href} className={item.readAt ? '' : 'font-semibold'} onClick={() => {
            if (canMark && !item.readAt) read(item.id);
            setOpen(false);
          }}>{item.title}</Link>
          <p>{item.message}</p>
          <time dateTime={item.occurredAt}>{formatDateTimeVi(item.occurredAt)}</time>
          {canMark && !item.readAt && <Button type="link" size="small" disabled={markAllState.isLoading}
            onClick={() => read(item.id)}>Đánh dấu đã đọc</Button>}
        </li>)}
      </ul>
      {list.currentData && (page > 1 || list.currentData.total > list.currentData.limit) &&
        <Pagination size="small" current={page} pageSize={list.currentData.limit} total={list.currentData.total}
          showSizeChanger={false} showTotal={false} onChange={setPage} />}
    </section>
  }>
    <Button id="notification-bell" type="text" aria-label={'Thông báo, ' + totalUnread + ' chưa đọc'}
      aria-expanded={open} icon={<Badge count={totalUnread} size="small"><BellOutlined /></Badge>} />
  </Popover>;
}
