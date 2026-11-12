import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { baseApi } from '@shared/lib';
import { server } from '../../../test/msw/server';
import { ReceiptDetailPage } from './ReceiptDetailPage';

const fixture = {
  _id: 'receipt1',
  documentNo: 'PNK-2026-001',
  workflowStatus: 'POSTED',
  version: 2,
  header: {
    purchaseOrderId: 'po1',
    delivererName: 'Nguyễn Văn Giao',
    deliveryReference: 'VD-8899',
  },
  lines: [
    {
      _id: 'line1',
      productNameSnapshot: 'Gạch đã nhận',
      lotId: 'lot-1',
      enteredQty: '5',
      qtyBase: '20',
      details: { qualityCode: 'GOOD' },
    },
  ],
};

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function renderWithStore(element: React.ReactNode, initialEntry = '/receipts/receipt1') {
  const store = configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer },
    middleware: (g) => g().concat(baseApi.middleware),
  });
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/receipts/:id" element={element} />
          <Route path="/receipt/:id" element={element} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
}

it.each(['owner', 'accountant'])('lets %s view receipt and put-away details without execution controls', async (role) => {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({ role, permissions: ['purchase_order:read', 'goods_receipt_inspection:read', 'putaway_task:read'] })
  );
  server.use(
    http.get('*/purchase-receipts/:id', () =>
      HttpResponse.json({ success: true, data: fixture })
    ),
    http.get('*/goods-receipts/purchase/:id', () =>
      HttpResponse.json({ success: true, data: fixture })
    ),
    http.get('*/purchase-receipts/:id/putaway-context', () => HttpResponse.json({
      success: true,
      data: {
        receiptId: fixture._id, receiptVersion: fixture.version,
        locations: [{ _id: 'storage1', code: 'KE-A1', name: 'Kệ A1', kind: 'STORAGE' }],
        tasks: [{ _id: 'task1', documentNo: 'PUT-READ-001', workflowStatus: 'OPEN', version: 1, header: { taskKind: 'PUTAWAY', receiptId: fixture._id } }],
        lines: [{ ...fixture.lines[0], receivedQtyBase: '20', placedQtyBase: '0', claimedQtyBase: '10', unplacedQtyBase: '20', unplannedQtyBase: '10', sourceBalanceVersion: 1 }],
      },
    })),
    http.get('*/goods-receipts/purchase/:id/putaway-context', () => HttpResponse.json({
      success: true,
      data: {
        receiptId: fixture._id, receiptVersion: fixture.version,
        locations: [{ _id: 'storage1', code: 'KE-A1', name: 'Kệ A1', kind: 'STORAGE' }],
        tasks: [{ _id: 'task1', documentNo: 'PUT-READ-001', workflowStatus: 'OPEN', version: 1, header: { taskKind: 'PUTAWAY', receiptId: fixture._id } }],
        lines: [{ ...fixture.lines[0], receivedQtyBase: '20', placedQtyBase: '0', claimedQtyBase: '10', unplacedQtyBase: '20', unplannedQtyBase: '10', sourceBalanceVersion: 1 }],
      },
    })),
    http.get('*/putaway-tasks/:id', () => HttpResponse.json({
      success: true,
      data: {
        _id: 'task1', documentNo: 'PUT-READ-001', workflowStatus: 'OPEN', version: 1,
        header: { taskKind: 'PUTAWAY', receiptId: fixture._id },
        lines: [{ _id: 'taskline1', productNameSnapshot: 'Gạch cất lên kệ', lotId: 'lot-1', qtyBase: '10', actualQtyBase: '0', remainingQtyBase: '10', details: { fromLocationId: 'receiving1', toLocationId: 'storage1' } }],
      },
    }))
  );
  renderWithStore(<ReceiptDetailPage />);
  expect(await screen.findByText(/PNK-2026-001/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Mở đơn mua hàng' })).toHaveAttribute(
    'href',
    '/purchase-orders/po1'
  );
  expect(
    screen.queryByRole('button', { name: 'Xác nhận ghi nhận nhập kho' })
  ).not.toBeInTheDocument();
  expect(await screen.findByText('Gạch cất lên kệ')).toBeInTheDocument();
  expect(screen.getByText('Đích lưu kho:', { exact: false })).toHaveTextContent('KE-A1 - Kệ A1');
  for (const name of ['Tạo phiếu xếp kệ', 'Xác nhận cất hàng', 'Hủy phần chưa xếp']) {
    expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
  }
});

it('does not show legacy local receipts when the source is inaccessible', async () => {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({
      role: 'warehouse',
      permissions: ['goods_receipt_inspection:read'],
    })
  );
  server.use(
    http.get('*/purchase-receipts/:id', () =>
      HttpResponse.json({ message: 'Not found' }, { status: 404 })
    ),
    http.get('*/goods-receipts/purchase/:id', () =>
      HttpResponse.json({ message: 'Not found' }, { status: 404 })
    )
  );
  renderWithStore(<ReceiptDetailPage />);
  expect(
    await screen.findByText('Không tìm thấy hoặc không có quyền xem phiếu nhập')
  ).toBeInTheDocument();
});

