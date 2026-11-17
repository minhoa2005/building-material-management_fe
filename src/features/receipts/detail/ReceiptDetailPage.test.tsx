import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { baseApi } from '@shared/lib';
import { server } from '../../../test/msw/server';
import { ReceiptDetailPage } from './ReceiptDetailPage';

const fixture = {
  _id: 'receipt1',
  documentKind: 'PURCHASE',
  documentNo: 'PNK-2026-001',
  workflowStatus: 'POSTED',
  version: 2,
  capabilities: { relocate: true },
  header: {
    warehouseId: 'wh1',
    purchaseOrderId: 'po1',
    delivererName: 'Nguyễn Văn Giao',
    delivererContact: '0901234567',
    deliveryReference: 'VD-8899',
    arrivedAt: '2026-11-12T08:30:00.000Z',
  },
  items: [
    {
      _id: 'line1',
      productNameSnapshot: 'Gạch đã nhận',
      lotId: 'lot-1',
      enteredQty: '5',
      qtyBase: '20',
      receivingBalanceId: 'balance1',
      details: { qualityCode: 'GOOD', packagingCondition: 'SEALED', receivingLocationId: 'receiving1' },
    },
  ],
};

beforeEach(() => {
  server.use(
    http.get('*/purchase-orders/:id', () =>
      HttpResponse.json({
        success: true,
        data: {
          id: 'po1',
          documentNo: 'PO-2026-001',
          workflowStatus: 'OPEN',
          version: 3,
          lines: [],
        },
      })
    )
  );
});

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

it.each(['owner', 'accountant'])('allows %s to review a posted purchase receipt', async role => {
  localStorage.setItem('tile_erp_user', JSON.stringify({
    role, permissions: ['purchase_order:read', 'goods_receipt_inspection:read'],
  }));
  server.use(http.get('*/goods-receipts/:id', () => HttpResponse.json({ success: true, data: fixture })));
  renderWithStore(<ReceiptDetailPage />);
  expect(await screen.findByRole('heading', { name: /PNK-2026-001/ })).toBeInTheDocument();
  expect(screen.getByText('Gạch đã nhận')).toBeInTheDocument();
  expect(screen.getByText('Đạt chuẩn')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Xác nhận nhập kho|Nhập kho/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Chuyển vị trí/ })).not.toBeInTheDocument();
});

it('links to a relocation prefilled with balances from the first receiving location', async () => {
  localStorage.setItem('tile_erp_user', JSON.stringify({
    role: 'warehouse', permissions: ['goods_receipt_inspection:read', 'stock_relocation:create'],
  }));
  const line = fixture.items[0];
  server.use(http.get('*/goods-receipts/:id', () => HttpResponse.json({ success: true, data: {
    ...fixture,
    items: [
      line,
      { ...line, _id: 'line2', receivingBalanceId: 'balance2' },
      { ...line, _id: 'line3', receivingBalanceId: 'balance3', details: { ...line.details, receivingLocationId: 'receiving2' } },
    ],
  } })));
  renderWithStore(<ReceiptDetailPage />, '/receipt/receipt1');
  const link = await screen.findByRole('link', { name: /Chuyển vị trí/ });
  const target = new URL(link.getAttribute('href')!, 'http://localhost');
  expect(target.pathname).toBe('/location-moves/create');
  expect(Object.fromEntries(target.searchParams)).toEqual({
    warehouseId: 'wh1',
    fromLocationId: 'receiving1',
    balanceIds: 'balance1,balance2',
    reason: 'Cất hàng phiếu PNK-2026-001',
  });
});

it('links a customer return receipt to its source', async () => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'sales', permissions: ['customer_return:read'] }));
  server.use(http.get('*/goods-receipts/:id', () => HttpResponse.json({ success: true, data: {
    ...fixture, documentKind: 'CUSTOMER_RETURN', header: { returnId: 'return1' },
    items: [{ ...fixture.items[0], qualityCode: 'GOOD', destinationLocationCode: 'IN-A' }],
  } })));
  renderWithStore(<ReceiptDetailPage />);
  expect(await screen.findByRole('link', { name: 'return1' })).toHaveAttribute('href', '/returns/return1');
  expect(screen.getByText('IN-A')).toBeInTheDocument();
});

