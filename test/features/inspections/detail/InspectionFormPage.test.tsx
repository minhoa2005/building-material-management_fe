import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, expect, it } from 'vitest';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { InspectionFormPage } from '@features/inspections/detail/InspectionFormPage';

const wrap = (data: unknown) => HttpResponse.json({ success: true, data });
function Destination() { return <p>{useLocation().pathname + useLocation().search}</p>; }
const originalMatchMedia = window.matchMedia;

function mockCompactViewport(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string): MediaQueryList => ({
      matches: /\(max-width:\s*1023px\)/.test(query) ? matches : false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  Object.defineProperty(window, 'matchMedia', { writable: true, value: originalMatchMedia });
});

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
  await pickLot('lô a');
  await selectOption('Đơn vị', 'Viên');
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
    { lotId: 'lot', enteredQty: '8', enteredUnit: 'Viên', qualityCode: 'GOOD', ownershipDecision: 'ACCEPT', receivingLocationId: 'yard' },
    { lotId: 'lot', enteredQty: '8', enteredUnit: 'Viên', qualityCode: 'GOOD', ownershipDecision: 'ACCEPT', receivingLocationId: 'yard' },
  ] });
  expect(await screen.findByText('/receipts/receipt?kind=PURCHASE')).toBeInTheDocument();
});

// QĐ-01 (02/12/2026): the lot cell is a button that opens a picker keyed by the lot number printed on the carton.
async function openLotPicker(row = 0) {
  const triggers = await waitFor(() => {
    const buttons = Array.from(document.querySelectorAll('button')).filter((btn) =>
      /Chọn số lô/.test(btn.textContent ?? ''),
    );
    if (!buttons[row]) throw new Error(`Lot picker button ${row} not found`);
    return buttons;
  });
  fireEvent.click(triggers[row]);
  const dialog = await waitFor(() => {
    const el = document.querySelector<HTMLElement>('[role="dialog"]');
    if (!el) throw new Error('dialog not open');
    return el;
  });
  return { dialog, lotNo: within(dialog).getByLabelText('Số lô in trên thùng') };
}
async function pickLot(printed: string, row = 0) {
  const { dialog, lotNo } = await openLotPicker(row);
  fireEvent.change(lotNo, { target: { value: printed } });
  fireEvent.click(await within(dialog).findByRole('button', { name: /Chọn lô này/ }));
  await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
}

const user = () => localStorage.setItem('tile_erp_user', JSON.stringify({
  role: 'warehouse', permissions: ['goods_receipt_inspection:create', 'goods_receipt_inspection:update'],
}));
const context = (headroom = '19', locations = [{ _id: 'yard', code: 'YARD', locationType: 'RECEIVING' }]) => wrap({
  purchaseOrder: { _id: 'po', version: 5, items: [{ _id: 'po-line', productId: 'product', baseUnitsPerUnit: '4', enteredUnit: 'BOX' }] },
  quantities: [{ lineId: 'po-line', acceptanceHeadroomQtyBase: headroom }],
  locations,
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

const visibleOption = '.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option-content';
async function selectOption(field: string, label: string, expectedLabels?: string[]) {
  fireEvent.mouseDown(screen.getByLabelText(field, { selector: 'input' }));
  const option = await screen.findByText(label, { selector: visibleOption });
  if (expectedLabels) {
    const menu = option.closest('.ant-select-dropdown')!;
    expect(Array.from(menu.querySelectorAll('.ant-select-item-option-content'), item => item.textContent)).toEqual(expectedLabels);
  }
  fireEvent.click(option);
}

it('keeps errors attached to their own rows when removing one of two splits', async () => {
  user();
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('8')),
  );
  renderForm('/inspections/create?poId=po');
  const first = await screen.findByLabelText('Thực nhận');
  await pickLot('lô a');
  await selectOption('Đơn vị', 'Viên');
  fireEvent.change(first, { target: { value: '8' } });
  fireEvent.click(screen.getByTitle('Tách dòng hàng'));
  const [, second] = screen.getAllByLabelText('Thực nhận');
  fireEvent.change(second, { target: { value: '4' } });
  fireEvent.click(screen.getByRole('button', { name: /Chốt kiểm/ }));
  expect(first).toHaveAccessibleDescription('Tổng nhận vượt số lượng đơn mua còn lại');
  expect(second).toHaveAccessibleDescription('Tổng nhận vượt số lượng đơn mua còn lại');

  fireEvent.click(within(first.closest('tr')!).getByTitle('Xóa dòng'));
  expect(screen.getByLabelText('Thực nhận')).toBe(second);
  await waitFor(() => expect(second).not.toHaveAttribute('aria-invalid'));
});

it('uses the reduced inspection options and clears the receiving bay when holding a line', async () => {
  user();
  let createBody: unknown;
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('19', [
      { _id: 'yard', code: 'YARD', locationType: 'RECEIVING' },
      { _id: 'yard-other', code: 'YARD-OTHER', locationType: 'RECEIVING' },
    ])),
    http.post('*/purchase-orders/po/inspections', async ({ request }) => {
      createBody = await request.json();
      return wrap({ id: 'inspection', version: 1, workflowStatus: 'DRAFT', resultRefs: [] });
    }),
  );
  renderForm('/inspections/create?poId=po');
  await pickLot('lô a');
  await selectOption('Đơn vị', 'Viên');
  fireEvent.change(await screen.findByLabelText('Thực nhận'), { target: { value: '5' } });
  await selectOption('Vị trí tiếp nhận', 'YARD-OTHER');
  await selectOption('Quyết định xử lý', 'Tạm giữ', ['Nhận hàng', 'Tạm giữ']);
  expect(screen.queryByRole('combobox', { name: 'Vị trí tiếp nhận' })).not.toBeInTheDocument();
  await selectOption('Quyết định xử lý', 'Nhận hàng');
  expect(screen.getByRole('combobox', { name: 'Vị trí tiếp nhận' }).closest('td')).toHaveTextContent('YARD');
  expect(screen.getByRole('combobox', { name: 'Vị trí tiếp nhận' }).closest('td')).not.toHaveTextContent('YARD-OTHER');
  await selectOption('Chất lượng', 'Cần xử lý', ['Đạt chuẩn', 'Cần xử lý']);
  expect(screen.getByRole('combobox', { name: 'Quyết định xử lý' }).closest('td')).toHaveTextContent('Tạm giữ');
  expect(screen.queryByRole('combobox', { name: 'Vị trí tiếp nhận' })).not.toBeInTheDocument();
  await selectOption('Quyết định xử lý', 'Tạm giữ', ['Tạm giữ']);
  await selectOption('Tình trạng bao bì', 'Thùng mở/rách', ['Thùng nguyên', 'Thùng mở/rách', 'Hàng lẻ']);
  fireEvent.change(screen.getByLabelText('Ghi chú dòng kiểm'), { target: { value: 'Rách miệng thùng' } });
  fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));
  await waitFor(() => expect(createBody).toMatchObject({ lines: [{
    enteredQty: '5', qualityCode: 'PENDING', ownershipDecision: 'CUSTODY', packagingCondition: 'OPENED',
    handlingNote: 'Rách miệng thùng',
  }] }));
  expect((createBody as { lines: unknown[] }).lines[0]).not.toHaveProperty('receivingLocationId');
});

