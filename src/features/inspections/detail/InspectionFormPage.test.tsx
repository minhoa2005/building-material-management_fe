import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, expect, it } from 'vitest';
import { baseApi } from '@shared/lib';
import { server } from '../../../test/msw/server';
import { InspectionFormPage } from './InspectionFormPage';

const wrap = (data: unknown) => HttpResponse.json({ success: true, data });
function Destination() { return <p>{useLocation().pathname + useLocation().search}</p>; }

afterEach(() => { cleanup(); localStorage.clear(); });

it('preserves quality and decision when splitting and confirms both accepted lines', async () => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', permissions: ['goods_receipt_inspection:create', 'goods_receipt_inspection:update'] }));
  let confirmBody: unknown;
  let createBody: unknown;
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => wrap({
      purchaseOrder: { _id: 'po', version: 5, items: [{ _id: 'po-line', productId: 'product', baseUnitsPerUnit: '4', enteredUnit: 'BOX' }] },
      quantities: [{ lineId: 'po-line', acceptanceHeadroomQtyBase: '16' }],
      locations: [{ _id: 'shelf', code: 'SHELF', locationType: 'STORAGE' }, { _id: 'yard', code: 'YARD', locationType: 'RECEIVING' }],
      batches: [{ id: 'lot', productId: 'product', manufacturerLot: 'Lô A', piecesPerCarton: 4 }],
      products: [{ id: 'product', baseUnit: 'Viên', lengthMm: '600', widthMm: '600' }], cartonUnits: ['Thùng'],
    })),
    http.post('*/purchase-orders/po/inspections', async ({ request }) => {
      createBody = await request.json();
      return wrap({ id: 'inspection', version: 7, workflowStatus: 'DRAFT', resultRefs: [] });
    }),
    http.get('*/goods-inspections/inspection', () => wrap({
      _id: 'inspection', version: 7, header: { warehouseId: 'warehouse' }, items: [
        { _id: 'saved-custody', lineNo: 2, enteredQty: '2', qtyBase: '8', lotId: 'lot' },
        { _id: 'saved-accept', lineNo: 1, enteredQty: '2', qtyBase: '8', lotId: 'lot' },
      ],
    })),
    http.post('*/goods-inspections/inspection/confirm', async ({ request }) => {
      confirmBody = await request.json();
      return wrap({ id: 'inspection', version: 8, workflowStatus: 'CONFIRMED',
        resultRefs: [{ documentType: 'goods_receipts', documentId: 'receipt' }, { documentType: 'custody_receipts', documentId: 'hold' }] });
    }),
  );
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });
  render(<Provider store={store}><MemoryRouter initialEntries={['/inspections/create?poId=po']}><Routes>
    <Route path="/inspections/create" element={<InspectionFormPage />} /><Route path="/receipts/:id" element={<Destination />} />
  </Routes></MemoryRouter></Provider>);
  const initialInput = await screen.findByLabelText('Thực nhận');
  expect(initialInput).toHaveValue('');
  fireEvent.change(initialInput, { target: { value: '8' } });
  fireEvent.click(screen.getByTitle('Tách dòng hàng'));
  const qtyInputs = screen.getAllByLabelText('Thực nhận');
  expect(qtyInputs).toHaveLength(2);
  expect(qtyInputs[0]).toHaveValue('8');
  expect(qtyInputs[1]).toHaveValue('');
  fireEvent.change(qtyInputs[1], { target: { value: '8' } });
  fireEvent.click(screen.getByRole('button', { name: /Chốt kiểm/ }));
  await waitFor(() => expect(confirmBody).toMatchObject({
    expectedVersion: 7, expectedPoVersion: 5, destinations: [
      { inspectionItemId: 'saved-accept', locationId: 'yard' },
      { inspectionItemId: 'saved-custody', locationId: 'yard' },
    ],
  }));
  expect(createBody).toMatchObject({ lines: [
    { enteredQty: '8', enteredUnit: 'Viên', qualityCode: 'GOOD', ownershipDecision: 'ACCEPT', receivingLocationId: 'yard' },
    { enteredQty: '8', enteredUnit: 'Viên', qualityCode: 'GOOD', ownershipDecision: 'ACCEPT', receivingLocationId: 'yard' },
  ] });
  expect(await screen.findByText('/receipts/receipt?kind=PURCHASE')).toBeInTheDocument();
});

