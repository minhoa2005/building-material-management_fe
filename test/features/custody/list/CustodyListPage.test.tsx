import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, expect, it } from 'vitest';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { CustodyListPage } from '@features/custody/list/CustodyListPage';

afterEach(() => { cleanup(); localStorage.clear(); });

it('lists custody receipts from the custody endpoint with source references', async () => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', permissions: ['goods_receipt_inspection:read'] }));
  const requests: URL[] = [];
  server.use(http.get('*/custody-receipts', ({ request }) => {
    requests.push(new URL(request.url));
    return HttpResponse.json({ success: true, data: { items: [{
      _id: 'hold', documentNo: 'CRCV-1', workflowStatus: 'DRAFT', version: 1,
      header: { warehouseId: 'wh', purchaseOrderNo: 'PO-1', warehouseName: 'Kho A' }, sourceInspection: { id: 'ins', documentNo: 'GIN-1' },
      items: [{ _id: 'a', details: {} }],
    }], total: 1, page: 1, limit: 10 } });
  }));
  render(<Provider store={configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) })}>
    <MemoryRouter><CustodyListPage /></MemoryRouter></Provider>);
  expect(await screen.findByRole('link', { name: 'CRCV-1' })).toHaveAttribute('href', '/custody-receipts/hold');
  expect(screen.getByText('PO-1')).toBeInTheDocument();
  expect(screen.getByText('GIN-1')).toBeInTheDocument();
  expect(screen.getAllByText('Chờ cất giữ').length).toBeGreaterThan(0);
  await waitFor(() => expect(requests.some(url => url.searchParams.get('limit') === '10' && !url.searchParams.has('status'))).toBe(true));
});

it('displays CANCELLED and REVERSED status labels and filters by them', async () => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', permissions: ['goods_receipt_inspection:read'] }));
  const requests: URL[] = [];
  server.use(http.get('*/custody-receipts', ({ request }) => {
    requests.push(new URL(request.url));
    return HttpResponse.json({
      success: true,
      data: {
        items: [
          { _id: 'c1', documentNo: 'CRCV-1', workflowStatus: 'CANCELLED', version: 2, header: { warehouseName: 'Kho A' }, items: [] },
          { _id: 'c2', documentNo: 'CRCV-2', workflowStatus: 'REVERSED', version: 3, header: { warehouseName: 'Kho A' }, items: [] },
        ],
        total: 2,
        page: 1,
        limit: 10,
      },
    });
  }));
  render(
    <Provider store={configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) })}>
      <MemoryRouter><CustodyListPage /></MemoryRouter>
    </Provider>,
  );

  expect(await screen.findByText('Đã hủy', { selector: '.ant-tag' })).toBeInTheDocument();
  expect(screen.getByText('Đã đảo', { selector: '.ant-tag' })).toBeInTheDocument();
  expect(screen.queryByRole('combobox', { name: 'Trạng thái phiếu tạm giữ' })).not.toBeInTheDocument();

  const reversedTab = screen.getByRole('tab', { name: 'Đã đảo' });
  fireEvent.click(reversedTab);
  expect(reversedTab).toHaveAttribute('aria-selected', 'true');

  await waitFor(() => expect(requests.some(url => url.searchParams.get('status') === 'REVERSED')).toBe(true));
});

it('reads initial status tab from URL query param', async () => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', permissions: ['goods_receipt_inspection:read'] }));
  const requests: URL[] = [];
  server.use(http.get('*/custody-receipts', ({ request }) => {
    requests.push(new URL(request.url));
    return HttpResponse.json({ success: true, data: { items: [], total: 0, page: 1, limit: 10 } });
  }));

  render(
    <Provider store={configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) })}>
      <MemoryRouter initialEntries={['/custody-receipts?status=draft']}>
        <CustodyListPage />
      </MemoryRouter>
    </Provider>,
  );

  expect(screen.getByRole('tab', { name: 'Chờ cất giữ' })).toHaveAttribute('aria-selected', 'true');
  await waitFor(() => expect(requests.some(url => url.searchParams.get('status') === 'DRAFT')).toBe(true));
});