it('preserves legacy draft values on save and requires a new decision before confirming', async () => {
  user();
  const updates: unknown[] = [];
  let confirmations = 0;
  const draft = {
    _id: 'legacy', documentNo: 'INS-LEGACY', version: 3, workflowStatus: 'DRAFT',
    capabilities: { edit: true, confirm: true },
    header: { warehouseId: 'wh', purchaseOrderId: 'po', arrivedAt: '2026-11-12T01:00:00.000Z' },
    items: [
      {
        _id: 'rejected', lineNo: 1, lotId: 'lot', enteredQty: '4', enteredUnit: 'Viên', qtyBase: '4', note: 'Đã giao lại',
        details: { poLineId: 'po-line', qualityCode: 'GOOD', ownershipDecision: 'REJECT', packagingCondition: 'TORN' },
      },
      {
        _id: 'held', lineNo: 2, lotId: 'lot', enteredQty: '4', enteredUnit: 'Viên', qtyBase: '4',
        details: { poLineId: 'po-line', qualityCode: 'DAMAGED', ownershipDecision: 'CUSTODY', packagingCondition: 'UNKNOWN' },
      },
    ],
  };
  server.use(
    http.get('*/goods-inspections/legacy', () => wrap(draft)),
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context()),
    http.put('*/goods-inspections/legacy', async ({ request }) => {
      updates.push(await request.json());
      return wrap({ id: 'legacy', version: 3, workflowStatus: 'DRAFT', resultRefs: [] });
    }),
    http.post('*/goods-inspections/legacy/confirm', () => {
      confirmations += 1;
      return wrap({ id: 'legacy', version: 4, workflowStatus: 'CONFIRMED', resultRefs: [] });
    }),
  );
  renderForm('/inspections/legacy');
  const decisions = await screen.findAllByRole('combobox', { name: 'Quyết định xử lý' });
  expect(decisions[0].closest('td')).toHaveTextContent('Từ chối');
  expect(decisions[0]).toBeEnabled();
  expect(screen.getAllByLabelText('Thực nhận')[0]).toBeEnabled();
  expect(screen.getAllByRole('combobox', { name: 'Đơn vị' })[0].closest('td')).toHaveTextContent('Viên');
  const packaging = screen.getAllByRole('combobox', { name: 'Tình trạng bao bì' });
  expect(packaging[0].closest('td')).toHaveTextContent('Rách vỡ bao bì');
  expect(packaging[1].closest('td')).toHaveTextContent('Chưa rõ');
  expect(screen.getAllByRole('combobox', { name: 'Chất lượng' })[1].closest('td')).toHaveTextContent('Hư hỏng - Lỗi');
  expect(screen.getByTitle('Chọn lại quyết định trước khi tách dòng')).toBeDisabled();
  expect(screen.getAllByText('Kho tạm giữ')).toHaveLength(1);
  expect(screen.getAllByLabelText('Ghi chú dòng kiểm')[0]).toHaveValue('Đã giao lại');
  fireEvent.change(screen.getAllByLabelText('Ghi chú dòng kiểm')[0], { target: { value: 'Ghi chú bổ sung' } });
  fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));
  await waitFor(() => expect(updates).toMatchObject([{ lines: [
    { qualityCode: 'GOOD', ownershipDecision: 'REJECT', packagingCondition: 'TORN', handlingNote: 'Ghi chú bổ sung' },
    { qualityCode: 'DAMAGED', ownershipDecision: 'CUSTODY', packagingCondition: 'UNKNOWN' },
  ] }]));
  const confirm = screen.getByRole('button', { name: /Chốt kiểm/ });
  await waitFor(() => expect(confirm).toBeEnabled());
  fireEvent.click(confirm);
  expect(await screen.findByText('Chọn lại quyết định xử lý cho dòng Từ chối.')).toBeInTheDocument();
  expect(updates).toHaveLength(1);
  expect(confirmations).toBe(0);
});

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
  await pickLot('lô a');
  await selectOption('Đơn vị', 'Viên');
  fireEvent.change(qtyInput, { target: { value: '16' } });
  fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));
  fireEvent.click(await screen.findByRole('button', { name: /Thử lại/ }));
  expect(await screen.findByText('/inspections/inspection')).toBeInTheDocument();
  expect(keys).toHaveLength(2);
  expect(keys[1]).toBe(keys[0]);
});

it('blocks a fractional carton count on save before the debounce fires', async () => {
  user();
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context()),
  );
  renderForm('/inspections/create?poId=po');
  const qtyInput = await screen.findByLabelText('Thực nhận');
  expect(qtyInput).toHaveValue('');
  await pickLot('lô a');
  expect(screen.getByLabelText('Đơn vị', { selector: 'input' }).closest('td')).toHaveTextContent('Thùng');
  await selectOption('Đơn vị', 'Viên');
  fireEvent.change(qtyInput, { target: { value: '16' } });
  await selectOption('Đơn vị', 'Thùng');
  // A valid count of 16 pieces converts to 4 cartons on the same line.
  expect(screen.getAllByLabelText('Thực nhận')).toHaveLength(1);
  expect(qtyInput).toHaveValue('4');
  const qtyCell = within(qtyInput.closest('td')!);
  fireEvent.change(qtyInput, { target: { value: '2.5' } });
  expect(qtyCell.queryByRole('button', { name: 'Giá trị không hợp lệ' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));
  expect(qtyCell.getByRole('button', { name: 'Giá trị không hợp lệ' })).toBeInTheDocument();
  expect(qtyInput).toHaveAccessibleDescription(/Số thùng phải là số nguyên/);
});

it('shows the detailed quantity error after leaving the quantity field and clears it after a valid edit', async () => {
  user();
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context()),
  );
  renderForm('/inspections/create?poId=po');
  const qtyInput = await screen.findByLabelText('Thực nhận');
  const qtyCell = within(qtyInput.closest('td')!);
  await pickLot('lô a');
  await selectOption('Đơn vị', 'Viên');
  expect(qtyInput).not.toHaveAttribute('aria-invalid');
  fireEvent.change(qtyInput, { target: { value: '3' } });
  expect(qtyInput).not.toHaveAttribute('aria-invalid');

  fireEvent.blur(qtyInput);
  expect(qtyInput).toHaveAttribute('aria-invalid', 'true');
  expect(qtyInput).toHaveAccessibleDescription(/Hàng nguyên thùng phải đủ số viên/);
  const warning = qtyCell.getByRole('button', { name: 'Giá trị không hợp lệ' });
  fireEvent.mouseEnter(warning);
  expect(await screen.findByRole('tooltip', {}, { timeout: 3000 })).toHaveTextContent(/Hàng nguyên thùng phải đủ số viên/);

  fireEvent.change(qtyInput, { target: { value: '4' } });
  expect(qtyInput).not.toHaveAttribute('aria-invalid');
  expect(qtyCell.queryByRole('button', { name: 'Giá trị không hợp lệ' })).not.toBeInTheDocument();

  fireEvent.change(qtyInput, { target: { value: '' } });
  expect(qtyInput).not.toHaveAttribute('aria-invalid');
  fireEvent.blur(qtyInput);
  expect(qtyInput).toHaveAttribute('aria-invalid', 'true');
  expect(qtyInput).toHaveAccessibleDescription(/Nhập số lớn hơn 0/);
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
  expect(await screen.findByDisplayValue('3')).toBeEnabled();
  expect(screen.getByRole('combobox', { name: 'Đơn vị' })).toBeEnabled();
  expect(screen.getByRole('combobox', { name: 'Đơn vị' }).closest('td')).toHaveTextContent('Thùng');
  expect(screen.getByDisplayValue('Tài xế B')).toBeInTheDocument();
  expect(screen.getByDisplayValue('0901234567')).toBeInTheDocument();
  const save = screen.getByRole('button', { name: /Lưu nháp/ });
  await waitFor(() => expect(save).toBeEnabled());
  fireEvent.click(save);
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
  expect(screen.getAllByText(/Gạch A, Lô TA2311/).length).toBeGreaterThanOrEqual(1);
  expect(screen.getAllByText(/Gạch A, Lô TB2311/).length).toBeGreaterThanOrEqual(1);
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
      quantities: [{ lineId: 'po-line', orderedQtyBase: '40', receivedQtyBase: '24', outstandingQtyBase: '16', acceptanceHeadroomQtyBase: '16' }],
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

  expect(screen.getByRole('columnheader', { name: 'Thực nhận / Còn nhận' })).toBeInTheDocument();
  expect(screen.queryByRole('columnheader', { name: 'Đối chiếu PO' })).not.toBeInTheDocument();
  expect(screen.getByText('0 Viên / 16 Viên')).toBeInTheDocument();
  expect(screen.getByText('Đặt 40 Viên · Đã nhập 24 Viên')).toBeInTheDocument();

  await pickLot('lô a');
  await selectOption('Đơn vị', 'Viên');
  fireEvent.change(qtyInput, { target: { value: '12' } });
  expect(screen.getByText('12 Viên / 16 Viên')).toBeInTheDocument();
  fireEvent.click(screen.getByTitle('Tách dòng hàng'));
  expect(screen.getByText('12 Viên / 16 Viên')).toBeInTheDocument();
  expect(screen.getByText('Gộp với dòng 1')).toBeInTheDocument();
});

