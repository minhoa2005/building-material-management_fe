import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { baseApi } from '@shared/lib';
import { server } from '../../../test/msw/server';
import { CustodyDetailPage } from './CustodyDetailPage';

const wrap = (data: unknown) => HttpResponse.json({ success: true, data });
const draft = {
  _id: 'hold', documentNo: 'CRCV-1', version: 3, workflowStatus: 'DRAFT',
  header: { warehouseId: 'wh', ownerType: 'SUPPLIER', purchaseOrderNo: 'PO-1', supplierName: 'NCC A', warehouseName: 'Kho A' },
  sourceInspection: { id: 'inspection', documentNo: 'GIN-1' },
  capabilities: { post: true },
  items: [
    { _id: 'sealed', productNameSnapshot: 'Gạch men', lotId: 'lot', qtyBase: '8', inspectionResult: { qualityCode: 'DAMAGED', packagingCondition: 'SEALED' } },
    { _id: 'opened', productNameSnapshot: 'Gạch lát', lotId: 'lot', qtyBase: '3', inspectionResult: { qualityCode: 'DAMAGED', packagingCondition: 'OPENED' } },
  ],
};

function renderPage() {
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });
  return render(<Provider store={store}><MemoryRouter initialEntries={['/custody-receipts/hold']}><Routes>
    <Route path="/custody-receipts/:id" element={<CustodyDetailPage />} />
  </Routes></MemoryRouter></Provider>);
}

beforeEach(() => localStorage.setItem('tile_erp_user', JSON.stringify({
  role: 'warehouse', permissions: ['goods_receipt_inspection:read', 'goods_receipt_inspection:post'],
})));
afterEach(() => { cleanup(); localStorage.clear(); });

it('posts torn cartons as OPEN and loose pieces as LOOSE, with optional measured volumes', async () => {
  let body: unknown;
  server.use(
    http.get('*/custody-receipts/hold', () => wrap({ ...draft, items: [
      draft.items[0],
      { ...draft.items[1], inspectionResult: { qualityCode: 'DAMAGED', packagingCondition: 'TORN' } },
      { ...draft.items[1], _id: 'loose', inspectionResult: { qualityCode: 'DAMAGED', packagingCondition: 'LOOSE' } },
    ] })),
    http.get('*/warehouse-locations', () => wrap({ items: [
      { _id: 'yard', id: 'yard', code: 'RCV-1', locationType: 'RECEIVING' },
      { _id: 'quarantine', id: 'quarantine', code: 'QA-1', locationType: 'QUARANTINE' },
    ], total: 2 })),
    http.post('*/custody-receipts/hold/post', async ({ request }) => {
      body = await request.json();
      return wrap({ id: 'hold', version: 4, workflowStatus: 'POSTED', resultRefs: [] });
    }),
  );
  renderPage();
  expect(await screen.findByText('GIN-1')).toHaveAttribute('href', '/inspections/inspection');
  const submit = await screen.findByRole('button', { name: /Cất giữ/ });
  await waitFor(() => expect(screen.getAllByText('QA-1')).toHaveLength(3));
  expect(screen.queryByText('RCV-1')).not.toBeInTheDocument();
  expect(submit).toBeEnabled();

  const [openedVolume] = screen.getAllByLabelText('Thể tích thực đo');
  fireEvent.change(openedVolume, { target: { value: '0' } });
  expect(submit).toBeDisabled();
  fireEvent.change(openedVolume, { target: { value: '1200' } });
  fireEvent.click(submit);

  await waitFor(() => expect(body).toMatchObject({
    expectedVersion: 3,
    destinations: [{ lineId: 'sealed', locationId: 'quarantine' }, { lineId: 'opened', locationId: 'quarantine' }, { lineId: 'loose', locationId: 'quarantine' }],
  }));
  expect(body).toHaveProperty('packaging', [
    { lineId: 'opened', portions: [{ packagingState: 'OPEN', quantityBase: '3', measuredVolumeMm3: '1200' }] },
    { lineId: 'loose', portions: [{ packagingState: 'LOOSE', quantityBase: '3' }] },
  ]);
  expect(typeof (body as { operationKey?: unknown }).operationKey).toBe('string');
  expect(body).not.toHaveProperty('handedOverBy');
});

