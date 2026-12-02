import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, expect, it } from 'vitest';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { ReceiptCreatePage } from '@features/receipts/create/ReceiptCreatePage';
import { SourceReceiptForm, SourceReceiptPicker } from '@features/receipts/create/SourceReceiptForm';

const wrap = (data: unknown) => HttpResponse.json({ success: true, data });
function Location() { const location = useLocation(); return <p>at {location.pathname + location.search}</p>; }
const locations = () => wrap({ items: [
  { _id: 'yard', id: 'yard', code: 'RCV-1', locationType: 'RECEIVING' },
  { _id: 'shelf', id: 'shelf', code: 'A-01', locationType: 'STORAGE' },
  { _id: 'quarantine', id: 'quarantine', code: 'QA-1', locationType: 'QUARANTINE' },
], total: 3 });

function renderPage(entry: string, permissions: string[], element = <ReceiptCreatePage />) {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', permissions }));
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });
  return render(<Provider store={store}><MemoryRouter initialEntries={[entry]}><Routes>
    <Route path="/receipts/create" element={element} />
    <Route path="/receipts/:id" element={<Location />} />
  </Routes></MemoryRouter></Provider>);
}

async function choose(label: string, option: string) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  fireEvent.click(await screen.findByTitle(option));
}

afterEach(() => { cleanup(); localStorage.clear(); });

it.each([
  { proof: 'no', expectedVersion: 5, evidenceId: undefined },
  { proof: 'existing', expectedVersion: 5, evidenceId: 'ev1' },
  { proof: 'uploaded', expectedVersion: 6, evidenceId: 'ev2' },
])('retries a partial customer return receipt with $proof evidence using the original payload', async ({ proof, expectedVersion, evidenceId }) => {
  const attempts: unknown[] = [];
  server.use(
    http.get('*/customer-returns/cr1', () => wrap({
      _id: 'cr1', documentNo: 'CR-1', version: 5, workflowStatus: 'ACCEPTED', counterpartyName: 'Khách A',
      header: { warehouseId: 'wh' }, warehouseName: 'Kho A', evidence: [{ _id: 'ev1', originalName: 'anh-tra-hang.jpg' }],
      items: [
        { _id: 'line', productNameSnapshot: 'Gạch men', lotCode: 'L-01', baseUnitSnapshot: 'PIECE' },
        { _id: 'closed', productNameSnapshot: 'Gạch đã nhận đủ', lotCode: 'L-02', baseUnitSnapshot: 'PIECE' },
      ],
      receivableLines: [{ lineId: 'line', remainingQtyBase: '6', allowedQualities: ['GOOD', 'DAMAGED', 'BLOCKED'] }],
    })),
    http.get('*/warehouse-locations', locations),
    http.post('*/return-workflows/cr1/evidence', () => wrap({ _id: 'ev2', ownerRevision: 5 })),
    http.post('*/customer-returns/cr1/receipt', async ({ request }) => {
      attempts.push(await request.json());
      if (attempts.length === 1) return HttpResponse.error();
      return wrap({ id: 'cr1', version: 6, workflowStatus: 'PARTIAL', resultRefs: [{ documentType: 'goods_receipts', documentId: 'gr-9' }] });
    }),
  );
  renderPage('/receipts/create?kind=CUSTOMER_RETURN&sourceId=cr1', ['customer_return:post', 'customer_return:read'], <>
    <h1>Phiếu nhập hàng khách trả</h1>
    <SourceReceiptPicker kind="CUSTOMER_RETURN" id="cr1" locked onChange={() => {}} />
    <SourceReceiptForm kind="CUSTOMER_RETURN" id="cr1" />
  </>);

  expect(await screen.findByText('Phiếu nhập hàng khách trả')).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Phiếu khách trả' })).toBeDisabled();
  expect(await screen.findByLabelText(/^SL nhận Gạch men - số .* lẻ$/)).toHaveValue('');
  expect(screen.queryByText('Gạch đã nhận đủ')).not.toBeInTheDocument();
  expect(screen.getByText('Khách A')).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText(/^SL nhận Gạch men - số .* lẻ$/), { target: { value: '4' } });
  await choose('Vị trí nhận', 'RCV-1');

  if (proof === 'uploaded') {
    fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [new File(['proof'], 'anh-nhap-kho.png', { type: 'image/png' })] } });
    expect(await screen.findByText('Tệp vừa tải')).toBeInTheDocument();
  } else if (proof === 'existing') await choose('Tệp đính kèm', 'anh-tra-hang.jpg');
  const post = screen.getByRole('button', { name: /Nhập kho/ });
  await waitFor(() => expect(post).toBeEnabled());
  fireEvent.click(post);
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByText('Thao tác sẽ cộng hàng vào tồn kho ngay.')).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Nhập kho' }));

  const retry = await within(dialog).findByRole('button', { name: /Thử lại/ });
  expect(attempts).toHaveLength(1);
  expect(attempts[0]).toMatchObject({
    expectedVersion, idempotencyKey: expect.any(String), evidenceIds: evidenceId ? [evidenceId] : [],
    lines: [{ lineId: 'line', qtyBase: '4', qualityCode: 'GOOD', locationId: 'yard' }],
  });
  fireEvent.click(retry);
  expect(await screen.findByText('at /receipts/gr-9?kind=CUSTOMER_RETURN')).toBeInTheDocument();
  expect(attempts).toEqual([attempts[0], attempts[0]]);
});

