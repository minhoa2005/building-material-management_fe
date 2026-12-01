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

it('shows unread notifications and refreshes the badge after marking one read', async () => {
  let readAt: string | null = null;
  server.use(
    http.get('*/notifications/unread-count', () => HttpResponse.json({ data: { count: readAt ? 0 : 1 } })),
    http.get('*/notifications', () => HttpResponse.json({ data: { total: 2, limit: 15, items: [{ id: 'sale', title: 'Đã tạo đơn bán cũ', message: 'SO-1', href: '/sales-orders/SO-1', occurredAt: '2026-11-20T08:00:00Z', readAt: null }, {
      id: 'one', title: 'Hàng đã xuất kho', message: 'PX-1', href: '/goods-issues/PXK-K1-261125-000001',
      occurredAt: '2026-11-20T08:00:00Z', readAt,
    }] } })),
    http.post('*/notifications/one/read', () => {
      readAt = '2026-11-20T08:01:00Z';
      return HttpResponse.json({ data: { id: 'one' } });
    }),
  );
  render(<Provider store={store}><MemoryRouter><NotificationBell /></MemoryRouter></Provider>);
  fireEvent.click(await screen.findByRole('button', { name: 'Thông báo, 1 chưa đọc' }));
  expect(await screen.findByRole('link', { name: 'Hàng đã xuất kho' })).toHaveAttribute('href', '/goods-issues/PXK-K1-261125-000001');
  expect(screen.queryByText('Đã tạo đơn bán cũ')).not.toBeInTheDocument();
  expect(readAt).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Đánh dấu đã đọc' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Thông báo, 0 chưa đọc' })).toBeInTheDocument());
});

it('marks the entire inbox read and returns the unread filter to page one', async () => {
  store.dispatch(baseApi.util.resetApiState());
  let count = 16;
  const markAll = vi.fn(() => {
    count = 0;
    return HttpResponse.json({ data: { markedCount: 16 } });
  });
  server.use(
    http.get('*/notifications/unread-count', () => HttpResponse.json({ data: { count } })),
    http.get('*/notifications', ({ request }) => {
      const params = new URL(request.url).searchParams;
      const page = Number(params.get('page'));
      const items = count ? [{
        id: String(page), title: 'Thông báo trang ' + page, message: 'Hàng đã xuất kho',
        href: '/goods-issues/PXK-K1-261125-000001', occurredAt: '2026-11-20T08:00:00Z', readAt: null,
      }] : [];
      return HttpResponse.json({ data: { total: count, limit: 15, items } });
    }),
    http.post('*/notifications/read-all', markAll),
  );
  render(<Provider store={store}><MemoryRouter><NotificationBell /></MemoryRouter></Provider>);
  fireEvent.click(await screen.findByRole('button', { name: 'Thông báo, 16 chưa đọc' }));
  const action = screen.getByRole('button', { name: 'Đánh dấu tất cả đã đọc' });
  fireEvent.click(screen.getByRole('button', { name: 'Chỉ chưa đọc' }));
  await screen.findByRole('link', { name: 'Thông báo trang 1' });
  fireEvent.click(screen.getByTitle('2'));
  await screen.findByRole('link', { name: 'Thông báo trang 2' });
  fireEvent.click(action);
  await screen.findByRole('button', { name: 'Thông báo, 0 chưa đọc' });
  expect(await screen.findByText('Không có thông báo.')).toBeInTheDocument();
  expect(screen.queryByTitle('2')).not.toBeInTheDocument();
  expect(action).toBeDisabled();
  expect(markAll).toHaveBeenCalledTimes(1);
});
