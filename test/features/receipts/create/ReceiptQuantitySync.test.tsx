import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { ReceiptCreatePage } from '@features/receipts/create/ReceiptCreatePage';
import { SourceReceiptForm } from '@features/receipts/create/SourceReceiptForm';
import { transferGroups, transferReceiptLines } from '@features/receipts/create/TransferReceiptLines';
import type { DispatchReceiptSource } from '@features/transfers/live/api';
import type { WarehouseLocationOption } from '@shared/api/warehouseLocationsApi';

const wrap = (data: unknown) => HttpResponse.json({ success: true, data });
function Location() {
  const location = useLocation();
  return <p>at {location.pathname + location.search}</p>;
}

const locations = () =>
  wrap({
    items: [
      { _id: 'yard', id: 'yard', code: 'RCV-1', locationType: 'RECEIVING' },
      { _id: 'shelf', id: 'shelf', code: 'A-01', locationType: 'STORAGE' },
      { _id: 'quarantine', id: 'quarantine', code: 'QA-1', locationType: 'QUARANTINE' },
    ],
    total: 3,
  });

const locationOptions: WarehouseLocationOption[] = [
  { id: 'yard', code: 'RCV-1', kind: 'RECEIVING' } as WarehouseLocationOption,
  { id: 'quarantine', code: 'QA-1', kind: 'QUARANTINE' } as WarehouseLocationOption,
];

