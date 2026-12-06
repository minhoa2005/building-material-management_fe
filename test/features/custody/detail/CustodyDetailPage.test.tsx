import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { CustodyDetailPage } from '@features/custody/detail/CustodyDetailPage';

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
  fireEvent.change(openedVolume, { target: { value: '0,0000012' } });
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
    items: [{ ...draft.items[0], holdingLocationCode: 'QA-1', qtyBase: '6', baseUnitSnapshot: 'Viên',
      custodyBalanceQty: '3', custodyStocktakeDeltaQty: '-3', returnAvailableQty: '3' }],
  })));
  renderPage();
  expect(await screen.findByText('Đang tạm giữ')).toBeInTheDocument();
  expect(screen.getByText('QA-1')).toBeInTheDocument();
  const quantities = screen.getByLabelText('Số lượng tạm giữ');
  expect(quantities).toHaveTextContent(/Đã nhận\s*6 Viên/);
  expect(quantities).toHaveTextContent(/Điều chỉnh kiểm kê\s*-3 Viên/);
  expect(quantities).toHaveTextContent(/Tồn tại vị trí\s*3 Viên/);
  expect(quantities).toHaveTextContent(/Còn được trả\s*3 Viên/);
  expect(screen.queryByRole('button', { name: /Cất giữ|Quyết định|Kiểm định lại|Trả NCC/ })).not.toBeInTheDocument();
});

it.each([
  { action: 'Gửi trả', unit: 'Hộp', quantity: '1', expected: '4', draftOnly: false },
  { action: 'Lưu nháp', unit: 'Viên', quantity: '3', expected: '3', draftOnly: true },
])('uses the posted custody source with $action', async ({ action, unit, quantity, expected, draftOnly }) => {
  let body: unknown;
  server.use(
    http.get('*/custody-receipts/hold', () => wrap({
      ...draft, workflowStatus: 'POSTED', header: { ...draft.header, supplierId: 'supplier' },
      capabilities: { post: false, createSupplierReturn: true },
      items: [{ ...draft.items[0], productSkuSnapshot: 'AP6601', lotLabelSnapshot: 'AP6601-260915-A', holdingLocationCode: 'CUSTODY-05',
        custodyBalanceId: 'balance', qtyBase: '6', custodyBalanceQty: draftOnly ? '3' : '5',
        custodyStocktakeDeltaQty: draftOnly ? '-3' : '-1', returnAvailableQty: draftOnly ? '3' : '5',
        baseUnitSnapshot: 'Viên', packagingSnapshot: { baseUnitsPerPackage: '4' } }],
    })),
    http.post('*/supplier-returns', async ({ request }) => { body = await request.json(); return wrap({ id: 'SR-1' }); }),
  );
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });
  render(<Provider store={store}><MemoryRouter initialEntries={['/custody-receipts/hold']}><Routes>
    <Route path="/custody-receipts/:id" element={<CustodyDetailPage />} />
    <Route path="/supplier-returns/:id" element={<div>Supplier agreement stage</div>} />
  </Routes></MemoryRouter></Provider>);
  fireEvent.click(await screen.findByRole('button', { name: /Trả NCC/ }));
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByRole('heading', { name: 'Danh sách sản phẩm' })).toBeInTheDocument();
  expect(dialog.getByRole('cell', { name: /AP6601 - Gạch men/ })).toBeInTheDocument();
  expect(dialog.getByRole('cell', { name: 'CRCV-1' })).toBeInTheDocument();
  expect(dialog.getByRole('cell', { name: /AP6601-260915-A/ })).toBeInTheDocument();
  expect(dialog.getByLabelText('Số lượng tạm giữ')).toHaveTextContent(draftOnly ? /Còn được trả\s*3 Viên/ : /Còn được trả\s*1 Hộp \+ 1 Viên/);
  expect(dialog.getByText('CUSTODY-05')).toBeInTheDocument();
  const quantityInput = dialog.getByRole('textbox', { name: 'Số lượng trả' });
  fireEvent.change(quantityInput, { target: { value: '6' } });
  fireEvent.change(screen.getByLabelText('Lý do trả'), { target: { value: 'Gạch nứt khi kiểm nhận' } });
  fireEvent.click(dialog.getByRole('button', { name: action }));
  expect(await screen.findByText(`Số lượng vượt mức ${draftOnly ? '3' : '5'} được hiển thị.`)).toBeInTheDocument();
  expect(body).toBeUndefined();
  if (unit === 'Hộp') {
    fireEvent.mouseDown(dialog.getByRole('combobox', { name: 'Đơn vị nhập' }));
    fireEvent.click(await screen.findByText('Hộp', { exact: true }));
  }
  fireEvent.change(quantityInput, { target: { value: quantity } });
  if (draftOnly) expect(await dialog.findByText('Còn đề nghị 0 Viên')).toBeInTheDocument();
  fireEvent.click(dialog.getByRole('button', { name: action }));
  if (!draftOnly) fireEvent.click(await screen.findByRole('button', { name: 'Xác nhận gửi' }));
  expect(await screen.findByText('Supplier agreement stage')).toBeInTheDocument();
  expect(body).toMatchObject({ warehouseId: 'wh', supplierId: 'supplier', note: 'Gạch nứt khi kiểm nhận',
    lines: [{ originLineId: 'sealed', balanceId: 'balance', qtyBase: expected }], idempotencyKey: expect.any(String) });
  expect((body as { saveDraft?: boolean }).saveDraft).toBe(draftOnly || undefined);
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