const user = () => localStorage.setItem('tile_erp_user', JSON.stringify({
  role: 'warehouse', permissions: ['goods_receipt_inspection:create', 'goods_receipt_inspection:update'],
}));
const context = (headroom = '19') => wrap({
  purchaseOrder: { _id: 'po', version: 5, items: [{ _id: 'po-line', productId: 'product', baseUnitsPerUnit: '4', enteredUnit: 'BOX' }] },
  quantities: [{ lineId: 'po-line', acceptanceHeadroomQtyBase: headroom }],
  locations: [{ _id: 'yard', code: 'YARD', locationType: 'RECEIVING' }],
  batches: [{ id: 'lot', productId: 'product', manufacturerLot: 'Lô A', piecesPerCarton: 4 }],
  products: [{ id: 'product', baseUnit: 'Viên', lengthMm: '600', widthMm: '600' }], cartonUnits: ['Thùng'],
});
function renderForm(entry: string) {
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });
  return render(<Provider store={store}><MemoryRouter initialEntries={[entry]}><Routes>
    <Route path="/inspections/create" element={<InspectionFormPage />} />
    <Route path="/inspections/:id" element={entry.startsWith('/inspections/create') ? <Destination /> : <InspectionFormPage />} />
  </Routes></MemoryRouter></Provider>);
}

it('shows an empty state when every purchase line is already received', async () => {
  user();
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'PARTIAL' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('0')),
  );
  renderForm('/inspections/create?poId=po');
  expect(await screen.findByText('Đơn đã nhận đủ')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Lưu nháp/ })).toBeDisabled();
});

it('retries an uncertain draft save with the same creation key, then opens the saved draft', async () => {
  user();
  const keys: string[] = [];
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context()),
    http.post('*/purchase-orders/po/inspections', async ({ request }) => {
      const body = await request.json() as { creationKey: string; lines: Array<{ receivingLocationId?: string; enteredQty: string }> };
      keys.push(body.creationKey);
      expect(body.lines).toEqual([
        expect.objectContaining({ enteredQty: '16', enteredUnit: 'Viên', packagingCondition: 'SEALED', receivingLocationId: 'yard' }),
      ]);
      return keys.length === 1 ? HttpResponse.json({ message: 'Unavailable' }, { status: 503 })
        : wrap({ id: 'inspection', version: 1, workflowStatus: 'DRAFT', resultRefs: [] });
    }),
  );
  renderForm('/inspections/create?poId=po');
  const qtyInput = await screen.findByLabelText('Thực nhận');
  expect(qtyInput).toHaveValue('');
  fireEvent.change(qtyInput, { target: { value: '16' } });
  fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));
  fireEvent.click(await screen.findByRole('button', { name: /Thử lại/ }));
  expect(await screen.findByText('/inspections/inspection')).toBeInTheDocument();
  expect(keys).toHaveLength(2);
  expect(keys[1]).toBe(keys[0]);
});

it('blocks a fractional carton count and asks for the loose part on its own line', async () => {
  user();
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context()),
  );
  renderForm('/inspections/create?poId=po');
  const qtyInput = await screen.findByLabelText('Thực nhận');
  expect(qtyInput).toHaveValue('');
  fireEvent.change(qtyInput, { target: { value: '19' } });
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Đơn vị' }));
  const unitOptions = await screen.findAllByText('Thùng');
  fireEvent.click(unitOptions[unitOptions.length - 1]);
  // 19 pieces at 4/carton converts on the same line to 4.75 cartons without auto-splitting.
  expect(screen.getAllByLabelText('Thực nhận')).toHaveLength(1);
  expect(screen.getByDisplayValue('4.75')).toBeInTheDocument();
  fireEvent.change(screen.getByDisplayValue('4.75'), { target: { value: '2.5' } });
  fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));
  expect(await screen.findByText(/Số thùng phải là số nguyên/)).toBeInTheDocument();
});