function renderPage(entry: string, permissions: string[], element = <ReceiptCreatePage />) {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', permissions }));
  const store = configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer },
    middleware: (g) => g().concat(baseApi.middleware),
  });
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/receipts/create" element={element} />
          <Route path="/receipts/:id" element={<Location />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

describe('Receipt quantity FE/BE sync', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('OtherReceiptForm edit draft enforces wholeBaseUnits from productSpec even when product is outside the first 100 products, and normalizes comma/zeros when fractional', async () => {
    const putBodies: Array<Record<string, unknown>> = [];
    server.use(
      http.get('*/goods-receipts/other-whole', () =>
        wrap({
          _id: 'other-whole',
          documentNo: 'NK-WHOLE',
          documentKind: 'OTHER',
          workflowStatus: 'DRAFT',
          version: 2,
          capabilities: { edit: true, submit: true },
          header: { warehouseId: 'wh', reason: 'Kiểm kê thừa' },
          items: [
            {
              _id: 'line-1',
              productId: 'prod-page-2',
              lotId: 'lot-1',
              enteredUnit: 'PIECE',
              enteredQty: '4',
              destinationLocationId: 'yard',
              qualityCode: 'GOOD',
              productSpec: { sku: 'T-200', name: 'Gạch trang 2', baseUnit: 'PIECE', wholeBaseUnits: true },
            },
          ],
        }),
      ),
      http.get('*/goods-receipts/other-frac', () =>
        wrap({
          _id: 'other-frac',
          documentNo: 'NK-FRAC',
          documentKind: 'OTHER',
          workflowStatus: 'DRAFT',
          version: 2,
          capabilities: { edit: true, submit: true },
          header: { warehouseId: 'wh', reason: 'Kiểm kê thừa keo' },
          items: [
            {
              _id: 'line-2',
              productId: 'prod-frac-2',
              lotId: 'lot-2',
              enteredUnit: 'KG',
              enteredQty: '4',
              destinationLocationId: 'yard',
              qualityCode: 'GOOD',
              productSpec: { sku: 'K-200', name: 'Keo trang 2', baseUnit: 'KG', wholeBaseUnits: false },
            },
          ],
        }),
      ),
      http.get('*/products', () => wrap({ items: [], total: 0 })), // simulates product outside first 100
      http.get('*/warehouses', () => wrap({ warehouses: [{ id: 'wh', _id: 'wh', code: 'WH', name: 'Kho A' }] })),
      http.get('*/warehouse-locations', locations),
      http.put('*/goods-receipts/other/:id', async ({ request }) => {
        putBodies.push((await request.json()) as Record<string, unknown>);
        return wrap({ id: 'other-frac', version: 3, workflowStatus: 'DRAFT', resultRefs: [] });
      }),
    );

    // 1. wholeBaseUnits = true product outside first 100 must block "1,5"
    renderPage('/receipts/create?kind=OTHER&editId=other-whole', ['goods_receipt_other:create', 'goods_receipt_other:read']);
    const wholeQty = await screen.findByLabelText(/^Số lượng nhập - số .* lẻ$/);
    fireEvent.change(wholeQty, { target: { value: '1,5' } });
    fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));
    expect(wholeQty).toHaveAttribute('aria-invalid', 'true');
    expect(putBodies).toHaveLength(0);

    // Invalid non-numeric text when lot has no carton size must also be rejected.
    fireEvent.change(wholeQty, { target: { value: '1.234,56' } });
    fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));
    expect(wholeQty).toHaveAttribute('aria-invalid', 'true');
    expect(putBodies).toHaveLength(0);

    cleanup();

    // 2. wholeBaseUnits = false product normalizes "01,500000000" -> "1.5"
    renderPage('/receipts/create?kind=OTHER&editId=other-frac', ['goods_receipt_other:create', 'goods_receipt_other:read']);
    const fracQty = await screen.findByLabelText(/^Số lượng nhập - số .* lẻ$/);
    fireEvent.change(fracQty, { target: { value: '01,500000000' } });
    fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));
    await waitFor(() => expect(putBodies).toHaveLength(1));
    expect(putBodies[0].lines).toMatchObject([{ enteredQty: '1.5' }]);
  });

  it('SourceReceiptForm (CUSTOMER_RETURN) normalizes "01,500000000" -> "1.5", skips "0,0", and blocks when one row has invalid syntax alongside a valid row', async () => {
    const postBodies: Array<Record<string, unknown>> = [];
    server.use(
      http.get('*/customer-returns/cr-sync', () =>
        wrap({
          _id: 'cr-sync',
          documentNo: 'CR-SYNC',
          version: 5,
          workflowStatus: 'ACCEPTED',
          counterpartyName: 'Khách A',
          header: { warehouseId: 'wh' },
          warehouseName: 'Kho A',
          evidence: [],
          items: [
            { _id: 'line-frac', productNameSnapshot: 'Keo lẻ', lotCode: 'L-01', baseUnitSnapshot: 'KG', wholeBaseUnits: false },
            { _id: 'line-whole', productNameSnapshot: 'Gạch nguyên', lotCode: 'L-02', baseUnitSnapshot: 'PIECE', wholeBaseUnits: true },
          ],
          receivableLines: [
            { lineId: 'line-frac', remainingQtyBase: '6', allowedQualities: ['GOOD'] },
            { lineId: 'line-whole', remainingQtyBase: '6', allowedQualities: ['GOOD'] },
          ],
        }),
      ),
      http.get('*/warehouse-locations', locations),
      http.post('*/customer-returns/cr-sync/receipt', async ({ request }) => {
        postBodies.push((await request.json()) as Record<string, unknown>);
        return wrap({ id: 'cr-sync', version: 6, workflowStatus: 'PARTIAL', resultRefs: [{ documentType: 'goods_receipts', documentId: 'gr-1' }] });
      }),
    );

    renderPage(
      '/receipts/create?kind=CUSTOMER_RETURN&sourceId=cr-sync',
      ['customer_return:post', 'customer_return:read'],
      <SourceReceiptForm kind="CUSTOMER_RETURN" id="cr-sync" />,
    );

    const fracInput = await screen.findByLabelText(/^SL nhận Keo lẻ - số .* lẻ$/);
    const wholeInput = screen.getByLabelText(/^SL nhận Gạch nguyên - số .* lẻ$/);

    // Mix valid row + invalid syntax row: must block on the invalid row, never silently skip it.
    fireEvent.change(fracInput, { target: { value: '01,500000000' } });
    fireEvent.change(wholeInput, { target: { value: '1..5' } });
    const locationBoxes = screen.getAllByRole('combobox', { name: 'Vị trí nhận' });
    fireEvent.mouseDown(locationBoxes[0]);
    fireEvent.click((await screen.findAllByTitle('RCV-1'))[0]);

    fireEvent.click(screen.getByRole('button', { name: /Nhập kho/ }));
    expect(wholeInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Entering "0,0" on the second line treats it as zero (skipped), and posts "1.5" for the valid line.
    fireEvent.change(wholeInput, { target: { value: '0,0' } });
    fireEvent.click(screen.getByRole('button', { name: /Nhập kho/ }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Nhập kho' }));

    await waitFor(() => expect(postBodies).toHaveLength(1));
    expect(postBodies[0].lines).toMatchObject([{ lineId: 'line-frac', qtyBase: '1.5' }]);
  });

  it('TransferReceiptLines accepts 100 allocated lines, blocks 101 allocated lines before API, and enforces wholeBaseUnits on good and damaged rows', () => {
    const makeDispatch = (count: number, wholeBaseUnits: boolean): DispatchReceiptSource =>
      ({
        _id: 'dispatch-cap',
        documentNo: 'XDC-CAP',
        version: 1,
        workflowStatus: 'POSTED',
        header: { destinationWarehouseId: 'wh' },
        items: Array.from({ length: count }, (_, i) => ({
          _id: `line-${i + 1}`,
          productId: 'p1',
          lotId: 'lot-1',
          productNameSnapshot: 'Gạch men',
          lotLabel: 'L-01',
          baseUnitSnapshot: wholeBaseUnits ? 'Viên' : 'Kg',
          wholeBaseUnits,
        })),
        receivableLines: Array.from({ length: count }, (_, i) => ({
          lineId: `line-${i + 1}`,
          remainingQtyBase: '1',
        })),
      }) as unknown as DispatchReceiptSource;

    // 100 allocated dispatch lines succeed.
    const groups100 = transferGroups(makeDispatch(100, true));
    const ok100 = transferReceiptLines(groups100, { [groups100[0].key]: { quantity: '100', locationId: 'yard' } }, [], locationOptions);
    expect('lines' in ok100 && ok100.lines).toHaveLength(100);

    // 101 allocated dispatch lines must fail with a table-level selection error before API.
    const groups101 = transferGroups(makeDispatch(101, true));
    const fail101 = transferReceiptLines(groups101, { [groups101[0].key]: { quantity: '101', locationId: 'yard' } }, [], locationOptions);
    expect('errors' in fail101 && fail101.errors.selection).toBeTruthy();

    // wholeBaseUnits = true rejects fractional good and damaged input.
    const wholeGroups = transferGroups(makeDispatch(5, true));
    const failWholeGood = transferReceiptLines(
      wholeGroups,
      { [wholeGroups[0].key]: { quantity: '1,5', locationId: 'yard' } },
      [],
      locationOptions,
    );
    expect('errors' in failWholeGood && failWholeGood.errors.good[wholeGroups[0].key]?.quantity).toBeTruthy();

    const failWholeDamage = transferReceiptLines(
      wholeGroups,
      { [wholeGroups[0].key]: { quantity: '2', locationId: 'yard' } },
      [{ key: 'd1', productId: 'p1', groupKey: wholeGroups[0].key, amount: '1,5', unit: 'PIECE', locationId: 'quarantine', note: '' }],
      locationOptions,
    );
    expect('errors' in failWholeDamage && failWholeDamage.errors.damage.d1?.quantity).toBeTruthy();

    // wholeBaseUnits = false accepts comma/zero normalized good and damaged input.
    const fracGroups = transferGroups(makeDispatch(5, false));
    const okFrac = transferReceiptLines(
      fracGroups,
      { [fracGroups[0].key]: { quantity: '01,500000000', locationId: 'yard' } },
      [{ key: 'd1', productId: 'p1', groupKey: fracGroups[0].key, amount: '0,5', unit: 'PIECE', locationId: 'quarantine', note: 'Hỏng' }],
      locationOptions,
    );
    expect('lines' in okFrac).toBe(true);
    if ('lines' in okFrac) {
      expect(okFrac.lines.map((l) => l.qtyBase)).toEqual(['1', '0.5', '0.5']);
    }
  });
});
