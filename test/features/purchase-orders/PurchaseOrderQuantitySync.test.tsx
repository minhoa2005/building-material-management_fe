import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { CreatePurchaseOrderModal } from '@features/purchase-orders/components/CreatePurchaseOrderModal';
import { EditPurchaseOrderDraftModal } from '@features/purchase-orders/detail/components/EditPurchaseOrderDraftModal';
import { ClosePurchaseOrderRemainderModal } from '@features/purchase-orders/detail/components/ClosePurchaseOrderRemainderModal';
import { validateUnitPrice } from '@features/purchase-orders/components/purchaseOrderLineUtils';
import { mockApprovedReplenishmentDetail } from '@test/msw/handlers';
import type { ReplenishmentDetail } from '@shared/types/replenishments/replenishment.types';
import type { PurchaseOrderDetail } from '@shared/types/purchase-orders/purchase-order.types';

function renderWithStore(ui: React.ReactElement) {
  const store = configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  });
  return render(<Provider store={store}>{ui}</Provider>);
}

describe('PO quantity & unitPurchasePrice sync', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(
      'tile_erp_user',
      JSON.stringify({ role: 'accountant', permissions: ['purchase_order:create', 'purchase_order:update', 'purchase_order:read', 'supplier:read'] }),
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('validates unitPurchasePrice with 0 allowed, decimal comma, redundant zeros, and < 1e14 ceiling', () => {
    expect(validateUnitPrice('0')).toBeUndefined();
    expect(validateUnitPrice('0,0')).toBeUndefined();
    expect(validateUnitPrice('150000,5')).toBeUndefined();
    expect(validateUnitPrice('0150000.500000000')).toBeUndefined();
    expect(validateUnitPrice('99999999999999.999999')).toBeUndefined();

    for (const bad of ['', '-1', '0.0000001', '100000000000000', '1e5', '1.234,56']) {
      expect(validateUnitPrice(bad), `expected price "${bad}" to fail`).toBeTruthy();
    }
  });

  it('CreatePurchaseOrderModal accepts comma/redundant zeros for non-area wholeBaseUnits=false lines, normalizes payload, and defers error while typing "1,"', async () => {
    const payloads: Array<Record<string, unknown>> = [];
    server.use(
      http.get('*/suppliers/names', () =>
        HttpResponse.json({ success: true, data: [{ id: 'sup-1', name: 'NCC Keo' }] }),
      ),
      http.get('*/replenishments/options', () =>
        HttpResponse.json({
          success: true,
          data: {
            products: [
              {
                id: 'prod-kg',
                priceUnits: [{ code: 'KG', name: 'Kg', priceUnitsPerBase: '1' }],
                units: [{ code: 'KG', name: 'Kg', basePerUnit: '1' }],
              },
            ],
          },
        }),
      ),
      http.post('*/purchase-orders', async ({ request }) => {
        payloads.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({
          success: true,
          data: { id: 'po-kg', version: 1, workflowStatus: 'DRAFT', operationId: 'op-1', replayed: false },
        });
      }),
    );

    const rrDetail = {
      ...mockApprovedReplenishmentDetail,
      lines: [
        {
          ...mockApprovedReplenishmentDetail.lines[0],
          id: 'rr-line-kg',
          approvedQtyBase: '10',
          conversionSnapshot: '1',
          product: { id: 'prod-kg', sku: 'GROUT-KG', name: 'Keo chà ron', isActive: true, wholeBaseUnits: false },
          enteredUom: { id: 'kg', code: 'KG', name: 'Kg' },
          baseUom: { id: 'kg', code: 'KG', name: 'Kg' },
        },
      ],
      purchaseLineLinks: [],
      latestDecision: { id: 'approval-1', decision: 'APPROVE' },
    } as unknown as ReplenishmentDetail;

    renderWithStore(
      <CreatePurchaseOrderModal open onClose={vi.fn()} replenishmentId={rrDetail.id} initialReplenishment={rrDetail} />,
    );

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Nhà cung cấp' }));
    fireEvent.click(await screen.findByText('NCC Keo'));

    const qtyInput = screen.getByLabelText('Số lượng đặt mua GROUT-KG');
    // Must allow decimal text entry (not wipe "1," via type="number") and not flag error before blur.
    fireEvent.change(qtyInput, { target: { value: '1,' } });
    expect(qtyInput).toHaveValue('1,');
    expect(qtyInput).not.toHaveAttribute('aria-invalid', 'true');
    fireEvent.blur(qtyInput);
    expect(qtyInput).toHaveAttribute('aria-invalid', 'true');

    // A line whose calculated value equals the technical limit must block the command.
    fireEvent.change(qtyInput, { target: { value: '2' } });
    const priceInput = screen.getByLabelText('Đơn giá mua GROUT-KG');
    fireEvent.change(priceInput, { target: { value: '50000000000000' } });
    fireEvent.click(screen.getByRole('button', { name: /Tạo đơn/ }));
    expect(await screen.findByText('Thành tiền phải nhỏ hơn 100000000000000.')).toBeInTheDocument();
    expect(payloads).toHaveLength(0);

    // Normalized comma & redundant zeros for both quantity and unitPurchasePrice.
    fireEvent.change(qtyInput, { target: { value: '001,500000000' } });
    expect(qtyInput).not.toHaveAttribute('aria-invalid', 'true');
    fireEvent.change(screen.getByLabelText('Đơn giá mua GROUT-KG'), { target: { value: '0150000.5000000' } });

    fireEvent.click(screen.getByRole('button', { name: /Tạo đơn/ }));
    await waitFor(() => expect(payloads).toHaveLength(1));
    expect(payloads[0].lines).toMatchObject([
      { rrLineId: 'rr-line-kg', enteredQty: '1.5', unitPurchasePrice: '150000.5' },
    ]);
  });

  it('blocks a total over the limit even when each rounded line is valid', async () => {
    const payloads = vi.fn();
    const template = mockApprovedReplenishmentDetail.lines[0];
    const lines = ['FIRST', 'SECOND'].map(sku => ({
      ...template, id: sku, approvedQtyBase: '2', conversionSnapshot: '1',
      product: { ...template.product, id: sku, sku, wholeBaseUnits: true },
      enteredUom: { id: 'piece', code: 'PIECE', name: 'Viên' },
      baseUom: { id: 'piece', code: 'PIECE', name: 'Viên' },
    }));
    const rrDetail = {
      ...mockApprovedReplenishmentDetail, lines, purchaseLineLinks: [],
      latestDecision: { id: 'approval-1', decision: 'APPROVE' },
    } as unknown as ReplenishmentDetail;
    server.use(
      http.get('*/suppliers/names', () => HttpResponse.json({ data: [{ id: 'sup-1', name: 'NCC Keo' }] })),
      http.get('*/replenishments/options', () => HttpResponse.json({
        data: { products: lines.map(({ id }) => ({ id, priceUnits: [{ code: 'PIECE', name: 'Viên', priceUnitsPerBase: '1' }] })) },
      })),
      http.post('*/purchase-orders', () => {
        payloads();
        return HttpResponse.json({ data: { id: 'po-1', version: 1 } });
      }),
    );

    renderWithStore(
      <CreatePurchaseOrderModal open onClose={vi.fn()} replenishmentId={rrDetail.id} initialReplenishment={rrDetail} />,
    );
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Nhà cung cấp' }));
    fireEvent.click(await screen.findByText('NCC Keo'));
    for (const { id } of lines) {
      const price = screen.getByLabelText('Đơn giá mua ' + id);
      await waitFor(() => expect(price).not.toBeDisabled());
      fireEvent.change(price, { target: { value: '30000000000000' } });
    }
    fireEvent.click(screen.getByRole('button', { name: /Tạo đơn/ }));
    expect(await screen.findByText('Tổng tiền phải nhỏ hơn 100000000000000.')).toBeInTheDocument();
    expect(screen.queryByText('Thành tiền phải nhỏ hơn 100000000000000.')).not.toBeInTheDocument();
    expect(payloads).not.toHaveBeenCalled();
  });

  it('EditPurchaseOrderDraftModal normalizes non-area enteredQty and unitPurchasePrice before PUT', async () => {
    const payloads: Array<Record<string, unknown>> = [];
    const poId = '111111111111111111111111';
    const rrId = '333333333333333333333333';
    const lineId = '222222222222222222222222';
    server.use(
      http.get('*/suppliers/names', () =>
        HttpResponse.json({ success: true, data: [{ id: 'sup-1', name: 'NCC Keo' }] }),
      ),
      http.get(`*/replenishments/${rrId}`, () =>
        HttpResponse.json({
          success: true,
          data: {
            ...mockApprovedReplenishmentDetail,
            id: rrId,
            lines: [
              {
                ...mockApprovedReplenishmentDetail.lines[0],
                id: 'rr-line-kg',
                approvedQtyBase: '20',
                conversionSnapshot: '1',
                product: { id: 'prod-kg', sku: 'GROUT-KG', name: 'Keo chà ron', isActive: true, wholeBaseUnits: false },
                enteredUom: { id: 'kg', code: 'KG', name: 'Kg' },
                baseUom: { id: 'kg', code: 'KG', name: 'Kg' },
              },
            ],
            purchaseLineLinks: [],
          },
        }),
      ),
      http.get('*/replenishments/options', () =>
        HttpResponse.json({
          success: true,
          data: {
            products: [
              {
                id: 'prod-kg',
                priceUnits: [{ code: 'KG', name: 'Kg', priceUnitsPerBase: '1' }],
                units: [{ code: 'KG', name: 'Kg', basePerUnit: '1' }],
              },
            ],
          },
        }),
      ),
      http.put(`*/purchase-orders/${poId}`, async ({ request }) => {
        payloads.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ success: true, data: { id: poId, version: 2, workflowStatus: 'DRAFT' } });
      }),
    );

    const order: PurchaseOrderDetail = {
      id: poId,
      documentNo: 'PO-EDIT-KG',
      workflowStatus: 'DRAFT',
      version: 1,
      replenishmentRequestId: rrId,
      supplier: { id: 'sup-1', code: 'NCCK', name: 'NCC Keo' },
      warehouse: { id: 'wh-1', code: 'KHO1', name: 'Kho 1' },
      createdAt: null,
      expectedOn: '2026-12-20T00:00:00.000Z',
      outstandingStatus: 'YES',
      lines: [
        {
          lineId,
          lineNo: 1,
          product: { id: 'prod-kg', sku: 'GROUT-KG', name: 'Keo chà ron' },
          baseUom: { id: 'kg', code: 'KG', name: 'Kg' },
          orderedQtyBase: '10',
          confirmedQtyBase: null,
          receivedQtyBase: '0',
          outstandingQtyBase: '10',
          quantityState: 'KNOWN',
          enteredQty: '10',
          enteredUnit: 'KG',
          baseUnitsPerUnit: '1',
        },
      ],
      draftEdit: {
        lines: [
          {
            id: lineId,
            rrLineId: 'rr-line-kg',
            approvalId: 'approval-1',
            enteredQty: '10',
            enteredUomCode: 'KG',
            priceUnit: 'KG',
            unitPurchasePrice: '50000',
          },
        ],
      },
    };

    renderWithStore(<EditPurchaseOrderDraftModal order={order} onClose={vi.fn()} />);

    const qtyInput = await screen.findByLabelText('Số lượng đặt mua Keo chà ron');
    fireEvent.change(qtyInput, { target: { value: '02,500000000' } });
    fireEvent.change(screen.getByLabelText('Đơn giá mua Keo chà ron'), { target: { value: '00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => expect(payloads).toHaveLength(1));
    expect(payloads[0].lines).toMatchObject([{ id: lineId, enteredQty: '2.5', unitPurchasePrice: '0' }]);
  });

  it('ClosePurchaseOrderRemainderModal enforces wholeBaseUnits, normalizes comma/zeros, skips 0,0, and blocks when any row has invalid syntax', async () => {
    const payloads: Array<Record<string, unknown>> = [];
    const poId = '444444444444444444444444';
    server.use(
      http.get(`*/purchase-documents/${poId}/evidence`, () => HttpResponse.json({ success: true, data: [] })),
      http.post(`*/purchase-orders/${poId}/close-remainder`, async ({ request }) => {
        payloads.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ success: true, data: { id: poId, version: 3, workflowStatus: 'CLOSED' } });
      }),
    );

    const order: PurchaseOrderDetail = {
      id: poId,
      documentNo: 'PO-CLOSE-01',
      workflowStatus: 'PARTIAL',
      version: 2,
      supplier: { id: 'sup-1', code: 'NCC1', name: 'NCC 1' },
      warehouse: { id: 'wh-1', code: 'KHO1', name: 'Kho 1' },
      createdAt: null,
      expectedOn: null,
      outstandingStatus: 'YES',
      lines: [
        {
          lineId: 'line-whole',
          lineNo: 1,
          product: { id: 'p-whole', sku: 'TILE-1', name: 'Gạch nguyên' },
          baseUom: { id: 'PIECE', code: 'PIECE', name: 'Viên' },
          orderedQtyBase: '20',
          confirmedQtyBase: null,
          receivedQtyBase: '10',
          outstandingQtyBase: '10',
          openDraftCommitmentQtyBase: '0',
          quantityState: 'KNOWN',
          productSpec: { sku: 'TILE-1', name: 'Gạch nguyên', baseUnit: 'PIECE', wholeBaseUnits: true } as PurchaseOrderDetail['lines'][number]['productSpec'],
        },
        {
          lineId: 'line-frac',
          lineNo: 2,
          product: { id: 'p-frac', sku: 'GROUT-1', name: 'Keo lẻ' },
          baseUom: { id: 'KG', code: 'KG', name: 'Kg' },
          orderedQtyBase: '10',
          confirmedQtyBase: null,
          receivedQtyBase: '2',
          outstandingQtyBase: '8',
          openDraftCommitmentQtyBase: '0',
          quantityState: 'KNOWN',
          productSpec: { sku: 'GROUT-1', name: 'Keo lẻ', baseUnit: 'KG', wholeBaseUnits: false } as PurchaseOrderDetail['lines'][number]['productSpec'],
        },
      ],
    };

    renderWithStore(<ClosePurchaseOrderRemainderModal order={order} onClose={vi.fn()} />);

    const dialog = await screen.findByRole('dialog');
    const wholeInput = within(dialog).getByLabelText('Lượng chốt thiếu Gạch nguyên');
    const fracInput = within(dialog).getByLabelText('Lượng chốt thiếu Keo lẻ');
    fireEvent.change(within(dialog).getByLabelText(/Lý do chốt thiếu/i), { target: { value: 'NCC hết hàng' } });

    // Typing "1," should not trigger an error before blur.
    fireEvent.change(fracInput, { target: { value: '1,' } });
    expect(fracInput).not.toHaveAttribute('aria-invalid', 'true');
    fireEvent.blur(fracInput);
    expect(fracInput).toHaveAttribute('aria-invalid', 'true');

    // Fractional value on wholeBaseUnits = true line must be blocked.
    fireEvent.change(wholeInput, { target: { value: '1,5' } });
    fireEvent.change(fracInput, { target: { value: '2' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Chốt thiếu' }));
    expect(wholeInput).toHaveAttribute('aria-invalid', 'true');
    expect(payloads).toHaveLength(0);

    // One valid positive line + one invalid syntax line must block instead of silently skipping the bad line.
    fireEvent.change(wholeInput, { target: { value: '1.234,56' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Chốt thiếu' }));
    expect(wholeInput).toHaveAttribute('aria-invalid', 'true');
    expect(payloads).toHaveLength(0);

    // Zero ("0,0") line is skipped while valid normalized fractional line is sent as "1.5".
    fireEvent.change(wholeInput, { target: { value: '0,0' } });
    fireEvent.change(fracInput, { target: { value: '01,500000000' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Chốt thiếu' }));

    await waitFor(() => expect(payloads).toHaveLength(1));
    expect(payloads[0]).toMatchObject({
      expectedVersion: 2,
      lines: [{ poLineId: 'line-frac', qtyBase: '1.5' }],
    });
  });
});
