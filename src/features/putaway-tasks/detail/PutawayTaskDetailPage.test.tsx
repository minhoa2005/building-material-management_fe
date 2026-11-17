import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { baseApi } from '@shared/lib';
import { server } from '../../../test/msw/server';
import { PutawayTaskDetailPage } from './PutawayTaskDetailPage';

const wrap = (data: unknown) => HttpResponse.json({ success: true, data });
function Location() { const location = useLocation(); return <p>at {location.pathname}</p>; }
const context = (tasks: unknown[] = []) => ({
  receiptId: 'receipt', receiptVersion: 4, tasks,
  locations: [
    { _id: 'yard', code: 'RCV-1', locationType: 'RECEIVING' },
    { _id: 'shelf', code: 'A-01', locationType: 'STORAGE' },
  ],
  items: [
    { _id: 'line', productNameSnapshot: 'Gạch men', lotId: 'lot', unplannedQtyBase: '12', unplacedQtyBase: '20', placementVersion: 2, sourceBalanceVersion: 9 },
    { _id: 'done', productNameSnapshot: 'Gạch đã lập lệnh', lotId: 'lot', unplannedQtyBase: '0', placementVersion: 1, sourceBalanceVersion: 3 },
  ],
});

function renderPage(entry: string) {
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });
  return render(<Provider store={store}><MemoryRouter initialEntries={[entry]}><Routes>
    <Route path="/putaway-tasks/create" element={<PutawayTaskDetailPage />} />
    <Route path="/putaway-tasks/:id" element={<Location />} />
  </Routes></MemoryRouter></Provider>);
}

beforeEach(() => localStorage.setItem('tile_erp_user', JSON.stringify({
  role: 'warehouse', permissions: ['putaway_task:read', 'putaway_task:create', 'putaway_task:confirm'],
})));
afterEach(() => { cleanup(); localStorage.clear(); });

it('plans only unplanned quantities to storage locations and opens the created task', async () => {
  let body: unknown;
  server.use(
    http.get('*/goods-receipts/purchase/receipt/putaway-context', () => wrap(context())),
    http.post('*/goods-receipts/purchase/receipt/putaway-tasks', async ({ request }) => {
      body = await request.json();
      return wrap({ id: 'task-9', version: 1, workflowStatus: 'OPEN', resultRefs: [] });
    }),
  );
  renderPage('/putaway-tasks/create?receiptId=receipt');
  const quantity = await screen.findByLabelText(/^Cần cất - số .* lẻ$/);
  expect(quantity).toHaveValue('12');
  expect(screen.queryByText('Gạch đã lập lệnh')).not.toBeInTheDocument();
  const destination = screen.getByLabelText('Chọn kệ lưu trữ đích');
  expect(destination).toBeInTheDocument();
  expect(screen.getByText('A-01')).toBeInTheDocument();
  expect(screen.queryByText('RCV-1')).not.toBeInTheDocument();

  fireEvent.change(quantity, { target: { value: '13' } });
  fireEvent.click(screen.getByRole('button', { name: /Tạo lệnh/ }));
  expect(await screen.findByText('Chọn kệ và nhập số lượng trong phạm vi chưa lập lệnh.')).toBeInTheDocument();
  expect(body).toBeUndefined();

  fireEvent.change(quantity, { target: { value: '5' } });
  fireEvent.click(screen.getByRole('button', { name: /Tạo lệnh/ }));
  await waitFor(() => expect(body).toMatchObject({
    expectedVersion: 4,
    lines: [{ receiptLineId: 'line', expectedSourceVersion: 9, expectedPlacementVersion: 2, qtyBase: '5', toLocationId: 'shelf' }],
  }));
  expect(await screen.findByText('at /putaway-tasks/task-9')).toBeInTheDocument();
});

it('redirects to the open task of the receipt instead of planning a duplicate', async () => {
  server.use(http.get('*/goods-receipts/purchase/receipt/putaway-context', () =>
    wrap(context([{ _id: 'open-task', workflowStatus: 'PARTIAL' }]))));
  renderPage('/putaway-tasks/create?receiptId=receipt');
  expect(await screen.findByText('at /putaway-tasks/open-task')).toBeInTheDocument();
});

const blockedReason = 'Thiếu thông tin kiện của dòng phiếu nhập. Cần đối chiếu trước khi cất.';

it('plans the measured loose quantity and skips the visible blocked receipt line', async () => {
  let body: unknown;
  const data = context();
  server.use(
    http.get('*/purchase-receiving/queue', () => wrap({ items: [] })),
    http.get('*/goods-receipts/purchase/receipt/putaway-context', () => wrap({
      ...data,
      items: [
        { ...data.items[0], unplannedQtyBase: '2', piecesPerCarton: 4, looseQtyBase: '2' },
        { ...data.items[1], productNameSnapshot: 'Gạch thiếu mã kiện', unplannedQtyBase: '3', putawayBlockedReason: blockedReason },
      ],
    })),
    http.post('*/goods-receipts/purchase/receipt/putaway-tasks', async ({ request }) => {
      body = await request.json();
      return wrap({ id: 'task-9', version: 1, workflowStatus: 'OPEN' });
    }),
  );
  renderPage('/putaway-tasks/create?receiptId=receipt');
  const blockedRow = within(await screen.findByRole('row', { name: /Gạch thiếu mã kiện/ }));
  expect(blockedRow.getByText(blockedReason)).toBeVisible();
  expect(blockedRow.getByRole('combobox')).toBeDisabled();
  expect(screen.getByLabelText(/^Cần cất - số .* lẻ$/)).toHaveValue('2');
  fireEvent.click(screen.getByRole('button', { name: 'Tạo lệnh' }));
  await waitFor(() => expect(body).toMatchObject({ lines: [{ receiptLineId: 'line', qtyBase: '2' }] }));
});