it('reloads a saved draft from line details and updates it with its version', async () => {
  user();
  let body: unknown;
  server.use(
    http.get('*/goods-inspections/draft', () => wrap({
      _id: 'draft', documentNo: 'GIN-1', version: 4, workflowStatus: 'DRAFT', capabilities: { edit: true, confirm: true },
      header: { warehouseId: 'wh', arrivalId: 'arrival' },
      arrival: { header: { purchaseOrderId: 'po', arrivedAt: '2026-11-12T01:00:00.000Z', deliveredBy: 'Tài xế B - 0901234567' },
        items: [{ _id: 'arrival-line', purchaseOrderItemId: 'po-line' }] },
      items: [{ _id: 'saved-line', lineNo: 1, lotId: 'lot', enteredQty: '3', enteredUnit: 'Thùng', baseUnitSnapshot: 'Viên', qtyBase: '12', details: {
        inspectedSourceLineId: 'arrival-line', qualityCode: 'GOOD', ownershipDecision: 'ACCEPT', packagingCondition: 'SEALED', receivingLocationId: 'yard',
      } }],
    })),
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context()),
    http.put('*/goods-inspections/draft', async ({ request }) => {
      body = await request.json();
      return wrap({ id: 'draft', version: 5, workflowStatus: 'DRAFT', resultRefs: [] });
    }),
  );
  renderForm('/inspections/draft');
  expect(await screen.findByDisplayValue('3')).toBeInTheDocument();
  expect(screen.getByDisplayValue('Tài xế B')).toBeInTheDocument();
  expect(screen.getByDisplayValue('0901234567')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));
  await waitFor(() => expect(body).toMatchObject({
    expectedVersion: 4, expectedPoVersion: 5, deliveredBy: 'Tài xế B - 0901234567',
    lines: [{ id: 'saved-line', poLineId: 'po-line', lotId: 'lot', enteredQty: '3', enteredUnit: 'Thùng', ownershipDecision: 'ACCEPT', receivingLocationId: 'yard' }],
  }));
});

it('renders "Mở phiếu nhập kho" and back button for a confirmed inspection', async () => {
  user();
  server.use(
    http.get('*/goods-inspections/confirmed', () => wrap({
      _id: 'confirmed', documentNo: 'GIN-CONFIRMED', version: 8, workflowStatus: 'CONFIRMED',
      goodsReceiptId: 'receipt-123',
      header: { warehouseId: 'wh', purchaseOrderId: 'po' },
      items: [
        { _id: 'item-1', lineNo: 1, lotId: 'lot', enteredQty: '5', qtyBase: '20', details: {
          qualityCode: 'GOOD', ownershipDecision: 'ACCEPT', packagingCondition: 'SEALED', receivingLocationId: 'yard',
        } },
      ],
    })),
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'PARTIAL' })),
    http.get('*/purchase-orders/po/inspection-context', () => context()),
  );
  renderForm('/inspections/confirmed');
  expect(await screen.findByRole('button', { name: /Phiếu nhập/ })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Mở phiếu nhập mua/ })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Quay lại/ })).toBeInTheDocument();
});

it('returns to the previous page when history exists and falls back to /inspections on direct entry', async () => {
  user();
  server.use(
    http.get('*/goods-inspections/confirmed', () => wrap({
      _id: 'confirmed', documentNo: 'GIN-CONFIRMED', version: 8, workflowStatus: 'CONFIRMED',
      header: { warehouseId: 'wh', purchaseOrderId: 'po' },
      items: [
        { _id: 'item-1', lineNo: 1, lotId: 'lot', enteredQty: '5', qtyBase: '20', details: {
          qualityCode: 'GOOD', ownershipDecision: 'ACCEPT', packagingCondition: 'SEALED', receivingLocationId: 'yard',
        } },
      ],
    })),
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'PARTIAL' })),
    http.get('*/purchase-orders/po/inspection-context', () => context()),
  );

  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/purchase-orders/po?tab=docs', '/inspections/confirmed']}>
        <Routes>
          <Route path="/purchase-orders/:id" element={<Destination />} />
          <Route path="/inspections/:id" element={<InspectionFormPage />} />
          <Route path="/inspections" element={<Destination />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

  fireEvent.click(await screen.findByRole('button', { name: /Quay lại/ }));
  expect(await screen.findByText('/purchase-orders/po?tab=docs')).toBeInTheDocument();

  cleanup();
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/inspections/confirmed']}>
        <Routes>
          <Route path="/inspections/:id" element={<InspectionFormPage />} />
          <Route path="/inspections" element={<Destination />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

  fireEvent.click(await screen.findByRole('button', { name: /Quay lại/ }));
  expect(await screen.findByText('/inspections')).toBeInTheDocument();
});

