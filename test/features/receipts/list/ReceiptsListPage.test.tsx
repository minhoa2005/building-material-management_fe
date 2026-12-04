import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { ReceiptsListPage } from '@features/receipts/list/ReceiptsListPage';

afterEach(() => { cleanup(); localStorage.clear(); });

function renderList(entry = '/receipts') {
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });
  return render(<Provider store={store}><MemoryRouter initialEntries={[entry]}><ReceiptsListPage /></MemoryRouter></Provider>);
}

it('uses the unified list, sends filters and links to the returned kind', async () => {
  const requests: URL[] = [];
  localStorage.setItem('tile_erp_goods_receipts', JSON.stringify([{ code: 'OLD-DEMO-RECEIPT' }]));
  server.use(http.get('*/goods-receipts', ({ request }) => {
    requests.push(new URL(request.url));
    return HttpResponse.json({ success: true, data: { items: [{
      _id: 'receipt1', documentNo: 'GR-NEW-1', documentKind: 'CUSTOMER_RETURN',
      workflowStatus: 'POSTED', header: {}, lineCount: 2, totalQtyBase: '23',
      totalsByBaseUnit: [{ quantity: '20', unit: 'Viên' }, { quantity: '3', unit: 'Bộ' }],
    }], total: 1, page: 1, limit: 10 } });
  }));
  renderList('/receipts?kind=CUSTOMER_RETURN');
  expect(await screen.findByRole('link', { name: 'GR-NEW-1' })).toHaveAttribute('href', '/receipts/receipt1?kind=CUSTOMER_RETURN');
  expect(screen.getByRole('columnheader', { name: 'Tổng số lượng' })).toBeInTheDocument();
  expect(screen.getByText('20 Viên')).toBeInTheDocument();
  expect(screen.getByText('3 Bộ')).toBeInTheDocument();
  expect(screen.queryByText('OLD-DEMO-RECEIPT')).not.toBeInTheDocument();
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Tháng lập phiếu' }));
  fireEvent.click(await screen.findByText('11/2026'));
  fireEvent.change(screen.getByLabelText('Tìm số phiếu'), { target: { value: 'GR-NEW' } });
  await waitFor(() => expect(requests.at(-1)?.searchParams.get('q')).toBe('GR-NEW'));
  expect(requests.at(-1)?.searchParams.get('kind')).toBe('CUSTOMER_RETURN');
  expect(requests.at(-1)?.searchParams.get('from')).toBe('2026-10-31T17:00:00.000Z');
});

it('reports an unavailable list', async () => {
  server.use(http.get('*/goods-receipts', () => HttpResponse.json({ message: 'Unavailable' }, { status: 500 })));
  renderList();
  expect(await screen.findByText('Không tải được phiếu nhập kho')).toBeInTheDocument();
});

it('links Tạo phiếu directly to /receipts/create without a kind dropdown, or to /inspections/create for purchase-only users', async () => {
  server.use(http.get('*/goods-receipts', () => HttpResponse.json({ success: true, data: { items: [], total: 0, page: 1, limit: 10 } })));

  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', permissions: ['goods_receipt_other:create', 'goods_receipt_inspection:create'] }));
  renderList();
  const createLink = await screen.findByRole('link', { name: /Tạo phiếu/ });
  expect(createLink).toHaveAttribute('href', '/receipts/create');

  cleanup();
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', permissions: ['goods_receipt_inspection:create'] }));
  renderList();
  const inspectionLink = await screen.findByRole('link', { name: /Kiểm hàng mua/ });
  expect(inspectionLink).toHaveAttribute('href', '/inspections/create');
});

it('filters receipts via status tabs while preserving kind query parameter', async () => {
  const requests: URL[] = [];
  server.use(http.get('*/goods-receipts', ({ request }) => {
    requests.push(new URL(request.url));
    return HttpResponse.json({ success: true, data: { items: [], total: 0, page: 1, limit: 10 } });
  }));

  renderList('/receipts?kind=CUSTOMER_RETURN');
  expect(screen.queryByRole('combobox', { name: 'Trạng thái' })).not.toBeInTheDocument();
  expect(screen.getByRole('tab', { name: 'Tất cả' })).toHaveAttribute('aria-selected', 'true');

  const postedTab = screen.getByRole('tab', { name: 'Đã nhập kho' });
  fireEvent.click(postedTab);
  expect(postedTab).toHaveAttribute('aria-selected', 'true');

  await waitFor(() => {
    const latest = requests.at(-1);
    expect(latest?.searchParams.get('status')).toBe('POSTED');
    expect(latest?.searchParams.get('kind')).toBe('CUSTOMER_RETURN');
    expect(latest?.searchParams.get('page')).toBe('1');
  });
});