it('allows warehouse user to create and confirm put-away tasks from /receipt/:id', async () => {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({
      role: 'warehouse',
      permissions: ['goods_receipt_inspection:read', 'goods_receipt_inspection:post', 'putaway_task:read', 'putaway_task:create', 'putaway_task:confirm'],
    })
  );

  let createdTaskBody: Record<string, unknown> | undefined;
  let confirmedTaskBody: Record<string, unknown> | undefined;

  server.use(
    http.get('*/purchase-receipts/:id', () =>
      HttpResponse.json({ success: true, data: fixture })
    ),
    http.get('*/goods-receipts/purchase/:id', () =>
      HttpResponse.json({ success: true, data: fixture })
    ),
    http.get('*/purchase-receipts/:id/putaway-context', () =>
      HttpResponse.json({
        success: true,
        data: {
          receiptId: 'receipt1',
          receiptVersion: 2,
          locations: [
            { _id: 'loc-s1', code: 'KE-B2', name: 'Kệ B2', kind: 'STORAGE' },
          ],
          tasks: [
            {
              _id: 'ptask-1',
              documentNo: 'XK-001',
              workflowStatus: 'OPEN',
              version: 1,
              header: {
                warehouseId: 'wh1',
                taskKind: 'PUTAWAY',
                receiptId: 'receipt1',
              },
            },
          ],
          lines: [
            {
              _id: 'line1',
              productNameSnapshot: 'Gạch đã nhận',
              lotId: 'lot-1',
              enteredQty: '5',
              qtyBase: '20',
              receivedQtyBase: '20',
              placedQtyBase: '0',
              claimedQtyBase: '10',
              unplacedQtyBase: '20',
              unplannedQtyBase: '10',
              placementVersion: 0,
              sourceBalanceId: 'sbal-1',
              sourceBalanceVersion: 4,
              details: { qualityCode: 'GOOD' },
            },
          ],
        },
      })
    ),
    http.get('*/goods-receipts/purchase/:id/putaway-context', () =>
      HttpResponse.json({
        success: true,
        data: {
          receiptId: 'receipt1',
          receiptVersion: 2,
          locations: [
            { _id: 'loc-s1', code: 'KE-B2', name: 'Kệ B2', kind: 'STORAGE' },
          ],
          tasks: [
            {
              _id: 'ptask-1',
              documentNo: 'XK-001',
              workflowStatus: 'OPEN',
              version: 1,
              header: {
                warehouseId: 'wh1',
                taskKind: 'PUTAWAY',
                receiptId: 'receipt1',
              },
            },
          ],
          lines: [
            {
              _id: 'line1',
              productNameSnapshot: 'Gạch đã nhận',
              lotId: 'lot-1',
              enteredQty: '5',
              qtyBase: '20',
              receivedQtyBase: '20',
              placedQtyBase: '0',
              claimedQtyBase: '10',
              unplacedQtyBase: '20',
              unplannedQtyBase: '10',
              placementVersion: 0,
              sourceBalanceId: 'sbal-1',
              sourceBalanceVersion: 4,
              details: { qualityCode: 'GOOD' },
            },
          ],
        },
      })
    ),
    http.post('*/purchase-receipts/:id/putaway-tasks', async ({ request }) => {
      createdTaskBody = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json({
        success: true,
        data: { id: 'ptask-1', version: 1, workflowStatus: 'OPEN' },
      });
    }),
    http.post('*/goods-receipts/purchase/:id/putaway-tasks', async ({ request }) => {
      createdTaskBody = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json({
        success: true,
        data: { id: 'ptask-1', version: 1, workflowStatus: 'OPEN' },
      });
    }),
    http.get('*/putaway-tasks/:id', () =>
      HttpResponse.json({
        success: true,
        data: {
          _id: 'ptask-1',
          documentNo: 'XK-001',
          workflowStatus: 'OPEN',
          version: 1,
          header: {
            warehouseId: 'wh1',
            taskKind: 'PUTAWAY',
            receiptId: 'receipt1',
          },
          lines: [
            {
              _id: 'ptline-1',
              productId: 'prod-1',
              lotId: 'lot-1',
              productNameSnapshot: 'Gạch đã nhận',
              enteredQty: '10',
              qtyBase: '10',
              actualQtyBase: '0',
              remainingQtyBase: '10',
              details: {
                fromLocationId: 'loc-rec',
                toLocationId: 'loc-s1',
                qualityCode: 'GOOD',
                sourceBalanceId: 'sbal-1',
                sourceBalanceVersion: 4,
                receiptLineId: 'line1',
                placementId: 'pl-1',
              },
            },
          ],
        },
      })
    ),
    http.post('*/putaway-tasks/:id/confirm', async ({ request }) => {
      confirmedTaskBody = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json({
        success: true,
        data: { id: 'ptask-1', version: 2, workflowStatus: 'CONFIRMED' },
      });
    })
  );

  renderWithStore(<ReceiptDetailPage />, '/receipt/receipt1');

  const createBtn = await screen.findByRole('button', { name: 'Tạo phiếu xếp kệ' });
  fireEvent.click(createBtn);

  await waitFor(() => expect(createdTaskBody).toBeDefined());
  expect(createdTaskBody?.expectedVersion).toBe(2);
  expect(createdTaskBody?.lines).toEqual([
    {
      receiptLineId: 'line1',
      expectedPlacementVersion: 0,
      expectedSourceVersion: 4,
      qtyBase: '10',
      toLocationId: 'loc-s1',
    },
  ]);

  const confirmBtn = await screen.findByRole('button', { name: 'Xác nhận cất hàng' });
  fireEvent.click(confirmBtn);

  await waitFor(() => expect(confirmedTaskBody).toBeDefined());
  expect(confirmedTaskBody?.expectedVersion).toBe(1);
  expect(confirmedTaskBody?.lines).toEqual([
    {
      taskLineId: 'ptline-1',
      actualQtyBase: '10',
    },
  ]);
});
