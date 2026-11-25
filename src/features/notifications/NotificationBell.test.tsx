import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { store } from '@app/store';
import { server } from '@test/msw/server';
import { NotificationBell } from './NotificationBell';

vi.mock('@shared/hooks', () => ({ useHasPermission: () => true }));

it('shows unread notifications and refreshes the badge after marking one read', async () => {
  let readAt: string | null = null;
  server.use(
    http.get('*/notifications/unread-count', () => HttpResponse.json({ data: { count: readAt ? 0 : 1 } })),
    http.get('*/notifications', () => HttpResponse.json({ data: { total: 2, limit: 15, items: [{ id: 'sale', title: 'Đã xuất bán', message: 'PXB-1', href: '/goods-issues/PXB-K1-261125-000001', occurredAt: '2026-11-20T08:00:00Z', readAt: null }, {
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
  expect(screen.queryByText('Đã xuất bán')).not.toBeInTheDocument();
  expect(readAt).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Đánh dấu đã đọc' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Thông báo, 0 chưa đọc' })).toBeInTheDocument());
});