it('displays PO line notes for split lines and does not constrain actual lotId selection', async () => {
  user();
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-SPLIT', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => wrap({
      purchaseOrder: {
        _id: 'po',
        version: 5,
        items: [
          { _id: 'po-line-1', lineNo: 1, productId: 'product', productNameSnapshot: 'Gạch A', baseUnitsPerUnit: '1', enteredUnit: 'm2', note: 'Lô TA2311' },
          { _id: 'po-line-2', lineNo: 2, productId: 'product', productNameSnapshot: 'Gạch A', baseUnitsPerUnit: '1', enteredUnit: 'm2', note: 'Lô TB2311' },
        ],
      },
      quantities: [
        { lineId: 'po-line-1', outstandingQtyBase: '400', acceptanceHeadroomQtyBase: '400' },
        { lineId: 'po-line-2', outstandingQtyBase: '200', acceptanceHeadroomQtyBase: '200' },
      ],
      locations: [{ _id: 'yard', code: 'YARD', locationType: 'RECEIVING' }],
      batches: [
        { id: 'lot-other', productId: 'product', manufacturerLot: 'Lô Khác Thực Tế', piecesPerCarton: 1 },
        { id: 'lot-ta', productId: 'product', manufacturerLot: 'Lô TA2311', piecesPerCarton: 1 },
      ],
    })),
  );

  renderForm('/inspections/create?poId=po');

  expect(await screen.findByText('Ghi chú đơn: Lô TA2311')).toBeInTheDocument();
  expect(screen.getByText('Ghi chú đơn: Lô TB2311')).toBeInTheDocument();
  expect(screen.getAllByText(/Gạch A · Lô TA2311/).length).toBeGreaterThanOrEqual(1);
  expect(screen.getAllByText(/Gạch A · Lô TB2311/).length).toBeGreaterThanOrEqual(1);
  // Several lots exist, so none is preselected: staff pick the lot printed on the cartons.
  expect(screen.queryAllByText(/Lô Khác Thực Tế/)).toHaveLength(0);
  expect(screen.queryAllByText(/^Lô TA2311$/)).toHaveLength(0);
});

it('does not pin the product column or render the add-loose-line action', async () => {
  user();
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => wrap({
      purchaseOrder: { _id: 'po', version: 5, items: [{ _id: 'po-line', productId: 'product', baseUnitsPerUnit: '4', enteredUnit: 'BOX' }] },
      quantities: [{ lineId: 'po-line', orderedQtyBase: '40', outstandingQtyBase: '16', acceptanceHeadroomQtyBase: '16' }],
      locations: [{ _id: 'yard', code: 'YARD', locationType: 'RECEIVING' }],
      batches: [{ id: 'lot', productId: 'product', manufacturerLot: 'Lô A', piecesPerCarton: 4 }],
      products: [{ id: 'product', baseUnit: 'Viên', lengthMm: '600', widthMm: '600' }], cartonUnits: ['Thùng'],
    })),
  );
  renderForm('/inspections/create?poId=po');

  const qtyInput = await screen.findByLabelText('Thực nhận');
  expect(qtyInput).toHaveValue('');
  expect(screen.queryByTitle('Thêm dòng hàng lẻ')).not.toBeInTheDocument();
  expect(screen.getByTitle('Tách dòng hàng')).toBeInTheDocument();

  const productHeader = screen.getByRole('columnheader', { name: 'Mặt hàng' });
  const indexHeader = screen.getByRole('columnheader', { name: '#' });
  expect(productHeader).not.toHaveClass('ant-table-cell-fix-left');
  expect(indexHeader).not.toHaveClass('ant-table-cell-fix-left');
  expect(screen.getByRole('columnheader', { name: 'Thực nhận *' })).toBeInTheDocument();
  expect(screen.queryByRole('columnheader', { name: 'SL thực nhận *' })).not.toBeInTheDocument();
  expect(screen.queryByText(/= 16 Viên ≈/)).not.toBeInTheDocument();

  expect(screen.getByRole('columnheader', { name: 'Thực nhận / Đặt mua' })).toBeInTheDocument();
  expect(screen.queryByRole('columnheader', { name: 'Đối chiếu PO' })).not.toBeInTheDocument();
  expect(screen.getByText('0 / 40 Viên')).toBeInTheDocument();

  fireEvent.change(qtyInput, { target: { value: '12' } });
  expect(screen.getByText('12 / 40 Viên')).toBeInTheDocument();
  fireEvent.click(screen.getByTitle('Tách dòng hàng'));
  expect(screen.getByText('12 / 40 Viên')).toBeInTheDocument();
  expect(screen.getByText('Gộp với dòng 1')).toBeInTheDocument();
});