it('compares counts with the quantity left after other draft receipts and flags the excess', async () => {
  user();
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'PARTIAL' })),
    http.get('*/purchase-orders/po/inspection-context', () => wrap({
      purchaseOrder: { _id: 'po', version: 5, items: [{ _id: 'po-line', productId: 'product', baseUnitsPerUnit: '4', enteredUnit: 'BOX', packagingSnapshot: { packageUnit: 'Thùng', baseUnitsPerPackage: '8' } }] },
      quantities: [{
        lineId: 'po-line', orderedQtyBase: '100', receivedQtyBase: '20', outstandingQtyBase: '80',
        openDraftCommitmentQtyBase: '50', acceptanceHeadroomQtyBase: '30',
      }],
      locations: [{ _id: 'yard', code: 'YARD', locationType: 'RECEIVING' }],
      batches: [{ id: 'lot', productId: 'product', manufacturerLot: 'Lô A', piecesPerCarton: 4 }],
      products: [{ id: 'product', baseUnit: 'Viên', lengthMm: '600', widthMm: '600' }], cartonUnits: ['Thùng'],
    })),
  );
  renderForm('/inspections/create?poId=po');

  const qtyInput = await screen.findByLabelText('Thực nhận');
  expect(screen.getByText('Đặt 12 Thùng + 4 Viên · Đã nhập 2 Thùng + 4 Viên · Nháp 6 Thùng + 2 Viên')).toBeInTheDocument();
  await pickLot('lô a');
  await selectOption('Đơn vị', 'Viên');
  fireEvent.change(qtyInput, { target: { value: '60' } });
  expect(screen.getByText('7 Thùng + 4 Viên / 3 Thùng + 6 Viên')).toBeInTheDocument();
  expect(screen.getByText('Vượt 3 Thùng + 6 Viên')).toBeInTheDocument();
  fireEvent.change(qtyInput, { target: { value: '30' } });
  expect(screen.getByText('3 Thùng + 6 Viên / 3 Thùng + 6 Viên')).toBeInTheDocument();
  expect(screen.queryByText(/^Vượt/)).not.toBeInTheDocument();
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
  await pickLot('lô a');
  fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));
  expect(await screen.findByText(/Nhập số lớn hơn 0/)).toBeInTheDocument();
});

it('reports only the missing lot when saving a line without a lot', async () => {
  user();
  let createBody: unknown;
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('10')),
    http.post('*/purchase-orders/po/inspections', async ({ request }) => {
      createBody = await request.json();
      return wrap({ id: 'inspection', version: 1, workflowStatus: 'DRAFT', resultRefs: [] });
    }),
  );
  renderForm('/inspections/create?poId=po');

  const qtyInput = await screen.findByLabelText('Thực nhận');
  fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));
  expect(await screen.findByRole('button', { name: /Chọn số lô/ })).toHaveAccessibleDescription('Chưa chọn lô');
  expect(qtyInput).not.toHaveAttribute('aria-invalid');
  expect(screen.queryByText(/Nhập số lớn hơn 0/)).not.toBeInTheDocument();
  expect(createBody).toBeUndefined();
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
  await pickLot('lô a');
  fireEvent.change(qtyInput, { target: { value: '1' } });
  const splitButton = screen.getByTitle('Tách dòng hàng');
  expect(splitButton).toBeEnabled();
  fireEvent.click(splitButton);

  const qtyInputs = screen.getAllByLabelText('Thực nhận');
  expect(qtyInputs).toHaveLength(2);
  expect(qtyInputs[0]).toHaveValue('1');
  expect(qtyInputs[1]).toHaveValue('');
});

it('blocks confirming loose goods in cartons with inline unit error and confirms once switched to base unit', async () => {
  user();
  let saved: { lines: unknown[] } | undefined;
  let confirmBody: unknown;
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('10')),
    http.post('*/purchase-orders/po/inspections', async ({ request }) => {
      saved = await request.json() as { lines: unknown[] };
      return wrap({ id: 'saved', version: 1, workflowStatus: 'DRAFT', resultRefs: [] });
    }),
    http.get('*/goods-inspections/saved', () => wrap({
      _id: 'saved', version: 1, header: { warehouseId: 'wh', purchaseOrderId: 'po' },
      items: [{ _id: 'saved-line', lineNo: 1, enteredQty: '3', enteredUnit: 'Viên', qtyBase: '3', lotId: 'lot' }],
    })),
    http.post('*/goods-inspections/saved/confirm', async ({ request }) => {
      confirmBody = await request.json();
      return wrap({
        id: 'saved', version: 2, workflowStatus: 'CONFIRMED',
        resultRefs: [{ documentType: 'goods_receipts', documentId: 'receipt-loose' }],
      });
    }),
  );
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/inspections/create?poId=po']}>
        <Routes>
          <Route path="/inspections/create" element={<InspectionFormPage />} />
          <Route path="/receipts/:id" element={<Destination />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
  const qtyInput = await screen.findByLabelText('Thực nhận');
  await pickLot('lô a');
  const unitSelect = screen.getByRole('combobox', { name: 'Đơn vị' });
  expect(unitSelect.closest('td')).toHaveTextContent('Thùng');
  fireEvent.change(qtyInput, { target: { value: '1' } });
  await selectOption('Tình trạng bao bì', 'Hàng lẻ');
  expect(unitSelect).toHaveAttribute('aria-invalid', 'true');
  expect(unitSelect).toHaveAccessibleDescription('Hàng lẻ phải nhập theo đơn vị gốc (Viên)');
  expect(within(unitSelect.closest('td')!).getByRole('alert')).toHaveTextContent('Hàng lẻ phải nhập theo đơn vị gốc (Viên)');
  expect(qtyInput).not.toHaveAttribute('aria-invalid');

  fireEvent.click(screen.getByRole('button', { name: /Chốt kiểm/ }));
  expect(saved).toBeUndefined();
  expect(confirmBody).toBeUndefined();

  await selectOption('Đơn vị', 'Viên');
  expect(unitSelect).not.toHaveAttribute('aria-invalid');
  expect(screen.queryByText('Hàng lẻ phải nhập theo đơn vị gốc (Viên)')).not.toBeInTheDocument();
  expect(qtyInput).toHaveValue('4');
  fireEvent.change(qtyInput, { target: { value: '3' } });
  fireEvent.click(screen.getByRole('button', { name: /Chốt kiểm/ }));
  await waitFor(() => expect(saved?.lines).toEqual([
    expect.objectContaining({ enteredQty: '3', enteredUnit: 'Viên', packagingCondition: 'LOOSE' }),
  ]));
  await waitFor(() => expect(confirmBody).toMatchObject({
    expectedVersion: 1,
    expectedPoVersion: 5,
    destinations: [{ inspectionItemId: 'saved-line', locationId: 'yard' }],
  }));
  expect(await screen.findByText('/receipts/receipt-loose?kind=PURCHASE')).toBeInTheDocument();
});