it('restores the numbered customer receipt draft and saves edits without posting', async () => {
  const saved: unknown[] = [];
  server.use(
    http.get('*/customer-returns/cr1', () => wrap({
      _id: 'cr1', documentNo: 'CR-1', version: 5, workflowStatus: 'ACCEPTED',
      header: { warehouseId: 'wh' },
      items: [{ _id: 'line', productNameSnapshot: 'Gạch men', lotCode: 'L-01', baseUnitSnapshot: 'PIECE' }],
      receivableLines: [{ lineId: 'line', remainingQtyBase: '6', allowedQualities: ['GOOD'] }],
      relatedDocuments: [{
        _id: 'PNKT-01', documentNo: 'PNKT-01', documentKind: 'CUSTOMER_RETURN', workflowStatus: 'DRAFT',
        note: 'Saved receiving note', items: [{ _id: 'draft-line', qtyBase: '4', qualityCode: 'GOOD',
          destinationLocationId: 'yard', sources: [{ itemId: 'line' }] }],
      }],
    })),
    http.get('*/warehouse-locations', locations),
    http.post('*/customer-returns/cr1/posting-draft', async ({ request }) => {
      saved.push(await request.json());
      return wrap({ id: 'cr1' });
    }),
  );
  renderPage('/receipts/create?kind=CUSTOMER_RETURN&sourceId=cr1', ['customer_return:post', 'customer_return:read'],
    <SourceReceiptForm kind="CUSTOMER_RETURN" id="cr1" />);
  const quantity = await screen.findByLabelText(/^SL nhận Gạch men - số .* lẻ$/);
  expect(quantity).toHaveValue('4');
  expect(screen.getByDisplayValue('Saved receiving note')).toBeInTheDocument();
  expect(screen.getByText('Bản nháp · PNKT-01')).toBeInTheDocument();
  const toolbar = screen.getByRole('group', { name: 'Thao tác nhập kho' });
  expect(within(toolbar).getByRole('button', { name: 'Nhập kho' })).toBeEnabled();
  expect(within(toolbar).getByRole('button', { name: 'Lưu nháp phiếu nhập' })).toBeEnabled();
  const table = screen.getByRole('table');
  expect(toolbar.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(table.compareDocumentPosition(screen.getByRole('combobox', { name: 'Tệp đính kèm' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.change(quantity, { target: { value: '3' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu nháp phiếu nhập' }));
  await waitFor(() => expect(saved).toMatchObject([{
    expectedVersion: 5, note: 'Saved receiving note', evidenceIds: [],
    lines: [{ lineId: 'line', qtyBase: '3', locationId: 'yard', qualityCode: 'GOOD' }],
  }]));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('maps failed-delivery packaging to OPEN/LOOSE portions and omits a blank volume', async () => {
  let body: { lines?: unknown[] } | undefined;
  server.use(
    http.get('*/failed-deliveries/fd1', () => wrap({
      _id: 'fd1', documentNo: 'FD-1', version: 2, workflowStatus: 'INSPECTED',
      header: { warehouseId: 'wh' }, warehouseName: 'Kho A', evidence: [{ _id: 'ev1', originalName: 'anh-giao.jpg' }],
      items: [
        { _id: 'torn', productNameSnapshot: 'Gạch rách', lotCode: 'L-01', baseUnitSnapshot: 'PIECE', baseUnitsPerPackage: '4' },
        { _id: 'loose', productNameSnapshot: 'Gạch lẻ', lotCode: 'L-01', baseUnitSnapshot: 'PIECE', baseUnitsPerPackage: '4' },
      ],
      receivableLines: [
        { lineId: 'torn', remainingQtyBase: '3', allowedQualities: ['GOOD'], packagingCondition: 'TORN' },
        { lineId: 'loose', remainingQtyBase: '3', allowedQualities: ['GOOD'], packagingCondition: 'LOOSE' },
      ],
    })),
    http.get('*/warehouse-locations', locations),
    http.post('*/failed-deliveries/fd1/receipt', async ({ request }) => {
      body = await request.json() as { lines?: unknown[] };
      return wrap({ id: 'fd1', version: 3, workflowStatus: 'RECEIVED', resultRefs: [{ documentType: 'goods_receipts', documentId: 'gr-fd' }] });
    }),
  );
  renderPage('/receipts/create?kind=FAILED_DELIVERY&sourceId=fd1', ['failed_delivery:post', 'failed_delivery:read'],
    <SourceReceiptForm kind="FAILED_DELIVERY" id="fd1" />);

  expect(await screen.findByText('Gạch lẻ')).toBeInTheDocument();
  for (const combobox of screen.getAllByRole('combobox', { name: 'Vị trí nhận' })) {
    fireEvent.mouseDown(combobox);
    const options = await screen.findAllByTitle('RCV-1');
    fireEvent.click(options[options.length - 1]);
  }
  await choose('Tệp đính kèm', 'anh-giao.jpg');
  fireEvent.click(screen.getByRole('button', { name: /Nhập kho/ }));
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Nhập kho' }));

  await waitFor(() => expect(body?.lines).toEqual([
    expect.objectContaining({ lineId: 'torn', portions: [{ packagingState: 'OPEN', quantityBase: '3' }] }),
    expect.objectContaining({ lineId: 'loose', portions: [{ packagingState: 'LOOSE', quantityBase: '3' }] }),
  ]));
});

// 30/11/2026: one row per product and lot, cartons, and damaged goods in their own expandable section.
it('merges dispatch lines by lot, receives in cartons and splits good and damaged goods across dispatch lines', async () => {
  let body: unknown;
  server.use(
    http.get('*/warehouse-transfers/dispatches/dispatch1', () => wrap({
      _id: 'dispatch1', documentNo: 'XDC-1', version: 3, workflowStatus: 'POSTED',
      header: { destinationWarehouseId: 'wh' }, sourceWarehouse: { name: 'Kho nguồn' }, destinationWarehouse: { name: 'Kho đích' },
      items: [
        { _id: 'line-a', productId: 'p1', lotId: 'lot1', productNameSnapshot: 'Gạch men', lotLabel: 'L-01', piecesPerCarton: '6', baseUnitSnapshot: 'Viên' },
        { _id: 'line-b', productId: 'p1', lotId: 'lot1', productNameSnapshot: 'Gạch men', lotLabel: 'L-01', piecesPerCarton: '6', baseUnitSnapshot: 'Viên' },
      ],
      receivableLines: [{ lineId: 'line-a', remainingQtyBase: '114' }, { lineId: 'line-b', remainingQtyBase: '66' }],
    })),
    http.get('*/warehouse-locations', locations),
    http.post('*/warehouse-transfers/dispatches/dispatch1/receipts', async ({ request }) => {
      body = await request.json();
      return wrap({ id: 'gr-transfer', version: 1, workflowStatus: 'POSTED', resultRefs: [] });
    }),
  );
  renderPage('/receipts/create?kind=TRANSFER&sourceId=dispatch1', ['stock_transfer:receive', 'stock_transfer:read']);

  const good = await screen.findByLabelText('SL nhận Gạch men - số Thùng');
  expect(good).toHaveValue('30');
  expect(screen.getAllByLabelText('SL nhận Gạch men - số Thùng')).toHaveLength(1);
  expect(screen.getByRole('columnheader', { name: 'Lô' })).toBeInTheDocument();
  expect(screen.getByRole('columnheader', { name: 'Vị trí nhận hàng' })).toBeInTheDocument();
  expect(screen.queryByText('Lý do hư hỏng')).not.toBeInTheDocument();
  expect(screen.getByText('L-01')).toBeInTheDocument();
  expect(screen.getByText('30 Thùng')).toBeInTheDocument();

  fireEvent.change(good, { target: { value: '25' } });
  fireEvent.click(screen.getByRole('button', { name: /Nhập kho/ }));
  expect(screen.getByRole('combobox', { name: 'Vị trí nhận' })).toHaveAccessibleDescription('Chọn vị trí nhận hàng.');
  await choose('Vị trí nhận', 'RCV-1');

  fireEvent.click(screen.getByRole('button', { name: /Thêm dòng hư hỏng/ }));
  await choose('Mặt hàng hư hỏng', 'Gạch men');
  // A product with one lot fills the lot automatically.
  expect(within(screen.getByRole('combobox', { name: 'Lô hư hỏng' }).closest('.ant-select')!).getByText('L-01')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('SL hư hỏng'), { target: { value: '5' } });
  await choose('Vị trí cách ly', 'QA-1');
  fireEvent.change(screen.getByLabelText('Ghi chú hư hỏng'), { target: { value: 'Vỡ góc' } });

  fireEvent.click(screen.getByRole('button', { name: /Nhập kho/ }));
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Nhập kho' }));

  await waitFor(() => expect(body).toMatchObject({
    expectedVersion: 3,
    lines: [
      { dispatchLineId: 'line-a', qtyBase: '114', qualityCode: 'GOOD', locationId: 'yard' },
      { dispatchLineId: 'line-b', qtyBase: '36', qualityCode: 'GOOD', locationId: 'yard' },
      { dispatchLineId: 'line-b', qtyBase: '30', qualityCode: 'DAMAGED', locationId: 'quarantine', damageReason: 'Vỡ góc' },
    ],
  }));
  expect(body).not.toHaveProperty('evidenceIds');
  expect(await screen.findByText('at /receipts/gr-transfer?kind=TRANSFER')).toBeInTheDocument();
});

it('refuses damaged transfer goods beyond what is left to receive', async () => {
  server.use(
    http.get('*/warehouse-transfers/dispatches/dispatch1', () => wrap({
      _id: 'dispatch1', documentNo: 'XDC-1', version: 3, workflowStatus: 'POSTED',
      header: { destinationWarehouseId: 'wh' }, sourceWarehouse: { name: 'Kho nguồn' },
      items: [{ _id: 'line-a', productId: 'p1', lotId: 'lot1', productNameSnapshot: 'Gạch men', lotLabel: 'L-01', piecesPerCarton: '6', baseUnitSnapshot: 'Viên' }],
      receivableLines: [{ lineId: 'line-a', remainingQtyBase: '12' }],
    })),
    http.get('*/warehouse-locations', locations),
  );
  renderPage('/receipts/create?kind=TRANSFER&sourceId=dispatch1', ['stock_transfer:receive', 'stock_transfer:read']);
  await screen.findByLabelText('SL nhận Gạch men - số Thùng');
  await choose('Vị trí nhận', 'RCV-1');
  fireEvent.click(screen.getByRole('button', { name: /Thêm dòng hư hỏng/ }));
  await choose('Mặt hàng hư hỏng', 'Gạch men');
  await choose('Đơn vị hư hỏng', 'Viên');
  fireEvent.change(screen.getByLabelText('SL hư hỏng'), { target: { value: '1' } });
  await choose('Vị trí cách ly', 'QA-1');
  fireEvent.click(screen.getByRole('button', { name: /Nhập kho/ }));
  expect(screen.getByRole('textbox', { name: 'SL hư hỏng' })).toHaveAccessibleDescription('Tổng số lượng tốt và hư hỏng vượt số còn được nhập.');
});

it('refuses a receipt kind the user cannot create', async () => {
  renderPage('/receipts/create?kind=FAILED_DELIVERY', ['goods_receipt_other:create']);
  expect(await screen.findByText('Bạn không có quyền lập loại phiếu nhập này')).toBeInTheDocument();
});

it('edits an OTHER draft with its version and keeps the warehouse fixed', async () => {
  let body: unknown;
  server.use(
    http.get('*/goods-receipts/other-1', () => wrap({
      _id: 'other-1', documentNo: 'NK-1', documentKind: 'OTHER', workflowStatus: 'DRAFT', version: 2,
      capabilities: { edit: true, submit: true }, header: { warehouseId: 'wh', reason: 'Kiểm kê thừa' },
      items: [{ _id: 'line', productId: 'product', lotId: 'lot', enteredUnit: 'PIECE', enteredQty: '4',
        destinationLocationId: 'yard', qualityCode: 'GOOD' }],
    })),
    http.get('*/warehouses', () => wrap({ warehouses: [{ id: 'wh', _id: 'wh', code: 'WH', name: 'Kho A' }] })),
    http.get('*/warehouse-locations', locations),
    http.put('*/goods-receipts/other/other-1', async ({ request }) => {
      body = await request.json();
      return wrap({ id: 'other-1', version: 3, workflowStatus: 'DRAFT', resultRefs: [] });
    }),
  );
  renderPage('/receipts/create?kind=OTHER&editId=other-1', ['goods_receipt_other:create', 'goods_receipt_other:read']);
  expect(await screen.findByText('Sửa NK-1')).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Kho nhập' })).toBeDisabled();
  fireEvent.change(screen.getByDisplayValue('Kiểm kê thừa'), { target: { value: 'Kiểm kê thừa đợt 2' } });
  fireEvent.change(screen.getByLabelText(/^Số lượng nhập - số .* lẻ$/), { target: { value: '6' } });
  fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));
  await waitFor(() => expect(body).toMatchObject({
    expectedVersion: 2, reason: 'Kiểm kê thừa đợt 2',
    lines: [{ productId: 'product', lotId: 'lot', enteredUnit: 'PIECE', enteredQty: '6', destinationLocationId: 'yard', qualityCode: 'GOOD' }],
  }));
  expect(body).not.toHaveProperty('warehouseId');
  expect(body).not.toHaveProperty('originalReceiptId');
  expect(await screen.findByText('at /receipts/other-1?kind=OTHER')).toBeInTheDocument();
});

it('returns to the previous page on back/cancel or falls back to /receipts on direct entry', async () => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', permissions: ['goods_receipt_other:create'] }));
  server.use(
    http.get('*/warehouses', () => wrap({ warehouses: [{ id: 'wh', _id: 'wh', code: 'WH', name: 'Kho A' }] })),
  );
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/returns/cr-9', '/receipts/create?kind=OTHER']}>
        <Routes>
          <Route path="/returns/:id" element={<Location />} />
          <Route path="/receipts/create" element={<ReceiptCreatePage />} />
          <Route path="/receipts" element={<Location />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

  fireEvent.click(await screen.findByRole('button', { name: /Hủy/ }));
  expect(await screen.findByText('at /returns/cr-9')).toBeInTheDocument();

  cleanup();
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/receipts/create?kind=OTHER']}>
        <Routes>
          <Route path="/receipts/create" element={<ReceiptCreatePage />} />
          <Route path="/receipts" element={<Location />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

  fireEvent.click(await screen.findByRole('button', { name: /Quay lại/ }));
  expect(await screen.findByText('at /receipts')).toBeInTheDocument();
});

it('opens direct receipt types in-page without PURCHASE in the selector and links to /inspections/create', async () => {
  server.use(http.get('*/warehouses', () => wrap({ warehouses: [{ id: 'wh', _id: 'wh', code: 'WH', name: 'Kho A' }] })));
  renderPage('/receipts/create', ['goods_receipt_other:create', 'customer_return:post', 'goods_receipt_inspection:create']);

  expect(await screen.findByText('Phiếu nhập khác')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Mở màn kiểm hàng mua' })).toHaveAttribute('href', '/inspections/create');

  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Loại phiếu nhập' }));
  expect(screen.queryByTitle('Nhập mua hàng')).not.toBeInTheDocument();
  expect(screen.getByTitle('Nhập hàng khách trả')).toBeInTheDocument();
  expect(screen.queryByTitle('Nhập giao thất bại')).not.toBeInTheDocument();
});