it('cancels a DRAFT custody receipt via CancelDraftModal when capabilities.cancel is true', async () => {
  localStorage.setItem('tile_erp_user', JSON.stringify({
    role: 'warehouse', permissions: ['goods_receipt_inspection:read', 'goods_receipt_inspection:update'],
  }));
  let cancelled = false;
  let cancelBody: unknown;
  server.use(
    http.get('*/custody-receipts/hold', () => wrap(
      cancelled
        ? { ...draft, workflowStatus: 'CANCELLED', version: 4, capabilities: {} }
        : { ...draft, capabilities: { post: false, cancel: true } },
    )),
    http.post('*/custody-receipts/hold/cancel', async ({ request }) => {
      cancelBody = await request.json();
      cancelled = true;
      return wrap({ id: 'hold', version: 4, workflowStatus: 'CANCELLED', resultRefs: [] });
    }),
  );

  renderPage();
  fireEvent.click(await screen.findByRole('button', { name: /Hủy phiếu/ }));
  expect(await screen.findByText('Hủy phiếu tạm giữ CRCV-1')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/Lý do/), { target: { value: 'Nhập nhầm phiếu kiểm' } });
  fireEvent.click(screen.getByRole('button', { name: /Xác nhận/ }));

  await waitFor(() => expect(cancelBody).toMatchObject({
    expectedVersion: 3,
    reason: 'Nhập nhầm phiếu kiểm',
    operationKey: expect.any(String),
  }));
  expect(await screen.findByText('Phiếu tạm giữ đã hủy.')).toBeInTheDocument();
  expect(screen.getByText('Đã hủy')).toBeInTheDocument();
});

it('shows reversal preflight blocker and reverses a POSTED custody receipt without mandatory evidence', async () => {
  localStorage.setItem('tile_erp_user', JSON.stringify({
    role: 'warehouse', permissions: ['goods_receipt_inspection:read', 'goods_receipt_inspection:post', 'goods_receipt_inspection:reverse'],
  }));
  let eligible = false;
  let reversed = false;
  let reverseBody: unknown;
  server.use(
    http.get('*/custody-receipts/hold', () => wrap(
      reversed
        ? { ...draft, workflowStatus: 'REVERSED', version: 4, capabilities: {} }
        : { ...draft, workflowStatus: 'POSTED', capabilities: { reversePreflight: true } },
    )),
    http.get('*/custody-receipts/hold/reversal-preflight', () => wrap(
      eligible
        ? { eligible: true, receiptVersion: 3 }
        : { eligible: false, reason: 'Đảo phiếu nhập GR-1 trước', receiptVersion: 3 },
    )),
    http.get('*/purchase-documents/hold/evidence', () => wrap({ items: [] })),
    http.post('*/custody-receipts/hold/reverse', async ({ request }) => {
      reverseBody = await request.json();
      reversed = true;
      return wrap({ id: 'rev-1', version: 1, workflowStatus: 'POSTED', resultRefs: [] });
    }),
  );

  const view = renderPage();
  fireEvent.click(await screen.findByRole('button', { name: /Đảo phiếu/ }));
  expect(await screen.findByText('Đảo phiếu nhập GR-1 trước')).toBeInTheDocument();
  expect(within(screen.getByRole('dialog')).getByRole('button', { name: /Đảo phiếu/ })).toBeDisabled();
  view.unmount();

  eligible = true;
  renderPage();
  fireEvent.click(await screen.findByRole('button', { name: /Đảo phiếu/ }));
  expect(await screen.findByText('Tệp đính kèm (tùy chọn)')).toBeInTheDocument();
  const submitBtn = within(screen.getByRole('dialog')).getByRole('button', { name: /Đảo phiếu/ });
  await waitFor(() => expect(submitBtn).toBeEnabled());
  fireEvent.change(screen.getByLabelText(/Lý do đảo phiếu/), { target: { value: 'Cần sửa lại kết quả kiểm' } });
  fireEvent.click(submitBtn);

  await waitFor(() => expect(reverseBody).toMatchObject({
    expectedVersion: 3,
    reason: 'Cần sửa lại kết quả kiểm',
    operationKey: expect.any(String),
  }));
  expect(reverseBody).not.toHaveProperty('evidenceIds');
  expect(await screen.findByText('Hàng đã gỡ khỏi sổ; sửa kết quả kiểm để nhận lại')).toBeInTheDocument();
  expect(screen.getByText('Đã đảo')).toBeInTheDocument();
});