it('blocks confirming a legacy draft with loose cartons and blocks loose cartons during correction', async () => {
  user();
  let updates = 0;
  let confirmations = 0;
  server.use(
    http.get('*/goods-inspections/legacy-loose', () => wrap({
      _id: 'legacy-loose', documentNo: 'GIN-LOOSE', version: 2, workflowStatus: 'DRAFT',
      capabilities: { edit: true, confirm: true },
      header: { warehouseId: 'wh', purchaseOrderId: 'po', arrivedAt: '2026-11-12T01:00:00.000Z' },
      items: [{
        _id: 'l1', lineNo: 1, lotId: 'lot', enteredQty: '1', enteredUnit: 'Thùng', baseUnitSnapshot: 'Viên', qtyBase: '4',
        details: { poLineId: 'po-line', qualityCode: 'GOOD', ownershipDecision: 'ACCEPT', packagingCondition: 'LOOSE', receivingLocationId: 'yard' },
      }],
    })),
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('16')),
    http.put('*/goods-inspections/legacy-loose', () => {
      updates += 1;
      return wrap({ id: 'legacy-loose', version: 3, workflowStatus: 'DRAFT', resultRefs: [] });
    }),
    http.post('*/goods-inspections/legacy-loose/confirm', () => {
      confirmations += 1;
      return wrap({ id: 'legacy-loose', version: 4, workflowStatus: 'CONFIRMED', resultRefs: [] });
    }),
  );

  renderForm('/inspections/legacy-loose');
  const legacyUnit = await screen.findByRole('combobox', { name: 'Đơn vị' });
  await waitFor(() => expect(legacyUnit).toHaveAttribute('aria-invalid', 'true'));
  expect(within(legacyUnit.closest('td')!).getByRole('alert')).toHaveTextContent('Hàng lẻ phải nhập theo đơn vị gốc (Viên)');
  fireEvent.click(screen.getByRole('button', { name: /Chốt kiểm/ }));
  expect(updates).toBe(0);
  expect(confirmations).toBe(0);

  cleanup();
  server.use(
    http.get('*/goods-inspections/confirmed-loose', () => wrap({
      _id: 'confirmed-loose', documentNo: 'GIN-CONF-LOOSE', version: 4, workflowStatus: 'CONFIRMED',
      capabilities: { correct: true },
      header: { warehouseId: 'wh', purchaseOrderId: 'po', arrivedAt: '2026-11-12T01:00:00.000Z' },
      items: [{
        _id: 'c1', lineNo: 1, lotId: 'lot', enteredQty: '1', enteredUnit: 'Thùng', baseUnitSnapshot: 'Viên', qtyBase: '4',
        details: { poLineId: 'po-line', qualityCode: 'GOOD', ownershipDecision: 'ACCEPT', packagingCondition: 'SEALED', receivingLocationId: 'yard' },
      }],
    })),
    http.get('*/purchase-documents/confirmed-loose/evidence', () => wrap({ items: [] })),
    http.get('*/goods-inspections/confirmed-loose/correction-preflight', () => wrap({
      eligible: true, inspectionVersion: 4, blockers: [],
    })),
  );

  renderForm('/inspections/confirmed-loose');
  fireEvent.click(await screen.findByRole('button', { name: /Sửa kết quả kiểm/ }));
  expect(await screen.findByLabelText('Thực nhận')).toBeEnabled();
  await selectOption('Tình trạng bao bì', 'Hàng lẻ');
  const correctionUnit = screen.getByRole('combobox', { name: 'Đơn vị' });
  expect(correctionUnit).toHaveAttribute('aria-invalid', 'true');
  expect(within(correctionUnit.closest('td')!).getByRole('alert')).toHaveTextContent('Hàng lẻ phải nhập theo đơn vị gốc (Viên)');
  fireEvent.click(screen.getByRole('button', { name: /Xác nhận sửa kết quả/ }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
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

it('creates a lot in the picker when the printed lot number is new, reloads the context and selects it', async () => {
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

  const { dialog, lotNo } = await openLotPicker();
  fireEvent.change(lotNo, { target: { value: '  L-NEW ' } });
  // No lot of this product matches, so the lot fields open right below with the newest carton spec prefilled.
  expect(within(dialog).queryByRole('button', { name: /Chọn lô này/ })).not.toBeInTheDocument();
  expect(await within(dialog).findByLabelText('Dài (m)')).toHaveValue('0.62');
  fireEvent.change(within(dialog).getByLabelText('Viên / thùng'), { target: { value: '6' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /^Lưu/ }));
  // Tone and calibre are required for a verified lot.
  expect(await within(dialog).findAllByRole('alert')).not.toHaveLength(0);
  expect(created).toBeUndefined();
  fireEvent.change(within(dialog).getByLabelText('Tông màu'), { target: { value: ' B08 ' } });
  fireEvent.change(within(dialog).getByLabelText('Cỡ gạch (Calibre)'), { target: { value: 'C2' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /^Lưu/ }));

  await waitFor(() => expect(created).toEqual({
    productId: 'product', manufacturerLot: 'L-NEW', identificationStatus: 'VERIFIED', tone: 'B08', calibre: 'C2', piecesPerCarton: 6,
    cartonLengthMm: '620', cartonWidthMm: '620', cartonHeightMm: '90',
  }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(await screen.findByRole('button', { name: /L-NEW/ })).toBeInTheDocument();
  expect(screen.getByLabelText('Thực nhận')).toBeEnabled();
  expect(screen.getByRole('combobox', { name: 'Đơn vị' })).toBeEnabled();
  expect(screen.getByRole('combobox', { name: 'Đơn vị' }).closest('td')).toHaveTextContent('Thùng');
});

it('matches an existing lot ignoring case and extra spaces, shows its spec and selects it', async () => {
  user();
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => wrap({
      purchaseOrder: { _id: 'po', version: 5, items: [{ _id: 'po-line', productId: 'product', baseUnitsPerUnit: '4', enteredUnit: 'BOX' }] },
      quantities: [{ lineId: 'po-line', acceptanceHeadroomQtyBase: '10' }],
      locations: [{ _id: 'yard', code: 'YARD', locationType: 'RECEIVING' }],
      batches: [
        { id: 'lot', productId: 'product', manufacturerLot: 'AB  12', tone: 'B08', calibre: 'C2', piecesPerCarton: 4 },
        { id: 'other-product-lot', productId: 'other', manufacturerLot: 'XY 9', tone: 'Z1', calibre: 'C9', piecesPerCarton: 9 },
      ],
      products: [{ id: 'product', baseUnit: 'Viên', lengthMm: '600', widthMm: '600' }], cartonUnits: ['Thùng'],
    })),
  );
  renderForm('/inspections/create?poId=po');

  const { dialog, lotNo } = await openLotPicker();
  fireEvent.change(lotNo, { target: { value: ' ab 12 ' } });
  expect(await within(dialog).findByText('B08')).toBeInTheDocument();
  expect(within(dialog).getByText('C2')).toBeInTheDocument();
  expect(within(dialog).getByText(/4/)).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: /Chọn lô này/ }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  const selectedButton = screen.getByRole('button', { name: /AB\s+12/ });
  expect(selectedButton).toBeInTheDocument();

  // A lot of another product on the PO never matches this line.
  fireEvent.click(selectedButton);
  const reopenedDialog = await screen.findByRole('dialog');
  const reopenedLotNo = within(reopenedDialog).getByRole('textbox', { name: 'Số lô in trên thùng' });
  fireEvent.change(reopenedLotNo, { target: { value: 'xy 9' } });
  await waitFor(() => expect(within(reopenedDialog).queryByRole('button', { name: /Chọn lô này/ })).not.toBeInTheDocument());
});

it('does not choose the only lot of a product until the worker confirms it', async () => {
  user();
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('10')),
  );
  renderForm('/inspections/create?poId=po');
  const button = (await screen.findAllByRole('button', { name: /Chọn số lô/ }))[0];
  expect(button).not.toHaveTextContent('Lô A');
});

it('shows the server message when the new lot already exists and keeps the picker open', async () => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', permissions: [
    'goods_receipt_inspection:create', 'goods_receipt_inspection:update', 'product_lot:create',
  ] }));
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('10')),
    http.post('*/lots', () => HttpResponse.json(
      { success: false, message: 'Lô nhà máy này đã tồn tại cho sản phẩm' }, { status: 409 },
    )),
  );
  renderForm('/inspections/create?poId=po');
  const { dialog, lotNo } = await openLotPicker();
  fireEvent.change(lotNo, { target: { value: 'L-UNKNOWN' } });
  fireEvent.change(await within(dialog).findByLabelText('Tông màu'), { target: { value: 'B08' } });
  fireEvent.change(within(dialog).getByLabelText('Cỡ gạch (Calibre)'), { target: { value: 'C2' } });
  fireEvent.change(within(dialog).getByLabelText('Viên / thùng'), { target: { value: '4' } });
  fireEvent.change(within(dialog).getByLabelText('Dài (m)'), { target: { value: '0.62' } });
  fireEvent.change(within(dialog).getByLabelText('Rộng (m)'), { target: { value: '0.62' } });
  fireEvent.change(within(dialog).getByLabelText('Cao (m)'), { target: { value: '0.09' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /^Lưu/ }));
  expect(await screen.findByText(/Lô nhà máy này đã tồn tại/)).toBeInTheDocument();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

it('offers no lot creation without product_lot:create', async () => {
  user();
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('10')),
  );
  renderForm('/inspections/create?poId=po');
  const { dialog, lotNo } = await openLotPicker();
  fireEvent.change(lotNo, { target: { value: 'L-UNKNOWN' } });
  await waitFor(() => expect(within(dialog).queryByLabelText('Tông màu')).not.toBeInTheDocument());
  expect(within(dialog).queryByRole('button', { name: /^Lưu/ })).not.toBeInTheDocument();
  fireEvent.change(lotNo, { target: { value: 'lô a' } });
  expect(await within(dialog).findByRole('button', { name: /Chọn lô này/ })).toBeInTheDocument();
});

