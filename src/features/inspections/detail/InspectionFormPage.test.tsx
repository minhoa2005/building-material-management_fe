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

it('prefills the entered unit and confirms with only the persisted ACCEPT line ID', async () => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', permissions: ['goods_receipt_inspection:create', 'goods_receipt_inspection:update'] }));
  let confirmBody: unknown;
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => wrap({
      purchaseOrder: { _id: 'po', version: 5, items: [{ _id: 'po-line', productId: 'product', baseUnitsPerUnit: '4', enteredUnit: 'BOX' }] },
      quantities: [{ lineId: 'po-line', acceptanceHeadroomQtyBase: '19' }],
      locations: [{ _id: 'shelf', code: 'SHELF', locationType: 'STORAGE' }, { _id: 'yard', code: 'YARD', locationType: 'RECEIVING' }],
      batches: [{ id: 'lot', productId: 'product', manufacturerLot: 'Lô A', piecesPerCarton: 4 }],
    })),
    http.post('*/purchase-orders/po/inspections', () => wrap({ id: 'inspection', version: 7, workflowStatus: 'DRAFT', resultRefs: [] })),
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
  expect(await screen.findByDisplayValue('4')).toBeInTheDocument();
  fireEvent.click(screen.getByTitle('Tách dòng này thành phần đạt và phần lỗi'));
  fireEvent.click(screen.getByRole('button', { name: /Chốt kiểm/ }));
  await waitFor(() => expect(confirmBody).toMatchObject({
    expectedVersion: 7, expectedPoVersion: 5, destinations: [{ inspectionItemId: 'saved-accept', locationId: 'yard' }],
  }));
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
      expect(body.lines).toEqual([expect.objectContaining({ enteredQty: '4', receivingLocationId: 'yard' })]);
      return keys.length === 1 ? HttpResponse.json({ message: 'Unavailable' }, { status: 503 })
        : wrap({ id: 'inspection', version: 1, workflowStatus: 'DRAFT', resultRefs: [] });
    }),
  );
  renderForm('/inspections/create?poId=po');
  expect(await screen.findByDisplayValue('4')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));
  fireEvent.click(await screen.findByRole('button', { name: /Thử lại thao tác/ }));
  expect(await screen.findByText('/inspections/inspection')).toBeInTheDocument();
  expect(keys).toHaveLength(2);
  expect(keys[1]).toBe(keys[0]);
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
      items: [{ _id: 'saved-line', lineNo: 1, lotId: 'lot', enteredQty: '3', qtyBase: '12', details: {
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
    lines: [{ id: 'saved-line', poLineId: 'po-line', lotId: 'lot', enteredQty: '3', ownershipDecision: 'ACCEPT', receivingLocationId: 'yard' }],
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
  expect(await screen.findByRole('button', { name: /Mở phiếu nhập kho/ })).toBeInTheDocument();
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
