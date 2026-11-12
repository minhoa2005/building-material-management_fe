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

it('lists receipts awaiting put-away and the put-away tasks from their own endpoints', async () => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse',
    permissions: ['goods_receipt_inspection:read', 'putaway_task:read', 'putaway_task:create'] }));
  const stages: string[] = [];
  server.use(
    http.get('*/purchase-receiving/queue', ({ request }) => {
      stages.push(new URL(request.url).searchParams.get('stage') ?? '');
      return wrap({ items: [{ _id: 'receipt', documentNo: 'GR-1', workflowStatus: 'POSTED', version: 2,
        header: { purchaseOrderId: 'po' }, items: [{ _id: 'a' }, { _id: 'b' }] }], total: 1, page: 1, limit: 10 });
    }),
    http.get('*/putaway-tasks', () => wrap({ items: [{ _id: 'task', documentNo: 'PUT-1', workflowStatus: 'PARTIAL',
      sourceReceipt: { id: 'receipt', documentNo: 'GR-1' }, plannedQtyBase: '8', actualQtyBase: '3', remainingQtyBase: '5' }],
      total: 1, page: 1, limit: 10 })),
  );
  render(<Provider store={configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) })}>
    <MemoryRouter><PutawayTasksListPage /></MemoryRouter></Provider>);

  expect(await screen.findByRole('link', { name: 'GR-1' })).toHaveAttribute('href', '/receipts/receipt?kind=PURCHASE');
  expect(stages).toEqual(['AWAITING_PUTAWAY']);
  expect(screen.getByText('2')).toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: /Lập lệnh cất/ }).map(link => link.getAttribute('href')))
    .toEqual(['/putaway-tasks/create', '/putaway-tasks/create?receiptId=receipt']);

  fireEvent.click(screen.getByRole('tab', { name: 'Lệnh cất' }));
  expect(await screen.findByRole('link', { name: 'PUT-1' })).toHaveAttribute('href', '/putaway-tasks/task');
  await waitFor(() => expect(screen.getByText('5')).toBeInTheDocument());
  expect(screen.queryByPlaceholderText(/mã lệnh/i)).not.toBeInTheDocument();
});