it('shows correction blockers with document links and locks submit when preflight is blocked', async () => {
  user();
  server.use(
    http.get('*/goods-inspections/confirmed', () => wrap({
      _id: 'confirmed', documentNo: 'GIN-CONFIRMED', version: 8, workflowStatus: 'CONFIRMED',
      capabilities: { correct: true },
      header: { warehouseId: 'wh', purchaseOrderId: 'po', arrivedAt: '2026-11-12T01:00:00.000Z' },
      items: [{
        _id: 'item-1', lineNo: 1, lotId: 'lot', enteredQty: '2', enteredUnit: 'Thùng', baseUnitSnapshot: 'Viên', qtyBase: '8',
        details: { poLineId: 'po-line', qualityCode: 'GOOD', ownershipDecision: 'ACCEPT', packagingCondition: 'SEALED', receivingLocationId: 'yard' },
      }],
    })),
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'PARTIAL' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('16')),
    http.get('*/purchase-documents/confirmed/evidence', () => wrap({ items: [] })),
    http.get('*/goods-inspections/confirmed/correction-preflight', () => wrap({
      eligible: false,
      inspectionVersion: 8,
      blockers: [
        { documentType: 'goods_receipts', documentId: 'gr-1', documentNo: 'PNK-01', workflowStatus: 'POSTED', action: 'REVERSE_RECEIPT', message: 'Đảo phiếu nhập PNK-01' },
        { documentType: 'custody_receipts', documentId: 'cr-1', documentNo: 'CRCV-01', workflowStatus: 'DRAFT', action: 'CANCEL_CUSTODY', message: 'Hủy phiếu giữ hộ CRCV-01' },
      ],
    })),
  );

  renderForm('/inspections/confirmed');
  fireEvent.click(await screen.findByRole('button', { name: /Sửa kết quả kiểm/ }));

  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByRole('link', { name: 'PNK-01' })).toHaveAttribute('href', '/receipts/gr-1?kind=PURCHASE');
  expect(within(dialog).getByRole('link', { name: 'CRCV-01' })).toHaveAttribute('href', '/custody-receipts/cr-1');
  expect(within(dialog).getByText('Đảo phiếu nhập PNK-01')).toBeInTheDocument();
  expect(within(dialog).getByText('Hủy phiếu giữ hộ CRCV-01')).toBeInTheDocument();
  expect(screen.queryByLabelText('Thực nhận')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Xác nhận sửa kết quả/ })).not.toBeInTheDocument();
});

it('marks a replaced inspection and links to its replacement', async () => {
  user();
  server.use(
    http.get('*/goods-inspections/confirmed', () => wrap({
      _id: 'confirmed', documentNo: 'GIN-CONFIRMED', version: 9, workflowStatus: 'CONFIRMED',
      capabilities: { correct: false },
      replacedBy: { _id: 'replacement', documentNo: 'GIN-NEW', workflowStatus: 'DRAFT' },
      header: { warehouseId: 'wh', purchaseOrderId: 'po', arrivedAt: '2026-11-12T01:00:00.000Z' },
      items: [],
    })),
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'PARTIAL' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('16')),
    http.get('*/purchase-documents/confirmed/evidence', () => wrap({ items: [] })),
  );

  renderForm('/inspections/confirmed');
  expect(await screen.findByText(/đã được thay bằng phiếu GIN-NEW \(đang nháp\)/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Xem phiếu thay thế' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Sửa kết quả kiểm/ })).not.toBeInTheDocument();
});

it('requires resolving a legacy rejected line before submitting a correction without evidence', async () => {
  user();
  let correctionBody: unknown;
  server.use(
    http.get('*/goods-inspections/confirmed', () => wrap({
      _id: 'confirmed', documentNo: 'GIN-CONFIRMED', version: 8, workflowStatus: 'CONFIRMED',
      capabilities: { correct: true },
      header: { warehouseId: 'wh', purchaseOrderId: 'po', arrivedAt: '2026-11-12T01:00:00.000Z' },
      items: [{
        _id: 'item-1', lineNo: 1, lotId: 'lot', enteredQty: '2', enteredUnit: 'Thùng', baseUnitSnapshot: 'Viên', qtyBase: '8',
        details: { poLineId: 'po-line', qualityCode: 'GOOD', ownershipDecision: 'REJECT', packagingCondition: 'SEALED' },
      }],
    })),
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('16')),
    http.get('*/purchase-documents/confirmed/evidence', () => wrap({ items: [] })),
    http.get('*/goods-inspections/confirmed/correction-preflight', () => wrap({
      eligible: true,
      inspectionVersion: 8,
      blockers: [],
    })),
    http.post('*/goods-inspections/confirmed/corrections', async ({ request }) => {
      correctionBody = await request.json();
      return wrap({ id: 'new-ins', version: 1, workflowStatus: 'DRAFT', resultRefs: [] });
    }),
  );

  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/inspections/confirmed']}>
        <Routes>
          <Route path="/inspections/new-ins" element={<Destination />} />
          <Route path="/inspections/:id" element={<InspectionFormPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

  fireEvent.click(await screen.findByRole('button', { name: /Sửa kết quả kiểm/ }));

  const qtyInput = await screen.findByLabelText('Thực nhận');
  expect(qtyInput).toBeEnabled();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  fireEvent.change(qtyInput, { target: { value: '3' } });
  fireEvent.click(screen.getByRole('button', { name: /Xác nhận sửa kết quả/ }));
  expect(await screen.findByText('Chọn lại quyết định xử lý cho dòng Từ chối.')).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  await selectOption('Quyết định xử lý', 'Nhận hàng', ['Nhận hàng', 'Tạm giữ']);
  expect(screen.queryByText('Chọn lại quyết định xử lý cho dòng Từ chối.')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Xác nhận sửa kết quả/ }));

  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByText('Tệp đính kèm (tùy chọn)')).toBeInTheDocument();
  fireEvent.change(within(dialog).getByLabelText(/Lý do sửa kết quả kiểm/), { target: { value: 'Đếm lại đủ 3 thùng' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /Xác nhận/ }));

  expect(await screen.findByText('/inspections/new-ins')).toBeInTheDocument();
  expect(correctionBody).toMatchObject({
    expectedVersion: 8,
    expectedPoVersion: 5,
    reason: 'Đếm lại đủ 3 thùng',
    operationKey: expect.any(String),
    lines: [{
      poLineId: 'po-line',
      lotId: 'lot',
      enteredQty: '3',
      enteredUnit: 'Thùng',
      qualityCode: 'GOOD',
      ownershipDecision: 'ACCEPT',
      packagingCondition: 'SEALED',
      receivingLocationId: 'yard',
    }],
  });
  expect(correctionBody).not.toHaveProperty('evidenceIds');
  expect((correctionBody as { lines: Array<Record<string, unknown>> }).lines[0]).not.toHaveProperty('id');
});

it('displays blockers returned mid-flight by POST /corrections inside dialog and preserves operationKey on uncertain 5xx retry', async () => {
  user();
  const keys: string[] = [];
  let mode: 'blocked' | '503' | 'ok' = 'blocked';
  server.use(
    http.get('*/goods-inspections/confirmed', () => wrap({
      _id: 'confirmed', documentNo: 'GIN-CONFIRMED', version: 8, workflowStatus: 'CONFIRMED',
      capabilities: { correct: true },
      header: { warehouseId: 'wh', purchaseOrderId: 'po', arrivedAt: '2026-11-12T01:00:00.000Z' },
      items: [{
        _id: 'item-1', lineNo: 1, lotId: 'lot', enteredQty: '2', enteredUnit: 'Thùng', baseUnitSnapshot: 'Viên', qtyBase: '8',
        details: { poLineId: 'po-line', qualityCode: 'GOOD', ownershipDecision: 'ACCEPT', packagingCondition: 'SEALED', receivingLocationId: 'yard' },
      }],
    })),
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('16')),
    http.get('*/purchase-documents/confirmed/evidence', () => wrap({ items: [] })),
    http.get('*/goods-inspections/confirmed/correction-preflight', () => wrap({
      eligible: true,
      inspectionVersion: 8,
      blockers: [],
    })),
    http.post('*/goods-inspections/confirmed/corrections', async ({ request }) => {
      const body = await request.json() as { operationKey: string };
      keys.push(body.operationKey);
      if (mode === 'blocked') {
        return HttpResponse.json({
          success: false,
          message: 'Cần xử lý 1 chứng từ trước khi sửa kết quả kiểm',
          fieldErrors: [{
            documentType: 'goods_receipts', documentId: 'gr-2', documentNo: 'PNK-02',
            workflowStatus: 'DRAFT', action: 'CANCEL_RECEIPT', message: 'Hủy phiếu nhập PNK-02',
          }],
        }, { status: 400 });
      }
      if (mode === '503') {
        mode = 'ok';
        return HttpResponse.json({ message: 'Unavailable' }, { status: 503 });
      }
      return wrap({ id: 'new-ins-2', version: 1, workflowStatus: 'DRAFT', resultRefs: [] });
    }),
  );

  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/inspections/confirmed']}>
        <Routes>
          <Route path="/inspections/new-ins-2" element={<Destination />} />
          <Route path="/inspections/:id" element={<InspectionFormPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

  fireEvent.click(await screen.findByRole('button', { name: /Sửa kết quả kiểm/ }));
  expect(await screen.findByLabelText('Thực nhận')).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: /Xác nhận sửa kết quả/ }));

  let dialog = await screen.findByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText(/Lý do sửa kết quả kiểm/), { target: { value: 'Sửa lại số lượng' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /Xác nhận/ }));

  expect(await within(dialog).findByRole('link', { name: 'PNK-02' })).toBeInTheDocument();
  expect(within(dialog).getByRole('button', { name: /Xác nhận/ })).toBeDisabled();

  mode = '503';
  fireEvent.click(within(dialog).getByRole('button', { name: /Đóng/ }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

  fireEvent.click(screen.getByRole('button', { name: /Xác nhận sửa kết quả/ }));
  dialog = await screen.findByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText(/Lý do sửa kết quả kiểm/), { target: { value: 'Sửa lại số lượng' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /Xác nhận/ }));

  const retryBtn = await within(dialog).findByRole('button', { name: /Thử lại/ });
  fireEvent.click(retryBtn);
  expect(await screen.findByText('/inspections/new-ins-2')).toBeInTheDocument();
  expect(keys).toHaveLength(3);
  expect(keys[2]).toBe(keys[1]);
});