it('confirms only eligible lines in an existing task with missing receipt provenance', async () => {
  let body: unknown;
  const item = { _id: 'eligible', productNameSnapshot: 'Gạch men', qtyBase: '2', actualQtyBase: '0', remainingQtyBase: '2' };
  server.use(
    http.get('*/putaway-tasks/task', () => wrap({
      _id: 'task', documentNo: 'PUT-1', version: 6, workflowStatus: 'OPEN', header: { receiptId: 'receipt' },
      items: [item, { ...item, _id: 'blocked', putawayBlockedReason: blockedReason }],
    })),
    http.post('*/putaway-tasks/task/confirm', async ({ request }) => {
      body = await request.json();
      return wrap({ id: 'task', version: 7, workflowStatus: 'PARTIAL' });
    }),
  );
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });
  render(<Provider store={store}><MemoryRouter initialEntries={['/putaway-tasks/task']}><Routes>
    <Route path="/putaway-tasks/:id" element={<PutawayTaskDetailPage />} />
  </Routes></MemoryRouter></Provider>);
  expect(await screen.findByText(blockedReason)).toBeVisible();
  expect(screen.getAllByLabelText('Thực cất')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Đã cất' }));
  await waitFor(() => expect(body).toMatchObject({ lines: [{ taskLineId: 'eligible', actualQtyBase: '2' }] }));
});

it('keeps the operation key when the confirm result is uncertain', async () => {
  const bodies: Array<{ operationKey: string; expectedVersion: number; lines: unknown[] }> = [];
  let attempt = 0;
  server.use(
    http.get('*/putaway-tasks/task', () => wrap({
      _id: 'task', documentNo: 'PUT-1', version: 6, workflowStatus: 'OPEN', header: { receiptId: 'receipt' },
      items: [{ _id: 'task-line', productNameSnapshot: 'Gạch men', qtyBase: '5', actualQtyBase: '0', remainingQtyBase: '5' }],
    })),
    http.get('*/goods-receipts/purchase/receipt/putaway-context', () => wrap(context())),
    http.post('*/putaway-tasks/task/confirm', async ({ request }) => {
      bodies.push(await request.json() as typeof bodies[number]);
      attempt += 1;
      return attempt === 1 ? HttpResponse.json({ message: 'Gateway' }, { status: 502 })
        : wrap({ id: 'task', version: 7, workflowStatus: 'CONFIRMED', resultRefs: [] });
    }),
  );
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });
  render(<Provider store={store}><MemoryRouter initialEntries={['/putaway-tasks/task']}><Routes>
    <Route path="/putaway-tasks/:id" element={<PutawayTaskDetailPage />} />
  </Routes></MemoryRouter></Provider>);
  fireEvent.change(await screen.findByLabelText('Thực cất'), { target: { value: '3' } });
  fireEvent.click(screen.getByRole('button', { name: /Đã cất/ }));
  const retryBtn = await screen.findByRole('button', { name: /Thử lại/ });
  await waitFor(() => expect(retryBtn).not.toHaveClass('ant-btn-loading'));
  fireEvent.click(retryBtn);
  await waitFor(() => expect(bodies).toHaveLength(2));
  expect(bodies[1]).toEqual(bodies[0]);
  expect(bodies[0]).toMatchObject({ expectedVersion: 6, lines: [{ taskLineId: 'task-line', actualQtyBase: '3' }] });
});

it('navigates back to the previous page when history exists and falls back to /putaway-tasks on direct entry', async () => {
  server.use(
    http.get('*/putaway-tasks/task', () => wrap({
      _id: 'task', documentNo: 'PUT-1', version: 6, workflowStatus: 'OPEN', header: { receiptId: 'receipt' },
      items: [{ _id: 'task-line', productNameSnapshot: 'Gạch men', qtyBase: '5', actualQtyBase: '0', remainingQtyBase: '5' }],
    })),
    http.get('*/goods-receipts/purchase/receipt/putaway-context', () => wrap(context())),
  );
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });

  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/receipts/receipt?kind=PURCHASE', '/putaway-tasks/task']}>
        <Routes>
          <Route path="/receipts/:id" element={<Location />} />
          <Route path="/putaway-tasks/:id" element={<PutawayTaskDetailPage />} />
          <Route path="/putaway-tasks" element={<Location />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

  fireEvent.click(await screen.findByRole('button', { name: /Quay lại/ }));
  expect(await screen.findByText('at /receipts/receipt')).toBeInTheDocument();

  cleanup();
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/putaway-tasks/create?receiptId=receipt']}>
        <Routes>
          <Route path="/putaway-tasks/create" element={<PutawayTaskDetailPage />} />
          <Route path="/putaway-tasks" element={<Location />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

  fireEvent.click(await screen.findByRole('button', { name: /Quay lại/ }));
  expect(await screen.findByText('at /putaway-tasks')).toBeInTheDocument();
});