it('reports an inaccessible receipt', async () => {
  server.use(http.get('*/goods-receipts/:id', () => HttpResponse.json({}, { status: 403 })));
  renderWithStore(<ReceiptDetailPage />);
  expect(await screen.findByText('Không tìm thấy hoặc không có quyền xem phiếu nhập')).toBeInTheDocument();
});

it('confirms a DRAFT receipt in a single click', async () => {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({
      role: 'warehouse',
      permissions: [
        'purchase_order:read',
        'goods_receipt_inspection:read',
        'goods_receipt_inspection:post',
      ],
    })
  );

  let postedBody: Record<string, unknown> | undefined;

  server.use(
    http.get('*/goods-receipts/:id', () =>
      HttpResponse.json({
        success: true,
        data: {
          ...fixture,
          workflowStatus: 'DRAFT',
          version: 1,
        },
      })
    ),
    http.post('*/goods-receipts/purchase/:id/post', async ({ request }) => {
      postedBody = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json({
        success: true,
        data: { id: 'receipt1', version: 2, workflowStatus: 'POSTED' },
      });
    })
  );

  renderWithStore(<ReceiptDetailPage />);

  const postBtn = await screen.findByRole('button', { name: /Xác nhận nhập kho/ });
  await waitFor(() => expect(postBtn).not.toBeDisabled());
  fireEvent.click(postBtn);

  await waitFor(() => expect(postedBody).toBeDefined());
  expect(postedBody?.expectedVersion).toBe(1);
  expect(postedBody?.expectedPoVersion).toBe(3);
});

it('posts an opened line without sending measured packaging', async () => {
  localStorage.setItem('tile_erp_user', JSON.stringify({
    role: 'warehouse', permissions: ['purchase_order:read', 'goods_receipt_inspection:read', 'goods_receipt_inspection:post'],
  }));
  let postedBody: Record<string, unknown> | undefined;
  server.use(
    http.get('*/goods-receipts/:id', () => HttpResponse.json({ success: true, data: {
      ...fixture, workflowStatus: 'DRAFT', version: 1,
      items: [{ ...fixture.items[0], details: { qualityCode: 'GOOD', packagingCondition: 'OPENED' } }],
    } })),
    http.post('*/goods-receipts/purchase/:id/post', async ({ request }) => {
      postedBody = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json({ success: true, data: { id: 'receipt1', version: 2, workflowStatus: 'POSTED' } });
    })
  );
  renderWithStore(<ReceiptDetailPage />);
  const postBtn = await screen.findByRole('button', { name: /Xác nhận nhập kho/ });
  await waitFor(() => expect(postBtn).not.toBeDisabled());
  fireEvent.click(postBtn);
  await waitFor(() => expect(postedBody).toBeDefined());
  expect(postedBody).not.toHaveProperty('packaging');
});

it('cancels a DRAFT receipt via modal, and validates reason', async () => {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({
      role: 'warehouse',
      permissions: [
        'purchase_order:read',
        'goods_receipt_inspection:read',
        'goods_receipt_inspection:update',
      ],
    })
  );

  let cancelCallCount = 0;
  let cancelledBody: Record<string, unknown> | undefined;

  server.use(
    http.get('*/goods-receipts/:id', () =>
      HttpResponse.json({
        success: true,
        data: {
          ...fixture,
          workflowStatus: 'DRAFT',
          version: 1,
        },
      })
    ),
    http.post('*/goods-receipts/purchase/:id/cancel', async ({ request }) => {
      cancelCallCount += 1;
      cancelledBody = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json({
        success: true,
        data: { id: 'receipt1', version: 2, workflowStatus: 'CANCELLED' },
      });
    })
  );

  renderWithStore(<ReceiptDetailPage />);

  // Open menu ⋯ and click "Hủy phiếu"
  const moreBtn = await screen.findByRole('button', { name: '⋯' });
  fireEvent.click(moreBtn);

  const cancelMenuItem = await screen.findByRole('menuitem', { name: /Hủy phiếu/ });
  fireEvent.click(cancelMenuItem);

  // Modal should open
  expect(await screen.findByText('Hủy phiếu nháp PNK-2026-001')).toBeInTheDocument();

  // Try to submit without entering reason
  const modalCancelBtn = screen.getByRole('button', { name: /Hủy phiếu/ });
  fireEvent.click(modalCancelBtn);

  expect(
    await screen.findByText('Vui lòng nhập lý do hủy phiếu nháp.')
  ).toBeInTheDocument();
  expect(cancelCallCount).toBe(0);

  // Now enter reason and submit
  const inputReason = screen.getByLabelText('Lý do hủy phiếu nháp');
  fireEvent.change(inputReason, { target: { value: 'Nhầm lẫn số lượng chứng từ' } });
  fireEvent.click(modalCancelBtn);

  await waitFor(() => expect(cancelCallCount).toBe(1));
  expect(cancelledBody?.reason).toBe('Nhầm lẫn số lượng chứng từ');
  expect(cancelledBody?.expectedVersion).toBe(1);
});