it('leaves entered quantity blank on PO selection and requires manual input', async () => {
  user();
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('10')),
  );
  renderForm('/inspections/create?poId=po');

  const qtyInput = await screen.findByLabelText('Thực nhận');
  expect(qtyInput).toHaveValue('');
  fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));
  expect(await screen.findByText(/Nhập số lớn hơn 0/)).toBeInTheDocument();
});

it('allows manual split on a line with quantity 1 without halving it', async () => {
  user();
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('1')),
  );
  renderForm('/inspections/create?poId=po');

  const qtyInput = await screen.findByLabelText('Thực nhận');
  expect(qtyInput).toHaveValue('');
  fireEvent.change(qtyInput, { target: { value: '1' } });
  const splitButton = screen.getByTitle('Tách dòng hàng');
  expect(splitButton).toBeEnabled();
  fireEvent.click(splitButton);

  const qtyInputs = screen.getAllByLabelText('Thực nhận');
  expect(qtyInputs).toHaveLength(2);
  expect(qtyInputs[0]).toHaveValue('1');
  expect(qtyInputs[1]).toHaveValue('');
});

it('saves an odd quantity under the loose-pieces packaging condition', async () => {
  user();
  let saved: { lines: unknown[] } | undefined;
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('10')),
    http.post('*/purchase-orders/po/inspections', async ({ request }) => {
      saved = await request.json() as { lines: unknown[] };
      return wrap({ id: 'saved', version: 1, workflowStatus: 'DRAFT' });
    }),
  );
  renderForm('/inspections/create?poId=po');
  fireEvent.change(await screen.findByLabelText('Thực nhận'), { target: { value: '3' } });
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Tình trạng bao bì' }));
  fireEvent.click(await screen.findByText('Hàng lẻ', { selector: '.ant-select-item-option-content' }));
  fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));
  await waitFor(() => expect(saved?.lines).toEqual([
    expect.objectContaining({ enteredQty: '3', packagingCondition: 'LOOSE' }),
  ]));
});

it('keeps only status and non-zero decision totals in the status summary card', async () => {
  user();
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('16')),
  );
  renderForm('/inspections/create?poId=po');

  expect(await screen.findByText('Theo dõi tình trạng')).toBeInTheDocument();
  expect(screen.getByText('Trạng thái:')).toBeInTheDocument();
  expect(screen.getByText('Nhập kho:')).toBeInTheDocument();
  expect(screen.queryByText('Chứng từ gốc:')).not.toBeInTheDocument();
  expect(screen.queryByText('Còn phải giao (PO):')).not.toBeInTheDocument();
  expect(screen.queryByText('Tổng thực nhận:')).not.toBeInTheDocument();
  expect(screen.queryByText('Chênh lệch:')).not.toBeInTheDocument();
  expect(screen.queryByText('Tạm giữ:')).not.toBeInTheDocument();
  expect(screen.queryByText('Từ chối nhận:')).not.toBeInTheDocument();
});

it('shows custody and rejected totals only when lines have non-zero quantities', async () => {
  user();
  server.use(
    http.get('*/goods-inspections/mixed', () => wrap({
      _id: 'mixed', documentNo: 'GIN-MIXED', version: 2, workflowStatus: 'DRAFT', capabilities: { edit: true, confirm: true },
      header: { warehouseId: 'wh', purchaseOrderId: 'po' },
      items: [
        { _id: 'i1', lineNo: 1, lotId: 'lot', enteredQty: '2', enteredUnit: 'Thùng', baseUnitSnapshot: 'Viên', qtyBase: '8', details: {
          poLineId: 'po-line', qualityCode: 'GOOD', ownershipDecision: 'ACCEPT', packagingCondition: 'SEALED', receivingLocationId: 'yard',
        } },
        { _id: 'i2', lineNo: 2, lotId: 'lot', enteredQty: '1', enteredUnit: 'Thùng', baseUnitSnapshot: 'Viên', qtyBase: '4', details: {
          poLineId: 'po-line', qualityCode: 'DAMAGED', ownershipDecision: 'CUSTODY', packagingCondition: 'TORN',
        } },
        { _id: 'i3', lineNo: 3, lotId: 'lot', enteredQty: '1', enteredUnit: 'Thùng', baseUnitSnapshot: 'Viên', qtyBase: '4', details: {
          poLineId: 'po-line', qualityCode: 'DAMAGED', ownershipDecision: 'REJECT', packagingCondition: 'TORN',
        } },
      ],
    })),
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('16')),
  );
  renderForm('/inspections/mixed');

  expect(await screen.findByText('Nhập kho:')).toBeInTheDocument();
  expect(screen.getByText('Tạm giữ:')).toBeInTheDocument();
  expect(screen.getByText('Từ chối:')).toBeInTheDocument();
});

