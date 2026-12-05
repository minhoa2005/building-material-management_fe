import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { InspectionFormPage } from '@features/inspections/detail/InspectionFormPage';
import { inspectionQuantityErrors } from '@features/inspections/components/inspectionQuantities';
import type { InspectionContextResponse, InspectionDraftLine } from '@shared/types/inspections/inspection.types';

const wrap = (data: unknown) => HttpResponse.json({ success: true, data });
function Destination() {
  return <p>{useLocation().pathname + useLocation().search}</p>;
}

function renderInspectionCreate(poId = 'po-1') {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({
      role: 'warehouse',
      permissions: ['goods_receipt_inspection:create', 'goods_receipt_inspection:update', 'purchase_order:read'],
    }),
  );
  const store = configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer },
    middleware: (g) => g().concat(baseApi.middleware),
  });
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[`/inspections/create?poId=${poId}`]}>
        <Routes>
          <Route path="/inspections/create" element={<InspectionFormPage />} />
          <Route path="/inspections/:id" element={<Destination />} />
          <Route path="/receipts/:id" element={<Destination />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

// QĐ-01: no lot is preselected; confirm the printed number in the picker.
async function pickLot(printed: string) {
  fireEvent.click(screen.getByRole('button', { name: /Chọn số lô/ }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.change(within(dialog).getByRole('textbox', { name: 'Số lô in trên thùng' }), { target: { value: printed } });
  fireEvent.click(within(dialog).getByRole('button', { name: /Chọn lô này/ }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
}

describe('Inspection quantity FE/BE sync', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('enforces wholeBaseUnits per product, checks all context.cartonUnits, and rejects converted qtyBase >= 1e14', () => {
    const context = {
      purchaseOrder: { _id: 'po-1', version: 1, workflowStatus: 'OPEN' },
      lines: [
        { _id: 'po-whole', productId: 'p-whole', conversionSnapshot: '1', baseUnitSnapshot: 'Viên' },
        { _id: 'po-frac', productId: 'p-frac', conversionSnapshot: '1', baseUnitSnapshot: 'Kg' },
      ],
      locations: [{ _id: 'yard', code: 'YARD', kind: 'RECEIVING' }],
      batches: [
        { id: 'lot-whole', productId: 'p-whole', manufacturerLot: 'L1', piecesPerCarton: 4 },
        { id: 'lot-frac', productId: 'p-frac', manufacturerLot: 'L2', piecesPerCarton: 10 },
      ],
      products: [
        { id: 'p-whole', baseUnit: 'Viên', lengthMm: '600', widthMm: '600', wholeBaseUnits: true },
        { id: 'p-frac', baseUnit: 'Kg', lengthMm: null, widthMm: null, wholeBaseUnits: false },
      ],
      cartonUnits: ['Thùng', 'BOX'],
      quantities: [
        { lineId: 'po-whole', outstandingQtyBase: '100', openDraftCommitmentQtyBase: '0', acceptanceHeadroomQtyBase: '100' },
        { lineId: 'po-frac', outstandingQtyBase: '100', openDraftCommitmentQtyBase: '0', acceptanceHeadroomQtyBase: '100' },
      ],
    } as unknown as InspectionContextResponse;

    const lines: InspectionDraftLine[] = [
      {
        uiKey: 'r1',
        poLineId: 'po-whole',
        lotId: 'lot-whole',
        enteredQty: '1,5',
        enteredUnit: 'Viên',
        qualityCode: 'GOOD',
        ownershipDecision: 'ACCEPT',
        packagingCondition: 'LOOSE',
      },
      {
        uiKey: 'r2',
        poLineId: 'po-frac',
        lotId: 'lot-frac',
        enteredQty: '01,500000000',
        enteredUnit: 'Kg',
        qualityCode: 'GOOD',
        ownershipDecision: 'ACCEPT',
        packagingCondition: 'LOOSE',
      },
      {
        uiKey: 'r3',
        poLineId: 'po-frac',
        lotId: 'lot-frac',
        enteredQty: '1,5',
        enteredUnit: 'BOX', // second entry in context.cartonUnits
        qualityCode: 'GOOD',
        ownershipDecision: 'ACCEPT',
        packagingCondition: 'SEALED',
      },
      {
        uiKey: 'r4',
        poLineId: 'po-whole',
        lotId: 'lot-whole',
        enteredQty: '50000000000000', // * 4 = 200000000000000 >= 1e14
        enteredUnit: 'Thùng',
        qualityCode: 'GOOD',
        ownershipDecision: 'CUSTODY',
        packagingCondition: 'SEALED',
      },
    ];

    const errors = inspectionQuantityErrors(context, lines, true);
    expect(errors[0]).toBeTruthy(); // wholeBaseUnits = true rejects 1,5
    expect(errors[1]).toBeUndefined(); // wholeBaseUnits = false accepts 01,500000000
    expect(errors[2]).toBeTruthy(); // second carton unit BOX rejects fractional carton
    expect(errors[3]).toBeTruthy(); // converted qtyBase >= 1e14 rejected
  });

  it('reports syntax errors on the exact split row before summing PO line headroom', () => {
    const context = {
      purchaseOrder: { _id: 'po-1', version: 1, workflowStatus: 'OPEN' },
      lines: [{ _id: 'po-frac', productId: 'p-frac', conversionSnapshot: '1', baseUnitSnapshot: 'Kg' }],
      locations: [{ _id: 'yard', code: 'YARD', kind: 'RECEIVING' }],
      batches: [{ id: 'lot-frac', productId: 'p-frac', manufacturerLot: 'L2', piecesPerCarton: 10 }],
      products: [{ id: 'p-frac', baseUnit: 'Kg', lengthMm: null, widthMm: null, wholeBaseUnits: false }],
      cartonUnits: ['Thùng'],
      quantities: [
        { lineId: 'po-frac', outstandingQtyBase: '10', openDraftCommitmentQtyBase: '0', acceptanceHeadroomQtyBase: '10' },
      ],
    } as unknown as InspectionContextResponse;

    const errors = inspectionQuantityErrors(
      context,
      [
        {
          uiKey: 'r1',
          poLineId: 'po-frac',
          lotId: 'lot-frac',
          enteredQty: '6',
          enteredUnit: 'Kg',
          qualityCode: 'GOOD',
          ownershipDecision: 'ACCEPT',
          packagingCondition: 'LOOSE',
        },
        {
          uiKey: 'r2',
          poLineId: 'po-frac',
          lotId: 'lot-frac',
          enteredQty: '1.234,56',
          enteredUnit: 'Kg',
          qualityCode: 'GOOD',
          ownershipDecision: 'ACCEPT',
          packagingCondition: 'LOOSE',
        },
      ],
      true,
    );

    expect(errors[0]).toBeUndefined();
    expect(errors[1]).toBeTruthy();
  });

  it('normalizes comma/zero enteredQty in draft payload, respects blur timing for "1,", and blocks immediate confirm on over-cap edit', async () => {
    const createBodies: Array<Record<string, unknown>> = [];
    server.use(
      http.get('*/purchase-orders/po-1', () =>
        wrap({ id: 'po-1', documentNo: 'PO-1', version: 5, workflowStatus: 'OPEN' }),
      ),
      http.get('*/purchase-orders/po-1/inspection-context', () =>
        wrap({
          purchaseOrder: {
            _id: 'po-1',
            version: 5,
            items: [{ _id: 'po-line', productId: 'p-frac', baseUnitsPerUnit: '1', enteredUnit: 'Kg' }],
          },
          quantities: [{ lineId: 'po-line', acceptanceHeadroomQtyBase: '10' }],
          locations: [{ _id: 'yard', code: 'YARD', locationType: 'RECEIVING' }],
          batches: [{ id: 'lot-1', productId: 'p-frac', manufacturerLot: 'Lô A', piecesPerCarton: 10 }],
          products: [{ id: 'p-frac', baseUnit: 'Kg', lengthMm: null, widthMm: null, wholeBaseUnits: false }],
          cartonUnits: ['Thùng'],
        }),
      ),
      http.post('*/purchase-orders/po-1/inspections', async ({ request }) => {
        createBodies.push((await request.json()) as Record<string, unknown>);
        return wrap({ id: 'ins-1', version: 1, workflowStatus: 'DRAFT', resultRefs: [] });
      }),
    );

    renderInspectionCreate('po-1');

    const qtyInput = await screen.findByLabelText('Thực nhận');
    await pickLot('lô a');
    // A lot with a carton size defaults to cartons; this case counts fractional Kg.
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Đơn vị' }));
    fireEvent.click(await screen.findByText('Kg', {
      selector: '.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option-content',
    }));
    // Typing "1," must not immediately mark invalid before blur.
    fireEvent.change(qtyInput, { target: { value: '1,' } });
    expect(qtyInput).not.toHaveAttribute('aria-invalid', 'true');
    fireEvent.blur(qtyInput);
    await waitFor(() => expect(qtyInput).toHaveAttribute('aria-invalid', 'true'));

    // Immediately clicking confirm right after editing to an over-cap value must block before API.
    fireEvent.change(qtyInput, { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: /Chốt kiểm/ }));
    expect(qtyInput).toHaveAttribute('aria-invalid', 'true');
    expect(createBodies).toHaveLength(0);

    // Switch packaging to LOOSE via select or enter normalized fractional quantity (with LOOSE already valid or whole multiple).
    // Here base unit Kg with wholeBaseUnits = false and LOOSE packaging condition accepts "01,500000000" -> "1.5".
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Quy cách|Đóng gói|Tình trạng bao bì/i }));
    const looseOption = await screen.findByText(/Hàng lẻ|Lẻ/, {
      selector: '.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option-content',
    });
    fireEvent.click(looseOption);

    fireEvent.change(qtyInput, { target: { value: '01,500000000' } });
    fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));

    await waitFor(() => expect(createBodies).toHaveLength(1));
    expect(createBodies[0].lines).toMatchObject([{ enteredQty: '1.5' }]);
  });
  it('keeps a saved draft when fresh PO headroom blocks confirm and allows saving it again', async () => {
    let headroom = '10';
    let version = 5;
    const updates: Array<Record<string, unknown>> = [];
    const confirm = vi.fn();
    server.use(
      http.get('*/purchase-orders/po-1', () => wrap({ id: 'po-1', documentNo: 'PO-1', version, workflowStatus: 'OPEN' })),
      http.get('*/purchase-orders/po-1/inspection-context', () => wrap({
        purchaseOrder: {
          _id: 'po-1', version,
          items: [{ _id: 'po-line', productId: 'p-frac', baseUnitsPerUnit: '1', enteredUnit: 'Kg' }],
        },
        quantities: [{ lineId: 'po-line', acceptanceHeadroomQtyBase: headroom }],
        locations: [{ _id: 'yard', code: 'YARD', locationType: 'RECEIVING' }],
        batches: [{ id: 'lot-1', productId: 'p-frac', manufacturerLot: 'Lô A', piecesPerCarton: 2 }],
        products: [{ id: 'p-frac', baseUnit: 'Kg', lengthMm: null, widthMm: null, wholeBaseUnits: false }],
      })),
      http.post('*/purchase-orders/po-1/inspections', () => {
        headroom = '2';
        version++;
        return wrap({ id: 'ins-1', version: 1, workflowStatus: 'DRAFT', resultRefs: [] });
      }),
      http.get('*/goods-inspections/ins-1', () => wrap({ _id: 'ins-1', version: 1, lines: [{ _id: 'saved-line' }] })),
      http.put('*/goods-inspections/ins-1', async ({ request }) => {
        updates.push(await request.json() as Record<string, unknown>);
        return wrap({ id: 'ins-1', version: 2, workflowStatus: 'DRAFT', resultRefs: [] });
      }),
      http.post('*/goods-inspections/ins-1/confirm', () => {
        confirm();
        return wrap({ id: 'ins-1', version: 2, resultRefs: [] });
      }),
    );

    renderInspectionCreate();
    const input = await screen.findByLabelText('Thực nhận');
    await pickLot('lô a');
    fireEvent.change(input, { target: { value: '04,0000000' } });
    fireEvent.click(screen.getByRole('button', { name: /Chốt kiểm/ }));
    await waitFor(() => expect(screen.getByLabelText('Thực nhận')).toHaveAccessibleDescription('Tổng nhận vượt số lượng đơn mua còn lại'));
    expect(screen.getByLabelText('Thực nhận')).toHaveValue('04,0000000');
    expect(confirm).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));
    await waitFor(() => expect(updates).toHaveLength(1));
    expect(updates[0]).toMatchObject({
      expectedVersion: 1, expectedPoVersion: 6, lines: [{ id: 'saved-line', enteredQty: '4' }],
    });
  });

});