it('blocks posting when the warehouse has no custody or quarantine location', async () => {
  server.use(
    http.get('*/custody-receipts/hold', () => wrap(draft)),
    http.get('*/warehouse-locations', () => wrap({ items: [{ _id: 'yard', id: 'yard', code: 'RCV-1', locationType: 'RECEIVING' }], total: 1 })),
  );
  renderPage();
  expect(await screen.findByText('Hãy thiết lập vị trí tạm giữ hoặc cách ly cho kho này')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Cất giữ/ })).toBeDisabled();
});

it('shows a posted receipt read-only without resolution actions', async () => {
  server.use(http.get('*/custody-receipts/hold', () => wrap({
    ...draft, workflowStatus: 'POSTED', capabilities: { post: false },
    items: [{ ...draft.items[0], holdingLocationCode: 'QA-1' }],
  })));
  renderPage();
  expect(await screen.findByText('Đang tạm giữ')).toBeInTheDocument();
  expect(screen.getByText('QA-1')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Cất giữ|Quyết định|Kiểm định lại|Trả NCC/ })).not.toBeInTheDocument();
});

it('starts a supplier return from the posted custody source without a defect report', async () => {
  let body: unknown;
  server.use(
    http.get('*/custody-receipts/hold', () => wrap({
      ...draft, workflowStatus: 'POSTED', header: { ...draft.header, supplierId: 'supplier' },
      capabilities: { post: false, createSupplierReturn: true },
      items: [{ ...draft.items[0], custodyBalanceId: 'balance', returnAvailableQty: '5', baseUnitSnapshot: 'Viên' }],
    })),
    http.post('*/supplier-returns', async ({ request }) => { body = await request.json(); return wrap({ id: 'SR-1' }); }),
  );
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });
  render(<Provider store={store}><MemoryRouter initialEntries={['/custody-receipts/hold']}><Routes>
    <Route path="/custody-receipts/:id" element={<CustodyDetailPage />} />
    <Route path="/supplier-returns/:id" element={<div>Supplier agreement stage</div>} />
  </Routes></MemoryRouter></Provider>);
  fireEvent.click(await screen.findByRole('button', { name: /Trả NCC/ }));
  fireEvent.change(screen.getByLabelText('Số lượng trả (Viên)'), { target: { value: '6' } });
  fireEvent.change(screen.getByLabelText('Lý do trả'), { target: { value: 'Gạch nứt khi kiểm nhận' } });
  fireEvent.click(screen.getByRole('button', { name: /^Gửi trả$/ }));
  expect(await screen.findByText('Số lượng vượt mức 5 được hiển thị.')).toBeInTheDocument();
  expect(body).toBeUndefined();
  fireEvent.change(screen.getByLabelText('Số lượng trả (Viên)'), { target: { value: '4' } });
  fireEvent.click(screen.getByRole('button', { name: /^Gửi trả$/ }));
  expect(await screen.findByText('Supplier agreement stage')).toBeInTheDocument();
  expect(body).toMatchObject({ warehouseId: 'wh', supplierId: 'supplier', note: 'Gạch nứt khi kiểm nhận',
    lines: [{ originLineId: 'sealed', balanceId: 'balance', qtyBase: '4' }], idempotencyKey: expect.any(String) });
  expect(body).not.toHaveProperty('defectHoldId');
});

it('navigates back to the previous page or falls back to /custody-receipts when opened directly', async () => {
  server.use(http.get('*/custody-receipts/hold', () => wrap({
    ...draft, workflowStatus: 'POSTED', capabilities: { post: false },
  })));
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });

  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/inspections/inspection', '/custody-receipts/hold']}>
        <Routes>
          <Route path="/inspections/:id" element={<div>Previous Inspection Page</div>} />
          <Route path="/custody-receipts/:id" element={<CustodyDetailPage />} />
          <Route path="/custody-receipts" element={<div>Custody List Page</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

  fireEvent.click(await screen.findByRole('button', { name: /Quay lại/ }));
  expect(await screen.findByText('Previous Inspection Page')).toBeInTheDocument();

  cleanup();
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/custody-receipts/hold']}>
        <Routes>
          <Route path="/custody-receipts/:id" element={<CustodyDetailPage />} />
          <Route path="/custody-receipts" element={<div>Custody List Page</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

  fireEvent.click(await screen.findByRole('button', { name: /Quay lại/ }));
  expect(await screen.findByText('Custody List Page')).toBeInTheDocument();
});