it('creates a lot from the lot selector, reloads the context and selects the new lot on that line', async () => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', permissions: [
    'goods_receipt_inspection:create', 'goods_receipt_inspection:update', 'product_lot:create',
  ] }));
  const lotA = { id: 'lot', productId: 'product', manufacturerLot: 'Lô A', piecesPerCarton: 4,
    cartonLengthMm: '620', cartonWidthMm: '620', cartonHeightMm: '90' };
  let created: Record<string, unknown> | undefined;
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => wrap({
      purchaseOrder: { _id: 'po', version: 5, items: [{ _id: 'po-line', productId: 'product', productNameSnapshot: 'Gạch 600', baseUnitsPerUnit: '4', enteredUnit: 'BOX' }] },
      quantities: [{ lineId: 'po-line', acceptanceHeadroomQtyBase: '10' }],
      locations: [{ _id: 'yard', code: 'YARD', locationType: 'RECEIVING' }],
      batches: created ? [lotA, { id: 'new-lot', productId: 'product', manufacturerLot: 'L-NEW', piecesPerCarton: 6 }] : [lotA],
      products: [{ id: 'product', baseUnit: 'Viên', lengthMm: '600', widthMm: '600' }], cartonUnits: ['Thùng'],
    })),
    http.post('*/lots', async ({ request }) => {
      created = await request.json() as Record<string, unknown>;
      return wrap({ id: 'new-lot', manufacturerLot: 'L-NEW', piecesPerCarton: 6 });
    }),
  );
  renderForm('/inspections/create?poId=po');

  const lotSelect = await screen.findByRole('combobox', { name: 'Chọn số lô' });
  fireEvent.mouseDown(lotSelect);
  fireEvent.click(await screen.findByRole('button', { name: /Thêm lô mới/ }));

  expect(await screen.findByText('Gạch 600', { selector: '.ant-modal *' })).toBeInTheDocument();
  // Carton spec is prefilled from the newest lot of the same product.
  expect(screen.getByLabelText('Dài (mm)')).toHaveValue('620');
  fireEvent.change(screen.getByLabelText('Số lô nhà máy'), { target: { value: ' L-NEW ' } });
  fireEvent.change(screen.getByLabelText('Tông màu'), { target: { value: ' B08 ' } });
  fireEvent.change(screen.getByLabelText('Cỡ gạch (Calibre)'), { target: { value: 'C2' } });
  fireEvent.change(screen.getByLabelText('Viên / thùng'), { target: { value: '6' } });
  fireEvent.click(screen.getByRole('button', { name: /Chọn lô/ }));

  await waitFor(() => expect(lotSelect.closest('.ant-select-content')).toHaveTextContent('L-NEW (6/thùng)'));
  expect(created).toEqual({
    productId: 'product', manufacturerLot: 'L-NEW', identificationStatus: 'VERIFIED', tone: 'B08', calibre: 'C2', piecesPerCarton: 6,
    cartonLengthMm: '620', cartonWidthMm: '620', cartonHeightMm: '90',
  });
  await waitFor(() => expect(screen.queryByRole('button', { name: /Chọn lô/ })).not.toBeInTheDocument());
});

it('hides "Thêm lô mới" without product_lot:create', async () => {
  user();
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('10')),
  );
  renderForm('/inspections/create?poId=po');

  fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Chọn số lô' }));
  expect(await screen.findByText('Lô A (4/thùng)', { selector: '.ant-select-item-option-content' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Thêm lô mới/ })).not.toBeInTheDocument();
});