it('shows the exact previous inspection document code on the replacement banner', async () => {
  user();
  server.use(
    http.get('*/goods-inspections/replacement', () => wrap({
      _id: 'replacement', documentNo: 'GIN-NEW', version: 1, workflowStatus: 'DRAFT',
      header: {
        warehouseId: 'wh', purchaseOrderId: 'po', arrivedAt: '2026-11-12T01:00:00.000Z',
        previousInspectionId: 'old-ins', correctionReason: 'Nhập nhầm số thùng',
      },
      items: [],
    })),
    http.get('*/goods-inspections/old-ins', () => wrap({
      _id: 'old-ins', documentNo: 'GIN-OLD-007', version: 8, workflowStatus: 'CONFIRMED',
      header: { warehouseId: 'wh', purchaseOrderId: 'po', arrivedAt: '2026-11-12T01:00:00.000Z' },
      items: [],
    })),
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'PARTIAL' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('16')),
    http.get('*/purchase-documents/replacement/evidence', () => wrap({ items: [] })),
    http.get('*/purchase-documents/old-ins/evidence', () => wrap({ items: [] })),
  );

  renderForm('/inspections/replacement');
  expect(await screen.findByText(/Phiếu kiểm thay thế cho phiếu GIN-OLD-007/)).toBeInTheDocument();
  expect(screen.getByText(/Lý do: Nhập nhầm số thùng/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Xem phiếu trước' })).toBeInTheDocument();
});

it('displays consistent read-only labels for PENDING and OPENED and hides custody tag on legacy REJECT lines', async () => {
  user();
  server.use(
    http.get('*/goods-inspections/confirmed-labels', () => wrap({
      _id: 'confirmed-labels', documentNo: 'GIN-LABELS', version: 2, workflowStatus: 'CONFIRMED',
      header: { warehouseId: 'wh', purchaseOrderId: 'po', arrivedAt: '2026-11-12T01:00:00.000Z' },
      items: [
        {
          _id: 'i1', lineNo: 1, lotId: 'lot', enteredQty: '4', enteredUnit: 'Viên', qtyBase: '4',
          details: { poLineId: 'po-line', qualityCode: 'PENDING', ownershipDecision: 'CUSTODY', packagingCondition: 'OPENED' },
        },
        {
          _id: 'i2', lineNo: 2, lotId: 'lot', enteredQty: '4', enteredUnit: 'Viên', qtyBase: '4',
          details: { poLineId: 'po-line', qualityCode: 'GOOD', ownershipDecision: 'REJECT', packagingCondition: 'LOOSE' },
        },
      ],
    })),
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'PARTIAL' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('16')),
  );

  renderForm('/inspections/confirmed-labels');
  expect(await screen.findByText('Cần xử lý')).toBeInTheDocument();
  expect(await screen.findByText('Thùng mở/rách')).toBeInTheDocument();
  expect(screen.getByText('Hàng lẻ')).toBeInTheDocument();
  expect(screen.queryByText('Chờ kiểm tra')).not.toBeInTheDocument();
  expect(screen.queryByText('Đã mở thùng')).not.toBeInTheDocument();
  expect(screen.getAllByText('Kho tạm giữ')).toHaveLength(1);
});

it('applies reduced options on draft edit, blocks non-GOOD REJECT on draft save, and keeps received PO progress for read-only draft viewers', async () => {
  user();
  let updateBody: unknown;
  server.use(
    http.get('*/goods-inspections/draft-edit', () => wrap({
      _id: 'draft-edit', documentNo: 'GIN-DRAFT-EDIT', version: 2, workflowStatus: 'DRAFT',
      capabilities: { edit: true, confirm: true },
      header: { warehouseId: 'wh', purchaseOrderId: 'po', arrivedAt: '2026-11-12T01:00:00.000Z' },
      items: [{
        _id: 'd1', lineNo: 1, lotId: 'lot', enteredQty: '4', enteredUnit: 'Viên', qtyBase: '4',
        details: { poLineId: 'po-line', qualityCode: 'DAMAGED', ownershipDecision: 'REJECT', packagingCondition: 'SEALED' },
      }],
    })),
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => wrap({
      purchaseOrder: { _id: 'po', version: 5, items: [{ _id: 'po-line', productId: 'product', baseUnitsPerUnit: '4', enteredUnit: 'BOX' }] },
      quantities: [{ lineId: 'po-line', orderedQtyBase: '40', receivedQtyBase: '24', outstandingQtyBase: '16', acceptanceHeadroomQtyBase: '16' }],
      locations: [{ _id: 'yard', code: 'YARD', locationType: 'RECEIVING' }],
      batches: [{ id: 'lot', productId: 'product', manufacturerLot: 'Lô A', piecesPerCarton: 4 }],
      products: [{ id: 'product', baseUnit: 'Viên', lengthMm: '600', widthMm: '600' }], cartonUnits: ['Thùng'],
    })),
    http.put('*/goods-inspections/draft-edit', async ({ request }) => {
      updateBody = await request.json();
      return wrap({ id: 'draft-edit', version: 3, workflowStatus: 'DRAFT', resultRefs: [] });
    }),
  );

  renderForm('/inspections/draft-edit');
  expect(await screen.findByDisplayValue('4')).toBeInTheDocument();
  const saveDraft = screen.getByRole('button', { name: /Lưu nháp/ });
  await waitFor(() => expect(saveDraft).toBeEnabled());
  fireEvent.click(saveDraft);
  expect(await screen.findByText('Hàng chưa đạt phải chọn Tạm giữ.')).toBeInTheDocument();
  expect(updateBody).toBeUndefined();

  await selectOption('Chất lượng', 'Cần xử lý', ['Đạt chuẩn', 'Cần xử lý']);
  expect(screen.queryByText('Hàng chưa đạt phải chọn Tạm giữ.')).not.toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Quyết định xử lý' }).closest('td')).toHaveTextContent('Tạm giữ');
  await selectOption('Tình trạng bao bì', 'Thùng mở/rách', ['Thùng nguyên', 'Thùng mở/rách', 'Hàng lẻ']);
  fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));

  await waitFor(() => expect(updateBody).toMatchObject({
    lines: [{ id: 'd1', qualityCode: 'PENDING', ownershipDecision: 'CUSTODY', packagingCondition: 'OPENED' }],
  }));
  expect((updateBody as { lines: unknown[] }).lines[0]).not.toHaveProperty('receivingLocationId');

  cleanup();
  server.use(
    http.get('*/goods-inspections/draft-readonly', () => wrap({
      _id: 'draft-readonly', documentNo: 'GIN-DRAFT-RO', version: 2, workflowStatus: 'DRAFT',
      capabilities: { edit: false, confirm: false },
      header: { warehouseId: 'wh', purchaseOrderId: 'po', arrivedAt: '2026-11-12T01:00:00.000Z' },
      items: [
        {
          _id: 'r1', lineNo: 1, lotId: 'lot', enteredQty: '8', enteredUnit: 'Viên', qtyBase: '8',
          details: { poLineId: 'po-line', qualityCode: 'GOOD', ownershipDecision: 'ACCEPT', packagingCondition: 'SEALED', receivingLocationId: 'yard' },
        },
        {
          _id: 'r2', lineNo: 2, lotId: 'lot', enteredQty: '4', enteredUnit: 'Viên', qtyBase: '4',
          details: { poLineId: 'po-line', qualityCode: 'PENDING', ownershipDecision: 'CUSTODY', packagingCondition: 'OPENED' },
        },
      ],
    })),
  );

  renderForm('/inspections/draft-readonly');
  expect(await screen.findByText('8 Viên / 16 Viên')).toBeInTheDocument();
  expect(screen.getByText('Đặt 40 Viên · Đã nhập 24 Viên')).toBeInTheDocument();
  expect(screen.getByText('Cần xử lý')).toBeInTheDocument();
  expect(screen.getByText('Thùng mở/rách')).toBeInTheDocument();
});