it('shows supplier, warehouse and posting audit directly from the receipt response', async () => {
  localStorage.setItem('tile_erp_user', JSON.stringify({
    role: 'warehouse',
    permissions: ['goods_receipt_inspection:read'],
  }));
  server.use(
    http.get('*/goods-receipts/:id', () => HttpResponse.json({
      success: true,
      data: {
        ...fixture,
        header: {
          ...fixture.header,
          supplierName: 'Gạch Việt',
          warehouseName: 'Kho Tân Thương',
          postedAt: '2026-11-12T08:45:00.000Z',
          postedBy: 'worker1',
          postedByName: 'Nguyễn Văn Kho',
        },
      },
    })),
  );

  renderWithStore(<ReceiptDetailPage />);

  expect(await screen.findByText('Gạch Việt')).toBeInTheDocument();
  expect(screen.getByText('Kho Tân Thương')).toBeInTheDocument();
  expect(screen.getByText(/15:45.*12\/11\/2026/)).toBeInTheDocument();
  expect(screen.getByText('Nguyễn Văn Kho')).toBeInTheDocument();
});

it('displays CANCELLED notification exactly once in the alert area', async () => {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({
      role: 'warehouse',
      permissions: ['goods_receipt_inspection:read'],
    })
  );

  server.use(
    http.get('*/goods-receipts/:id', () =>
      HttpResponse.json({
        success: true,
        data: {
          ...fixture,
          workflowStatus: 'CANCELLED',
        },
      })
    )
  );

  renderWithStore(<ReceiptDetailPage />);

  expect(await screen.findByRole('heading', { name: /PNK-2026-001/ })).toBeInTheDocument();
  const alerts = screen.getAllByText('Phiếu nhập kho đã hủy.');
  expect(alerts).toHaveLength(1);
});

it('drives an OTHER receipt from its capabilities and submits with the current version', async () => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', permissions: ['goods_receipt_other:read', 'goods_receipt_other:create'] }));
  let submitted: unknown;
  const other = { _id: 'other-1', documentNo: 'NK-1', documentKind: 'OTHER', workflowStatus: 'DRAFT', version: 3,
    header: { warehouseName: 'Kho A', reason: 'Kiểm kê thừa' }, items: [], capabilities: { edit: true, submit: true, cancel: true } };
  server.use(http.get('*/goods-receipts/:id', () => HttpResponse.json({ success: true, data: other })));
  const view = renderWithStore(<ReceiptDetailPage />, '/receipts/other-1');
  expect(await screen.findByRole('button', { name: /Gửi duyệt/ })).toBeDisabled();
  expect(screen.getByRole('link', { name: /Sửa nháp/ })).toHaveAttribute('href', '/receipts/create?kind=OTHER&editId=other-1');
  expect(screen.queryByRole('button', { name: /Duyệt|Nhập kho/ })).not.toBeInTheDocument();
  view.unmount();

  server.use(
    http.get('*/goods-receipts/:id', () => HttpResponse.json({ success: true, data: { ...other, evidenceIds: ['ev1'] } })),
    http.post('*/goods-receipts/other/other-1/submit', async ({ request }) => {
      submitted = await request.json();
      return HttpResponse.json({ success: true, data: { id: 'other-1', version: 4, workflowStatus: 'PENDING_APPROVAL', resultRefs: [] } });
    }),
  );
  renderWithStore(<ReceiptDetailPage />, '/receipts/other-1');
  fireEvent.click(await screen.findByRole('button', { name: /Gửi duyệt/ }));
  await waitFor(() => expect(submitted).toMatchObject({ expectedVersion: 3 }));
});

