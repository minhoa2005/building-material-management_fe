import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, expect, it } from 'vitest';
import { baseApi } from '@shared/lib';
import { server } from '../../../test/msw/server';
import { PutawayTasksListPage } from './PutawayTasksListPage';

const wrap = (data: unknown) => HttpResponse.json({ success: true, data });
afterEach(() => { cleanup(); localStorage.clear(); });

it('lists receipts awaiting put-away and filters queue by q and warehouseId', async () => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse',
    permissions: ['goods_receipt_inspection:read', 'putaway_task:read', 'putaway_task:create', 'warehouse_location:read'] }));
  const queueRequests: URL[] = [];
  server.use(
    http.get('*/warehouses', () => wrap({ warehouses: [{ id: 'wh1', _id: 'wh1', code: 'WH1', name: 'Kho chính' }] })),
    http.get('*/purchase-receiving/queue', ({ request }) => {
      queueRequests.push(new URL(request.url));
      return wrap({ items: [
        { _id: 'receipt', documentNo: 'GR-1', workflowStatus: 'POSTED', version: 2,
          header: { purchaseOrderId: 'po' }, items: [{ _id: 'a' }, { _id: 'b' }] },
        { _id: 'receipt2', documentNo: 'GR-2', workflowStatus: 'POSTED', version: 2,
          header: { purchaseOrderId: 'po' }, items: [{ _id: 'c' }] },
      ], total: 12, page: Number(new URL(request.url).searchParams.get('page') ?? 1), limit: 10 });
    }),
  );
  render(<Provider store={configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) })}>
    <MemoryRouter><PutawayTasksListPage /></MemoryRouter></Provider>);

  expect(await screen.findByRole('link', { name: 'GR-1' })).toHaveAttribute('href', '/receipts/receipt?kind=PURCHASE');
  expect(queueRequests.map(url => url.searchParams.get('stage'))).toEqual(['AWAITING_PUTAWAY']);
  expect(screen.getAllByText('2').length).toBeGreaterThan(0);
  expect(screen.getAllByRole('link', { name: /Lập lệnh cất/ }).map(link => link.getAttribute('href')))
    .toEqual(['/putaway-tasks/create', '/putaway-tasks/create?receiptId=receipt', '/putaway-tasks/create?receiptId=receipt2']);

  fireEvent.click(screen.getByRole('listitem', { name: '2' }));
  await waitFor(() => expect(queueRequests.at(-1)?.searchParams.get('page')).toBe('2'));

  fireEvent.change(screen.getByLabelText('Tìm số phiếu nhập'), { target: { value: '  GR-1  ' } });
  await waitFor(() => expect(queueRequests.at(-1)?.searchParams.get('q')).toBe('GR-1'));
  expect(queueRequests.at(-1)?.searchParams.get('page')).toBe('1');

  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho' }));
  fireEvent.click(await screen.findByText('Kho chính'));
  await waitFor(() => expect(queueRequests.at(-1)?.searchParams.get('warehouseId')).toBe('wh1'));
  expect(queueRequests.at(-1)?.searchParams.get('page')).toBe('1');
});

it('filters put-away tasks tab by q, status, and warehouseId and clears filters', async () => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse',
    permissions: ['goods_receipt_inspection:read', 'putaway_task:read', 'putaway_task:create', 'warehouse_location:read'] }));
  const taskRequests: URL[] = [];
  server.use(
    http.get('*/warehouses', () => wrap({ warehouses: [{ id: 'wh1', _id: 'wh1', code: 'WH1', name: 'Kho chính' }] })),
    http.get('*/purchase-receiving/queue', () => wrap({ items: [], total: 0, page: 1, limit: 10 })),
    http.get('*/putaway-tasks', ({ request }) => {
      taskRequests.push(new URL(request.url));
      return wrap({ items: [{ _id: 'task', documentNo: 'PUT-1', workflowStatus: 'PARTIAL',
        sourceReceipt: { id: 'receipt', documentNo: 'GR-1' }, plannedQtyBase: '8', actualQtyBase: '3', remainingQtyBase: '5' }],
        total: 12, page: Number(new URL(request.url).searchParams.get('page') ?? 1), limit: 10 });
    }),
  );
  render(<Provider store={configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) })}>
    <MemoryRouter initialEntries={['/putaway-tasks?tab=tasks']}><PutawayTasksListPage /></MemoryRouter></Provider>);

  expect(await screen.findByRole('link', { name: 'PUT-1' })).toHaveAttribute('href', '/putaway-tasks/task');
  await waitFor(() => expect(screen.getByText('5')).toBeInTheDocument());

  fireEvent.change(screen.getByLabelText('Tìm mã lệnh cất'), { target: { value: 'PUT-1' } });
  await waitFor(() => expect(taskRequests.at(-1)?.searchParams.get('q')).toBe('PUT-1'));

  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Trạng thái lệnh cất' }));
  fireEvent.click(screen.getByText('Đã cất xong'));
  await waitFor(() => expect(taskRequests.at(-1)?.searchParams.get('status')).toBe('CONFIRMED'));
  expect(taskRequests.at(-1)?.searchParams.get('page')).toBe('1');

  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho' }));
  fireEvent.click(await screen.findByText('Kho chính'));
  await waitFor(() => expect(taskRequests.at(-1)?.searchParams.get('warehouseId')).toBe('wh1'));
  expect(taskRequests.at(-1)?.searchParams.get('page')).toBe('1');

  fireEvent.click(screen.getByRole('button', { name: 'Xóa lọc' }));
  expect(screen.getByLabelText('Tìm mã lệnh cất')).toHaveValue('');
  expect(screen.queryByRole('button', { name: 'Xóa lọc' })).not.toBeInTheDocument();

  const requestCountBeforeReload = taskRequests.length;
  fireEvent.click(screen.getByRole('button', { name: /Tải lại/ }));
  await waitFor(() => expect(taskRequests.length).toBeGreaterThan(requestCountBeforeReload));
  expect(taskRequests.at(-1)?.searchParams.has('q')).toBe(false);
  expect(taskRequests.at(-1)?.searchParams.has('status')).toBe(false);
  expect(taskRequests.at(-1)?.searchParams.has('warehouseId')).toBe(false);
  expect(taskRequests.at(-1)?.searchParams.get('page')).toBe('1');
});