it('uses the reduced quality, packaging and custody options when correcting a confirmed inspection', async () => {
  user();
  let correctionBody: unknown;
  server.use(
    http.get('*/goods-inspections/confirmed-opts', () => wrap({
      _id: 'confirmed-opts', documentNo: 'GIN-CONF-OPTS', version: 4, workflowStatus: 'CONFIRMED',
      capabilities: { correct: true },
      header: { warehouseId: 'wh', purchaseOrderId: 'po', arrivedAt: '2026-11-12T01:00:00.000Z' },
      items: [{
        _id: 'item-1', lineNo: 1, lotId: 'lot', enteredQty: '4', enteredUnit: 'Viên', baseUnitSnapshot: 'Viên', qtyBase: '4',
        details: { poLineId: 'po-line', qualityCode: 'GOOD', ownershipDecision: 'ACCEPT', packagingCondition: 'SEALED', receivingLocationId: 'yard' },
      }],
    })),
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('16')),
    http.get('*/purchase-documents/confirmed-opts/evidence', () => wrap({ items: [] })),
    http.get('*/goods-inspections/confirmed-opts/correction-preflight', () => wrap({
      eligible: true,
      inspectionVersion: 4,
      blockers: [],
    })),
    http.post('*/goods-inspections/confirmed-opts/corrections', async ({ request }) => {
      correctionBody = await request.json();
      return wrap({ id: 'new-ins-opts', version: 1, workflowStatus: 'DRAFT', resultRefs: [] });
    }),
  );

  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/inspections/confirmed-opts']}>
        <Routes>
          <Route path="/inspections/new-ins-opts" element={<Destination />} />
          <Route path="/inspections/:id" element={<InspectionFormPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

  fireEvent.click(await screen.findByRole('button', { name: /Sửa kết quả kiểm/ }));
  expect(await screen.findByLabelText('Thực nhận')).toBeEnabled();

  await selectOption('Chất lượng', 'Cần xử lý', ['Đạt chuẩn', 'Cần xử lý']);
  expect(screen.getByRole('combobox', { name: 'Quyết định xử lý' }).closest('td')).toHaveTextContent('Tạm giữ');
  expect(screen.queryByRole('combobox', { name: 'Vị trí tiếp nhận' })).not.toBeInTheDocument();
  await selectOption('Quyết định xử lý', 'Tạm giữ', ['Tạm giữ']);
  await selectOption('Tình trạng bao bì', 'Thùng mở/rách', ['Thùng nguyên', 'Thùng mở/rách', 'Hàng lẻ']);

  fireEvent.click(screen.getByRole('button', { name: /Xác nhận sửa kết quả/ }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText(/Lý do sửa kết quả kiểm/), { target: { value: 'Phát hiện rách thùng' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /Xác nhận/ }));

  expect(await screen.findByText('/inspections/new-ins-opts')).toBeInTheDocument();
  expect(correctionBody).toMatchObject({
    lines: [{
      poLineId: 'po-line',
      lotId: 'lot',
      enteredQty: '4',
      enteredUnit: 'Viên',
      qualityCode: 'PENDING',
      ownershipDecision: 'CUSTODY',
      packagingCondition: 'OPENED',
    }],
  });
  expect((correctionBody as { lines: Array<Record<string, unknown>> }).lines[0]).not.toHaveProperty('receivingLocationId');
});

// QĐ-08 (02/12/2026): a confirmed inspection whose receipts are still drafts is reopened for editing.
const confirmedInspection = (capabilities: Record<string, boolean>, workflowStatus = 'CONFIRMED') => wrap({
  _id: 'confirmed', documentNo: 'GIN-CONFIRMED', version: 8, workflowStatus, capabilities,
  header: { warehouseId: 'wh', purchaseOrderId: 'po', arrivedAt: '2026-11-12T01:00:00.000Z' },
  items: [{
    _id: 'item-1', lineNo: 1, lotId: 'lot', enteredQty: '2', enteredUnit: 'Thùng', baseUnitSnapshot: 'Viên', qtyBase: '8',
    details: { poLineId: 'po-line', qualityCode: 'GOOD', ownershipDecision: 'ACCEPT', packagingCondition: 'SEALED', receivingLocationId: 'yard' },
  }],
});

it('reopens a confirmed inspection with a reason and returns to draft editing', async () => {
  user();
  let reopened = false;
  let body: Record<string, unknown> | undefined;
  server.use(
    http.get('*/goods-inspections/confirmed', () => reopened
      ? confirmedInspection({ edit: true, confirm: true }, 'DRAFT')
      : confirmedInspection({ reopen: true, correct: false })),
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('16')),
    http.get('*/purchase-documents/confirmed/evidence', () => wrap({ items: [] })),
    http.post('*/goods-inspections/confirmed/reopen', async ({ request }) => {
      body = await request.json() as Record<string, unknown>;
      reopened = true;
      return wrap({ id: 'confirmed', version: 9, workflowStatus: 'DRAFT' });
    }),
  );
  renderForm('/inspections/confirmed');
  expect(screen.queryByRole('button', { name: /Sửa kết quả kiểm/ })).not.toBeInTheDocument();
  fireEvent.click(await screen.findByRole('button', { name: /Mở lại phiếu kiểm/ }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: /Xác nhận/ }));
  expect(await within(dialog).findByText('Vui lòng nhập lý do.')).toBeInTheDocument();
  expect(body).toBeUndefined();
  fireEvent.change(within(dialog).getByLabelText('Lý do *'), { target: { value: ' Đếm sai số thùng ' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /Xác nhận/ }));

  await waitFor(() => expect(body).toMatchObject({ expectedVersion: 8, expectedPoVersion: 5, reason: 'Đếm sai số thùng' }));
  expect(body?.operationKey).toEqual(expect.any(String));
  expect(await screen.findByLabelText('Thực nhận')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Mở lại phiếu kiểm/ })).not.toBeInTheDocument();
});

it('offers only "Sửa kết quả kiểm" when the server allows correction but not reopening', async () => {
  user();
  server.use(
    http.get('*/goods-inspections/confirmed', () => confirmedInspection({ reopen: false, correct: true })),
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'PARTIAL' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('16')),
    http.get('*/purchase-documents/confirmed/evidence', () => wrap({ items: [] })),
  );
  renderForm('/inspections/confirmed');
  expect(await screen.findByRole('button', { name: /Sửa kết quả kiểm/ })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Mở lại phiếu kiểm/ })).not.toBeInTheDocument();
});

it('hides both reopen and correction actions when a receipt is posted', async () => {
  user();
  server.use(
    http.get('*/goods-inspections/confirmed', () => confirmedInspection({ reopen: false, correct: false })),
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'PARTIAL' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('16')),
    http.get('*/purchase-documents/confirmed/evidence', () => wrap({ items: [] })),
  );
  renderForm('/inspections/confirmed');
  expect(await screen.findByText('GIN-CONFIRMED')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Mở lại phiếu kiểm/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Sửa kết quả kiểm/ })).not.toBeInTheDocument();
});

// Plan 05/12/2026: a line is counted only after its lot is picked; the unit defaults to cartons.
const lockedFields = ['Đơn vị', 'Chất lượng', 'Tình trạng bao bì', 'Quyết định xử lý', 'Vị trí tiếp nhận'];
const lotHint = 'Chọn số lô ở từng dòng để nhập số lượng và thông tin kiểm hàng.';
const unitCell = (row = 0) => screen.getAllByLabelText('Đơn vị', { selector: 'input' })[row].closest('td');
function expectRowLocked(locked: boolean, row = 0) {
  const fields = [screen.getAllByLabelText('Thực nhận')[row], ...lockedFields.map(name => screen.getAllByLabelText(name, { selector: 'input' })[row])];
  fields.forEach(field => (locked ? expect(field).toBeDisabled() : expect(field).toBeEnabled()));
}

