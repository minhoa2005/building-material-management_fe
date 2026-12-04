import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { NotificationBell } from '@features/notifications/NotificationBell';

vi.mock('@shared/hooks', () => ({ useHasPermission: () => true }));

const renderBell = () => render(<Provider store={store}><MemoryRouter><NotificationBell /></MemoryRouter></Provider>);

it('shows unread notifications and refreshes the badge after marking one read', async () => {
  store.dispatch(baseApi.util.resetApiState());
  let readAt: string | null = null;
  server.use(
    http.get('*/notifications/unread-count', () => HttpResponse.json({ data: { count: readAt ? 0 : 1 } })),
    http.get('*/notifications', () => HttpResponse.json({ data: { total: 2, page: 1, limit: 20, items: [{ id: 'sale', title: 'Đã tạo đơn bán cũ', message: 'SO-1', href: '/sales-orders/SO-1', occurredAt: '2026-11-20T08:00:00Z', readAt: null }, {
      id: 'one', title: 'Hàng đã xuất kho', message: 'PX-1', href: '/goods-issues/PXK-K1-261125-000001',
      occurredAt: '2026-11-20T08:00:00Z', readAt,
    }] } })),
    http.post('*/notifications/one/read', () => {
      readAt = '2026-11-20T08:01:00Z';
      return HttpResponse.json({ data: { id: 'one' } });
    }),
  );
  renderBell();
  fireEvent.click(await screen.findByRole('button', { name: 'Thông báo, 1 chưa đọc' }));
  expect(await screen.findByRole('link', { name: /^Hàng đã xuất kho/ })).toHaveAttribute('href', '/goods-issues/PXK-K1-261125-000001');
  expect(screen.getByText('PX-1')).toBeInTheDocument();
  expect(screen.queryByText('Đã tạo đơn bán cũ')).not.toBeInTheDocument();
  expect(readAt).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Đánh dấu đã đọc' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Thông báo, 0 chưa đọc' })).toBeInTheDocument());
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Đánh dấu đã đọc' })).not.toBeInTheDocument());
});

it('loads 20 at a time on scroll, filters unread and marks everything read from the menu', async () => {
  store.dispatch(baseApi.util.resetApiState());
  let count = 21;
  const requests: URLSearchParams[] = [];
  const markAll = vi.fn(() => {
    count = 0;
    return HttpResponse.json({ data: { markedCount: 21 } });
  });
  server.use(
    http.get('*/notifications/unread-count', () => HttpResponse.json({ data: { count } })),
    http.get('*/notifications', ({ request }) => {
      const params = new URL(request.url).searchParams;
      requests.push(params);
      const page = Number(params.get('page'));
      const size = page === 1 ? 20 : 1;
      const items = count ? Array.from({ length: size }, (_, i) => ({
        id: page + '-' + i, title: 'Thông báo ' + page + '-' + i, message: 'Hàng đã xuất kho',
        href: '/goods-issues/PXK-K1-261125-000001', occurredAt: '2026-11-20T08:00:00Z', readAt: null,
      })) : [];
      return HttpResponse.json({ data: { total: count, page, limit: 20, items } });
    }),
    http.post('*/notifications/read-all', markAll),
  );
  renderBell();
  fireEvent.click(await screen.findByRole('button', { name: 'Thông báo, 21 chưa đọc' }));
  fireEvent.click(screen.getByRole('button', { name: /Chưa đọc/ }));
  await screen.findByRole('link', { name: /^Thông báo 1-19/ });
  expect(requests.at(-1)?.get('limit')).toBe('20');
  expect(requests.at(-1)?.get('unread')).toBe('true');
  expect(screen.queryByRole('link', { name: /^Thông báo 2-0/ })).not.toBeInTheDocument();

  fireEvent.scroll(screen.getByRole('list').parentElement!);
  await screen.findByRole('link', { name: /^Thông báo 2-0/ });
  expect(screen.getAllByRole('link')).toHaveLength(21);

  fireEvent.click(screen.getByRole('button', { name: 'Tùy chọn thông báo' }));
  fireEvent.click(await screen.findByText('Đánh dấu tất cả đã đọc'));
  await screen.findByRole('button', { name: 'Thông báo, 0 chưa đọc' });
  expect(await screen.findByText('Bạn đã đọc hết thông báo.')).toBeInTheDocument();
  expect(markAll).toHaveBeenCalledTimes(1);
});