it('shows approval actions only to the approver capability', async () => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'owner', permissions: ['goods_receipt_other:read', 'goods_receipt_other:approve'] }));
  server.use(http.get('*/goods-receipts/:id', () => HttpResponse.json({ success: true, data: {
    _id: 'other-1', documentNo: 'NK-1', documentKind: 'OTHER', workflowStatus: 'PENDING_APPROVAL', version: 4,
    header: {}, items: [], capabilities: { approve: true },
  } })));
  renderWithStore(<ReceiptDetailPage />, '/receipts/other-1');
  expect(await screen.findByRole('button', { name: /Duyệt/ })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Từ chối/ })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Gửi duyệt|Nhập kho|Sửa nháp/ })).not.toBeInTheDocument();
});

it('navigates back to the previous page or falls back to /receipts when opened directly', async () => {
  localStorage.setItem('tile_erp_user', JSON.stringify({
    role: 'warehouse', permissions: ['goods_receipt_inspection:read', 'goods_receipt_other:read'],
  }));
  server.use(http.get('*/goods-receipts/:id', () => HttpResponse.json({
    success: true,
    data: { _id: 'other-1', documentNo: 'NK-1', documentKind: 'OTHER', workflowStatus: 'DRAFT', version: 1, header: {}, items: [], capabilities: {} },
  })));
  const store = configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer },
    middleware: (g) => g().concat(baseApi.middleware),
  });

  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/purchase-orders/po1', '/receipts/other-1']}>
        <Routes>
          <Route path="/purchase-orders/:id" element={<div>Previous PO Page</div>} />
          <Route path="/receipts/:id" element={<ReceiptDetailPage />} />
          <Route path="/receipts" element={<div>Receipts List Page</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

  expect(await screen.findByRole('heading', { name: 'NK-1' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Quay lại/ }));
  expect(await screen.findByText('Previous PO Page')).toBeInTheDocument();

  cleanup();
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/receipts/other-1']}>
        <Routes>
          <Route path="/receipts/:id" element={<ReceiptDetailPage />} />
          <Route path="/receipts" element={<div>Receipts List Page</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

  expect(await screen.findByRole('heading', { name: 'NK-1' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Quay lại/ }));
  expect(await screen.findByText('Receipts List Page')).toBeInTheDocument();
});

it('renders the inspection form inside a DRAFT transfer receipt detail page', async () => {
  localStorage.setItem('tile_erp_user', JSON.stringify({
    role: 'warehouse', permissions: ['stock_transfer:read', 'stock_transfer:receive'],
  }));
  server.use(
    http.get('*/goods-receipts/tr-draft-1', () => HttpResponse.json({
      success: true,
      data: {
        _id: 'tr-draft-1',
        documentNo: 'MWTR-001',
        documentKind: 'TRANSFER',
        workflowStatus: 'DRAFT',
        version: 1,
        header: { warehouseId: 'wh', dispatchId: 'dispatch-1', transferRequestId: 'tr-1' },
        items: [{ _id: 'l1', productId: 'p1', productNameSnapshot: 'Gạch men', lotLabelSnapshot: 'L-01', enteredQty: '8', baseUnitSnapshot: 'PIECE' }],
      },
    })),
    http.get('*/warehouse-transfers/dispatches/dispatch-1', () => HttpResponse.json({
      success: true,
      data: {
        _id: 'dispatch-1',
        documentNo: 'XDC-1',
        version: 2,
        workflowStatus: 'POSTED',
        header: { destinationWarehouseId: 'wh' },
        sourceWarehouse: { name: 'Kho nguồn' },
        destinationWarehouse: { name: 'Kho đích' },
        items: [{ _id: 'dispatch-line', productNameSnapshot: 'Gạch men', lotLabelSnapshot: 'L-01', baseUnitSnapshot: 'PIECE' }],
        receivableLines: [{ lineId: 'dispatch-line', remainingQtyBase: '8' }],
      },
    })),
    http.get('*/warehouse-locations', () => HttpResponse.json({
      success: true,
      data: { items: [{ _id: 'yard', id: 'yard', code: 'RCV-1', locationType: 'RECEIVING' }], total: 1 },
    })),
  );

  renderWithStore(<ReceiptDetailPage />, '/receipts/tr-draft-1?kind=TRANSFER');

  expect(await screen.findByRole('heading', { name: 'MWTR-001' })).toBeInTheDocument();
  expect(await screen.findByLabelText(/^SL nhận Gạch men - số .* lẻ$/)).toHaveValue('8');
  expect(screen.getByRole('button', { name: /Nhập kho/ })).toBeInTheDocument();
});