it('locks the counting fields until a lot is picked and defaults the unit to cartons', async () => {
  user();
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('10')),
  );
  renderForm('/inspections/create?poId=po');

  await screen.findByLabelText('Thực nhận');
  expectRowLocked(true);
  expect(unitCell()).toHaveTextContent('Thùng');
  expect(screen.getByLabelText('Chọn mặt hàng', { selector: 'input' })).toBeEnabled();
  expect(screen.getByRole('button', { name: /Chọn số lô/ })).toBeEnabled();
  expect(screen.getByLabelText('Ghi chú dòng kiểm')).toBeEnabled();
  expect(screen.getByTitle('Tách dòng hàng')).toBeEnabled();
  expect(screen.getByTitle('Xóa dòng')).toBeDisabled();
  expect(screen.getByText(lotHint)).toBeInTheDocument();
  expect(screen.getByLabelText('Số phiếu giao NCC')).toBeEnabled();

  await pickLot('lô a');
  expectRowLocked(false);
  expect(unitCell()).toHaveTextContent('Thùng');
  expect(screen.queryByText(lotHint)).not.toBeInTheDocument();
});

it('falls back to the base unit when the picked lot has no carton size', async () => {
  user();
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => wrap({
      purchaseOrder: { _id: 'po', version: 5, items: [{ _id: 'po-line', productId: 'product', baseUnitsPerUnit: '4', enteredUnit: 'BOX' }] },
      quantities: [{ lineId: 'po-line', acceptanceHeadroomQtyBase: '10' }],
      locations: [{ _id: 'yard', code: 'YARD', locationType: 'RECEIVING' }],
      batches: [{ id: 'lot-b', productId: 'product', manufacturerLot: 'Lô B', piecesPerCarton: null }],
      products: [{ id: 'product', baseUnit: 'Viên', lengthMm: '600', widthMm: '600' }], cartonUnits: ['Thùng'],
    })),
  );
  renderForm('/inspections/create?poId=po');

  await screen.findByLabelText('Thực nhận');
  expect(unitCell()).toHaveTextContent('Thùng');
  await pickLot('lô b');
  expectRowLocked(false);
  expect(unitCell()).toHaveTextContent('Viên');
  expect(unitCell()).not.toHaveTextContent('Thùng');
});

it('splits a line before a lot is picked and unlocks only the row whose lot is picked', async () => {
  user();
  let createBody: unknown;
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('10')),
    http.post('*/purchase-orders/po/inspections', async ({ request }) => {
      createBody = await request.json();
      return wrap({ id: 'inspection', version: 1, workflowStatus: 'DRAFT', resultRefs: [] });
    }),
  );
  renderForm('/inspections/create?poId=po');

  await screen.findByLabelText('Thực nhận');
  fireEvent.click(screen.getByTitle('Tách dòng hàng'));
  expect(screen.getAllByLabelText('Thực nhận')).toHaveLength(2);
  expectRowLocked(true, 0);
  expectRowLocked(true, 1);

  await pickLot('lô a', 0);
  expectRowLocked(false, 0);
  expectRowLocked(true, 1);
  expect(unitCell(1)).toHaveTextContent('Thùng');

  const [first, second] = screen.getAllByLabelText('Thực nhận');
  fireEvent.change(first, { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));
  expect(await screen.findByRole('button', { name: /Chọn số lô/ })).toHaveAccessibleDescription('Chưa chọn lô');
  expect(first).not.toHaveAttribute('aria-invalid');
  expect(second).not.toHaveAttribute('aria-invalid');
  expect(screen.queryByText(/Nhập số lớn hơn 0/)).not.toBeInTheDocument();
  expect(createBody).toBeUndefined();
});

it('resets the lot, quantity and unit when the product changes and adds new lines locked', async () => {
  user();
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => wrap({
      purchaseOrder: { _id: 'po', version: 5, items: [
        { _id: 'po-line', productId: 'product', productNameSnapshot: 'Gạch A', baseUnitsPerUnit: '4', enteredUnit: 'BOX' },
        { _id: 'po-line-2', productId: 'product-2', productNameSnapshot: 'Gạch B', baseUnitsPerUnit: '6', enteredUnit: 'BOX' },
      ] },
      quantities: [
        { lineId: 'po-line', acceptanceHeadroomQtyBase: '10' },
        { lineId: 'po-line-2', acceptanceHeadroomQtyBase: '0' },
      ],
      locations: [{ _id: 'yard', code: 'YARD', locationType: 'RECEIVING' }],
      batches: [{ id: 'lot', productId: 'product', manufacturerLot: 'Lô A', piecesPerCarton: 4 }],
      products: [
        { id: 'product', baseUnit: 'Viên', lengthMm: '600', widthMm: '600' },
        { id: 'product-2', baseUnit: 'Viên', lengthMm: '300', widthMm: '300' },
      ],
      cartonUnits: ['Thùng'],
    })),
  );
  renderForm('/inspections/create?poId=po');

  const qtyInput = await screen.findByLabelText('Thực nhận');
  await pickLot('lô a');
  await selectOption('Đơn vị', 'Viên');
  fireEvent.change(qtyInput, { target: { value: '4' } });

  await selectOption('Chọn mặt hàng', 'Gạch B');
  expect(screen.getByLabelText('Thực nhận')).toHaveValue('');
  expectRowLocked(true);
  expect(unitCell()).toHaveTextContent('Thùng');
  expect(screen.getByRole('button', { name: /Chọn số lô/ })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /Thêm dòng/ }));
  expect(screen.getAllByLabelText('Thực nhận')).toHaveLength(2);
  expectRowLocked(true, 1);
  expect(unitCell(1)).toHaveTextContent('Thùng');
});

it('locks counting fields on mobile cards until a lot is picked and defaults the unit to cartons', async () => {
  mockCompactViewport(true);
  user();
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => context('10')),
  );
  renderForm('/inspections/create?poId=po');

  await screen.findByLabelText('Thực nhận');
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  expect(document.querySelectorAll('article')).toHaveLength(1);
  expect(screen.getByText(lotHint)).toBeInTheDocument();
  expectRowLocked(true);
  expect(screen.getByLabelText('Đơn vị', { selector: 'input' }).closest('.ant-select')).toHaveTextContent('Thùng');
  expect(screen.getByLabelText('Chọn mặt hàng', { selector: 'input' })).toBeEnabled();
  expect(screen.getByRole('button', { name: /Chọn số lô/ })).toBeEnabled();
  expect(screen.getByLabelText('Ghi chú dòng kiểm')).toBeEnabled();
  expect(screen.getByTitle('Tách dòng hàng')).toBeEnabled();
  expect(screen.getByTitle('Xóa dòng')).toBeDisabled();

  await pickLot('lô a');
  expectRowLocked(false);
  expect(screen.getByLabelText('Đơn vị', { selector: 'input' }).closest('.ant-select')).toHaveTextContent('Thùng');
  expect(screen.queryByText(lotHint)).not.toBeInTheDocument();
});

it('resets lot, quantity, and unit when changing product on a mobile card', async () => {
  mockCompactViewport(true);
  user();
  server.use(
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' })),
    http.get('*/purchase-orders/po/inspection-context', () => wrap({
      purchaseOrder: { _id: 'po', version: 5, items: [
        { _id: 'po-line', productId: 'product', productNameSnapshot: 'Gạch A', baseUnitsPerUnit: '4', enteredUnit: 'BOX' },
        { _id: 'po-line-2', productId: 'product-2', productNameSnapshot: 'Gạch B', baseUnitsPerUnit: '6', enteredUnit: 'BOX' },
      ] },
      quantities: [
        { lineId: 'po-line', acceptanceHeadroomQtyBase: '10' },
        { lineId: 'po-line-2', acceptanceHeadroomQtyBase: '0' },
      ],
      locations: [{ _id: 'yard', code: 'YARD', locationType: 'RECEIVING' }],
      batches: [{ id: 'lot', productId: 'product', manufacturerLot: 'Lô A', piecesPerCarton: 4 }],
      products: [
        { id: 'product', baseUnit: 'Viên', lengthMm: '600', widthMm: '600' },
        { id: 'product-2', baseUnit: 'Viên', lengthMm: '300', widthMm: '300' },
      ],
      cartonUnits: ['Thùng'],
    })),
  );
  renderForm('/inspections/create?poId=po');

  const qtyInput = await screen.findByLabelText('Thực nhận');
  await pickLot('lô a');
  await selectOption('Đơn vị', 'Viên');
  fireEvent.change(qtyInput, { target: { value: '4' } });

  await selectOption('Chọn mặt hàng', 'Gạch B');
  expect(screen.getByLabelText('Thực nhận')).toHaveValue('');
  expectRowLocked(true);
  expect(screen.getByLabelText('Đơn vị', { selector: 'input' }).closest('.ant-select')).toHaveTextContent('Thùng');
  expect(screen.getByRole('button', { name: /Chọn số lô/ })).toBeInTheDocument();
});
