import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { errorMiddleware } from '@app/errorMiddleware';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { PurchaseOrderDetailPage } from '@features/purchase-orders/detail/PurchaseOrderDetailPage';
import type { PurchaseOrderDetail } from '@shared/types/purchase-orders/purchase-order.types';

let order: PurchaseOrderDetail;
const payloads: Array<Record<string, unknown>> = [];
const poId = '111111111111111111111111';
const lineId = '222222222222222222222222';

beforeEach(() => {
  payloads.length = 0;
  order = {
    id: poId, documentNo: 'PO-DRAFT-01', workflowStatus: 'DRAFT', version: 4,
    supplier: { id: 'supplier-a', code: 'NCCA', name: 'NCC A' },
    warehouse: { id: 'warehouse-a', code: 'KHOA', name: 'Kho A' },
    createdAt: null, expectedOn: '2026-11-12T00:00:00.000Z', outstandingStatus: 'YES',
    lines: [{ lineId, lineNo: 1, product: { id: 'product-a', name: 'Gạch A', sku: 'GACHA' },
      baseUom: { id: 'piece', code: 'PIECE', name: 'Viên' }, orderedQtyBase: '280',
      confirmedQtyBase: null, receivedQtyBase: '0', outstandingQtyBase: '280', quantityState: 'KNOWN' }],
    draftEdit: { lines: [{ id: lineId, rrLineId: 'rr-line', approvalId: 'approval-a', enteredQty: '70', enteredUomCode: 'BOX', priceUnit: 'PIECE', unitPurchasePrice: '15000' }] },
  };
  server.use(
    http.get('*/purchase-orders/:id', () => HttpResponse.json({ success: true, data: order })),
    http.get('*/purchase-orders/:id/receiving-trips', () => HttpResponse.json({ success: true, data: { items: [], total: 0 } })),
    http.get('*/po-inspections', () => HttpResponse.json({ success: true, data: { items: [], total: 0 } })),
    http.get('*/purchase-orders/:id/inspection-context', () => HttpResponse.json({ success: true, data: {
      purchaseOrder: { _id: poId, version: order.version, workflowStatus: order.workflowStatus }, lines: [], locations: [], quantities: [],
    } })),
    http.get('*/suppliers/names', () => HttpResponse.json({ success: true, data: [{ id: 'supplier-a', name: 'NCC A' }] })),
    http.get('*/replenishments/options', () => HttpResponse.json({ success: true, data: { products: [{ id: 'product-a', priceUnits: [{ code: 'PIECE', name: 'Viên', priceUnitsPerBase: '1' }] }] } })),
  );
});

afterEach(() => { cleanup(); localStorage.clear(); });

function mount(role = 'accountant', permissions = ['purchase_order:update', 'supplier:read', 'purchase_order:read']) {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role, permissions }));
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware, errorMiddleware) });
  return render(<Provider store={store}><MemoryRouter initialEntries={[`/purchase-orders/${poId}`]}><Routes>
    <Route path="/purchase-orders/:id" element={<PurchaseOrderDetailPage />} />
  </Routes></MemoryRouter></Provider>);
}

describe('API-backed PO draft actions', () => {
  it('saves entered decimal strings, original line/source IDs and version, then refreshes before confirmation', async () => {
    server.use(http.put('*/purchase-orders/:id', async ({ request }) => {
      payloads.push(await request.json() as Record<string, unknown>);
      order = { ...order, version: 5 };
      return HttpResponse.json({ success: true, data: { id: poId, version: 5, workflowStatus: 'DRAFT' } });
    }), http.post('*/purchase-orders/:id/confirm', async ({ request }) => {
      payloads.push(await request.json() as Record<string, unknown>);
      order = { ...order, version: 6, workflowStatus: 'OPEN', draftEdit: null };
      return HttpResponse.json({ success: true, data: { id: poId, version: 6, workflowStatus: 'OPEN' } });
    }));
    mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Sửa nháp' }));
    const input = await screen.findByLabelText('Số lượng đặt mua Gạch A');
    expect(input).toHaveValue('70');
    fireEvent.change(input, { target: { value: '12.345678' } });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Lưu' })).not.toBeDisabled());
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(payloads).toHaveLength(1));
    expect(payloads[0]).toMatchObject({ expectedVersion: 4, warehouseId: 'warehouse-a', supplierId: 'supplier-a',
      expectedOn: '2026-11-12T00:00:00.000Z', lines: [{ id: lineId, rrLineId: 'rr-line', approvalId: 'approval-a', enteredQty: '12.345678', uomCode: 'BOX', priceUnit: 'PIECE', unitPurchasePrice: '15000' }] });
    expect(payloads[0]).not.toHaveProperty('id');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Mở đơn' }));
    expect(payloads).toHaveLength(1);
    expect(within(screen.getByRole('dialog')).getByText(/Thao tác này chưa tăng tồn kho/)).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Mở đơn' }));
    await waitFor(() => expect(payloads).toHaveLength(2));
    expect(payloads[1]).toMatchObject({ expectedVersion: 5 });
    expect(payloads[1].operationKey).not.toBe(payloads[0].operationKey);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Mở đơn' })).not.toBeInTheDocument());
    expect(await screen.findByText('Chờ nhận hàng')).toBeInTheDocument();
    cleanup();
    mount('warehouse', ['purchase_order:read', 'goods_receipt_inspection:read', 'goods_receipt_inspection:create']);
    expect(await screen.findByRole('button', { name: /Kiểm hàng/ })).toBeInTheDocument();
  });

  it.each(['warehouse', 'owner', 'admin', 'sales'])('hides draft actions from %s even with update permission', async role => {
    mount(role);
    await screen.findByText('Bản nháp');
    expect(screen.queryByRole('button', { name: 'Sửa nháp' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mở đơn' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Kiểm hàng/ })).not.toBeInTheDocument();
  });

  it('hides actions without update permission or server draft access', async () => {
    mount('accountant', ['purchase_order:read']);
    await screen.findByText('Bản nháp');
    expect(screen.queryByRole('button', { name: 'Mở đơn' })).not.toBeInTheDocument();
    cleanup();
    order.draftEdit = null;
    mount();
    await screen.findByText('Bản nháp');
    expect(screen.queryByRole('button', { name: 'Sửa nháp' })).not.toBeInTheDocument();
  });

  it('validates positive quantities and keeps edits after a stale version error', async () => {
    server.use(http.put('*/purchase-orders/:id', async ({ request }) => {
      payloads.push(await request.json() as Record<string, unknown>);
      return HttpResponse.json({ success: false, message: 'PO đã thay đổi. Tải lại để kiểm tra phiên bản mới.' }, { status: 409 });
    }));
    mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Sửa nháp' }));
    const input = await screen.findByLabelText('Số lượng đặt mua Gạch A');
    fireEvent.change(input, { target: { value: '0' } });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Lưu' })).not.toBeDisabled());
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    await screen.findByText(/Nhập số lượng lớn hơn 0/);
    expect(payloads).toHaveLength(0);
    fireEvent.change(input, { target: { value: '80' } });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Lưu' })).not.toBeDisabled());
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(await screen.findAllByText('PO đã thay đổi. Tải lại để kiểm tra phiên bản mới.')).toHaveLength(1);
    expect(within(screen.getByRole('dialog')).queryByText('PO đã thay đổi. Tải lại để kiểm tra phiên bản mới.')).not.toBeInTheDocument();
    expect(input).toHaveValue('80');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it.each(['save', 'confirm'])('retries an uncertain %s with exactly the same command', async action => {
    const handler = async ({ request }: { request: Request }) => {
      payloads.push(await request.json() as Record<string, unknown>);
      return HttpResponse.error();
    };
    server.use(http.put('*/purchase-orders/:id', handler), http.post('*/purchase-orders/:id/confirm', handler));
    mount();
    fireEvent.click(await screen.findByRole('button', { name: action === 'save' ? 'Sửa nháp' : 'Mở đơn' }));
    const submit = within(screen.getByRole('dialog')).getByRole('button', { name: action === 'save' ? 'Lưu' : 'Mở đơn' });
    await waitFor(() => expect(submit).not.toBeDisabled());
    fireEvent.click(submit);
    const retry = await screen.findByRole('button', { name: 'Thử lại' });
    fireEvent.click(retry);
    await waitFor(() => expect(payloads).toHaveLength(2));
    expect(payloads[1]).toEqual(payloads[0]);
    if (action === 'save') {
      expect(within(screen.getByRole('dialog')).getByRole('button', { name: /Hủy/ })).toBeDisabled();
    }
  });

  it.each(['Quay lại', 'Close'])('dismisses confirm after a server error with %s and can safely retry', async closeLabel => {
    const error = 'Field `trangThaiTiengViet` is not in schema and strict mode is set to throw.';
    server.use(http.post('*/purchase-orders/:id/confirm', async ({ request }) => {
      payloads.push(await request.json() as Record<string, unknown>);
      if (payloads.length === 1) return HttpResponse.json({ success: false, message: error }, { status: 500 });
      order = { ...order, version: 5, workflowStatus: 'OPEN', draftEdit: null };
      return HttpResponse.json({ success: true, data: { id: poId, version: 5, workflowStatus: 'OPEN' } });
    }));
    mount();
    const trigger = await screen.findByRole('button', { name: 'Mở đơn' });
    fireEvent.click(trigger);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Mở đơn' }));
    await screen.findByText(error);

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: closeLabel }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(payloads).toHaveLength(1);

    fireEvent.click(trigger);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText('Chờ nhận hàng')).toBeInTheDocument();
    expect(payloads).toEqual([payloads[0], payloads[0]]);
  });

  it('switches a draft line to a supplier box, caps it at one whole box over approval and sends the unit', async () => {
    order = { ...order, replenishmentRequestId: 'rr-1', draftEdit: { lines: [
      { id: lineId, rrLineId: 'rr-line', approvalId: 'approval-a', enteredQty: '10', enteredUomCode: 'PIECE', priceUnit: 'PIECE', unitPurchasePrice: '15000' },
    ] } };
    server.use(
      http.get('*/replenishments/options', () => HttpResponse.json({ success: true, data: { products: [{ id: 'product-a', priceUnits: [{ code: 'PIECE', name: 'Viên', priceUnitsPerBase: '1' }], units: [
        { code: 'PIECE', name: 'Viên', basePerUnit: '1' },
        { code: 'BOX', name: 'Hộp', basePerUnit: '3', isCarton: true },
      ] }] } })),
      http.get('*/replenishments/rr-1', () => HttpResponse.json({ success: true, data: {
        id: 'rr-1', documentNo: 'RR-1', purchaseLineLinks: [], lines: [{ id: 'rr-line', approvedQtyBase: '10', conversionSnapshot: '1',
          enteredUom: { id: 'piece', code: 'PIECE', name: 'Viên' }, baseUom: { id: 'piece', code: 'PIECE', name: 'Viên' } }],
      } })),
      http.put('*/purchase-orders/:id', async ({ request }) => {
        payloads.push(await request.json() as Record<string, unknown>);
        return HttpResponse.json({ success: true, data: { id: poId, version: 5, workflowStatus: 'DRAFT' } });
      }),
    );
    mount('accountant', ['purchase_order:update', 'supplier:read', 'purchase_order:read', 'replenishment_request:read']);
    fireEvent.click(await screen.findByRole('button', { name: 'Sửa nháp' }));
    const qty = await screen.findByLabelText('Số lượng đặt mua Gạch A');
    const unit = screen.getByRole('combobox', { name: 'Đơn vị đặt Gạch A' });
    await waitFor(() => expect(unit).not.toBeDisabled());
    fireEvent.mouseDown(unit);
    fireEvent.click(await screen.findByText('Hộp', { selector: '.ant-select-item-option-content' }));
    expect(qty).toHaveValue('4');
    fireEvent.change(qty, { target: { value: '5' } });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Lưu' })).not.toBeDisabled());
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(await screen.findByText(/Tối đa 4 Hộp/)).toBeInTheDocument();
    expect(payloads).toHaveLength(0);
    fireEvent.change(qty, { target: { value: '4' } });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Lưu' })).not.toBeDisabled());
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(payloads).toHaveLength(1));
    expect((payloads[0].lines as Array<Record<string, unknown>>)[0]).toMatchObject({ id: lineId, enteredQty: '4', uomCode: 'BOX' });
  });

  it('blocks a legacy draft with two lines for one RR line until the extra line is removed', async () => {
    const extraId = 'po-line-extra';
    order = {
      ...order,
      replenishmentRequestId: 'rr-1',
      lines: [...order.lines, { ...order.lines[0], lineId: extraId }],
      draftEdit: {
        lines: [
          { id: lineId, rrLineId: 'rr-line', approvalId: 'approval-a', enteredQty: '40', enteredUomCode: 'BOX', priceUnit: 'PIECE', unitPurchasePrice: '15000', note: 'Lô TA2311' },
          { id: extraId, rrLineId: 'rr-line', approvalId: 'approval-a', enteredQty: '30', enteredUomCode: 'BOX', priceUnit: 'PIECE', unitPurchasePrice: '15000', note: 'Lô TB2311' },
        ],
      },
    };
    server.use(
      http.get('*/replenishments/rr-1', () =>
        HttpResponse.json({
          success: true,
          data: { id: 'rr-1', documentNo: 'RR-1', lines: [{ id: 'rr-line', approvedQtyBase: '70', conversionSnapshot: '1' }], purchaseLineLinks: [] },
        }),
      ),
      http.put('*/purchase-orders/:id', async ({ request }) => {
        payloads.push((await request.json()) as Record<string, unknown>);
        order = { ...order, version: 5 };
        return HttpResponse.json({ success: true, data: { id: poId, version: 5, workflowStatus: 'DRAFT' } });
      }),
    );

    mount('accountant', ['purchase_order:update', 'supplier:read', 'purchase_order:read', 'replenishment_request:read']);
    fireEvent.click(await screen.findByRole('button', { name: 'Sửa nháp' }));
    const qty1 = await screen.findByLabelText('Số lượng đặt mua Gạch A');
    // Lots are split at inspection and receipt, so the PO offers no split action.
    expect(screen.queryByRole('button', { name: /Tách dòng/ })).not.toBeInTheDocument();

    await waitFor(() => expect(screen.getByRole('button', { name: 'Lưu' })).not.toBeDisabled());
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    await screen.findByText(/chỉ có một dòng đơn mua/i);
    expect(payloads).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: /Xóa dòng .*\(dòng 2\)/ }));
    fireEvent.change(qty1, { target: { value: '70' } });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Lưu' })).not.toBeDisabled());
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(payloads).toHaveLength(1));
    const sentLines = payloads[0].lines as Array<Record<string, unknown>>;
    expect(sentLines).toHaveLength(1);
    expect(sentLines[0]).toMatchObject({ id: lineId, rrLineId: 'rr-line', enteredQty: '70', note: 'Lô TA2311' });
  });

  it('cancels an issued PO without linked documents after a required reason', async () => {
    order = { ...order, workflowStatus: 'OPEN', draftEdit: null, cancellable: true };
    server.use(http.post('*/purchase-orders/:id/cancel', async ({ request }) => {
      payloads.push(await request.json() as Record<string, unknown>);
      order = { ...order, version: 5, workflowStatus: 'CANCELLED', cancellable: false };
      return HttpResponse.json({ success: true, data: { id: poId, version: 5, workflowStatus: 'CANCELLED' } });
    }));
    mount();
    fireEvent.click(await screen.findByRole('button', { name: /Hủy đơn/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/báo nhà cung cấp/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /Hủy đơn/ }));
    expect(await within(dialog).findByText('Vui lòng nhập lý do hủy đơn mua hàng.')).toBeInTheDocument();
    expect(payloads).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/Lý do hủy/), { target: { value: 'NCC hủy đơn' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Hủy đơn/ }));
    await waitFor(() => expect(payloads).toHaveLength(1));
    expect(payloads[0]).toMatchObject({ expectedVersion: 4, reason: 'NCC hủy đơn', operationKey: expect.any(String) });
    await waitFor(() => expect(screen.queryByRole('button', { name: /Hủy đơn/ })).not.toBeInTheDocument());
  });

  it('returns an issued PO to draft after a required reason and then offers draft editing', async () => {
    order = { ...order, workflowStatus: 'OPEN', draftEdit: null, returnableToDraft: true };
    const draftLines = [{ id: lineId, rrLineId: 'rr-line', approvalId: 'approval-a', enteredQty: '70', enteredUomCode: 'BOX', priceUnit: 'PIECE', unitPurchasePrice: '15000' }];
    server.use(http.post('*/purchase-orders/:id/return-to-draft', async ({ request }) => {
      payloads.push(await request.json() as Record<string, unknown>);
      order = { ...order, version: 5, workflowStatus: 'DRAFT', returnableToDraft: false, draftEdit: { lines: draftLines } };
      return HttpResponse.json({ success: true, data: { id: poId, version: 5, workflowStatus: 'DRAFT' } });
    }));
    mount();
    fireEvent.click(await screen.findByRole('button', { name: /Đưa về nháp/ }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /Đưa về nháp/ }));
    expect(await within(dialog).findByText('Vui lòng nhập lý do đưa đơn về nháp.')).toBeInTheDocument();
    expect(payloads).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/Lý do đưa về nháp/), { target: { value: 'Đổi đơn giá' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Đưa về nháp/ }));
    await waitFor(() => expect(payloads).toHaveLength(1));
    expect(payloads[0]).toMatchObject({ expectedVersion: 4, reason: 'Đổi đơn giá' });
    expect(await screen.findByRole('button', { name: 'Sửa nháp' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Đưa về nháp/ })).not.toBeInTheDocument();
  });

  it('hides cancel and return-to-draft once the PO has linked documents, and hides return-to-draft for non-accountants', async () => {
    order = { ...order, workflowStatus: 'OPEN', draftEdit: null, cancellable: false, returnableToDraft: false };
    mount();
    expect(await screen.findByRole('button', { name: /Chốt thiếu/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Hủy đơn/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Đưa về nháp/ })).not.toBeInTheDocument();

    cleanup();
    order = { ...order, workflowStatus: 'OPEN', draftEdit: null, returnableToDraft: true };
    mount('owner', ['purchase_order:read', 'purchase_order:update']);
    await screen.findByText('Chờ nhận hàng');
    expect(screen.queryByRole('button', { name: /Đưa về nháp/ })).not.toBeInTheDocument();
  });

  it('closes the remainder in one step, capped by draft receipts, without requiring evidence', async () => {
    order = { ...order, workflowStatus: 'PARTIAL', draftEdit: null, cancellable: false,
      lines: [{ ...order.lines[0], receivedQtyBase: '200', outstandingQtyBase: '80', openDraftCommitmentQtyBase: '20' }] };
    server.use(
      http.get('*/purchase-documents/:id/evidence', () => HttpResponse.json({ success: true, data: { items: [] } })),
      http.post('*/purchase-orders/:id/close-remainder', async ({ request }) => {
        payloads.push(await request.json() as Record<string, unknown>);
        order = { ...order, version: 5, workflowStatus: 'CLOSED' };
        return HttpResponse.json({ success: true, data: { id: poId, version: 5, workflowStatus: 'CLOSED' } });
      }),
    );
    mount();
    fireEvent.click(await screen.findByRole('button', { name: /Chốt thiếu/ }));
    const dialog = await screen.findByRole('dialog');
    const qty = within(dialog).getByLabelText('Lượng chốt thiếu Gạch A');
    expect(qty).toHaveValue('60');
    fireEvent.change(qty, { target: { value: '61' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Chốt thiếu/ }));
    expect(await within(dialog).findByText('Tối đa 60')).toBeInTheDocument();
    fireEvent.change(qty, { target: { value: '60' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Chốt thiếu/ }));
    expect(await within(dialog).findByText('Vui lòng nhập lý do chốt thiếu.')).toBeInTheDocument();
    expect(payloads).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/Lý do chốt thiếu/), { target: { value: 'NCC ngừng sản xuất' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Chốt thiếu/ }));
    await waitFor(() => expect(payloads).toHaveLength(1));
    expect(payloads[0]).toMatchObject({ expectedVersion: 4, reason: 'NCC ngừng sản xuất', lines: [{ poLineId: lineId, qtyBase: '60' }] });
    expect(payloads[0]).not.toHaveProperty('evidenceIds');
  });

  it('refuses to close the remainder while a draft inspection is open', async () => {
    order = { ...order, workflowStatus: 'PARTIAL', draftEdit: null, cancellable: false, hasDraftInspection: true,
      lines: [{ ...order.lines[0], receivedQtyBase: '200', outstandingQtyBase: '80', openDraftCommitmentQtyBase: '0' }] };
    server.use(http.get('*/purchase-documents/:id/evidence', () => HttpResponse.json({ success: true, data: { items: [] } })));
    mount();
    fireEvent.click(await screen.findByRole('button', { name: /Chốt thiếu/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/còn phiếu kiểm nhận nháp/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /Chốt thiếu/ })).toBeDisabled();
  });

  it('shows reopen button only to accountant with update permission when reopenable is true', async () => {
    order = { ...order, workflowStatus: 'CLOSED', draftEdit: null, cancellable: false, reopenable: true };
    mount();
    expect(await screen.findByRole('button', { name: /Mở lại đơn/ })).toBeInTheDocument();

    for (const role of ['warehouse', 'owner', 'admin', 'sales']) {
      cleanup();
      mount(role);
      await screen.findByText('Đã đóng');
      expect(screen.queryByRole('button', { name: /Mở lại đơn/ })).not.toBeInTheDocument();
    }

    cleanup();
    mount('accountant', ['purchase_order:read']);
    await screen.findByText('Đã đóng');
    expect(screen.queryByRole('button', { name: /Mở lại đơn/ })).not.toBeInTheDocument();

    for (const reopenable of [false, undefined]) {
      cleanup();
      order = { ...order, reopenable };
      mount();
      await screen.findByText('Đã đóng');
      expect(screen.queryByRole('button', { name: /Mở lại đơn/ })).not.toBeInTheDocument();
    }
  });

  it('requires a reason before sending reopen request and submits expectedVersion, operationKey and reason', async () => {
    order = { ...order, workflowStatus: 'CLOSED', draftEdit: null, cancellable: false, reopenable: true };
    server.use(http.post('*/purchase-orders/:id/reopen', async ({ request }) => {
      payloads.push(await request.json() as Record<string, unknown>);
      order = { ...order, version: 5, workflowStatus: 'PARTIAL', reopenable: false };
      return HttpResponse.json({ success: true, data: { id: poId, version: 5, workflowStatus: 'PARTIAL' } });
    }));
    mount();

    fireEvent.click(await screen.findByRole('button', { name: /Mở lại đơn/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Chờ nhận hàng hoặc Đã nhận một phần/)).toBeInTheDocument();
    expect(within(dialog).queryByText(/Đang nhận hàng/)).not.toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: /Mở lại đơn/ }));
    expect(await within(dialog).findByText('Vui lòng nhập lý do mở lại đơn mua hàng.')).toBeInTheDocument();
    expect(payloads).toHaveLength(0);

    fireEvent.change(within(dialog).getByLabelText(/Lý do mở lại/), { target: { value: 'Hoàn tác phiếu nhập sai lô' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Mở lại đơn/ }));
    await waitFor(() => expect(payloads).toHaveLength(1));
    expect(payloads[0]).toMatchObject({
      expectedVersion: 4,
      operationKey: expect.any(String),
      reason: 'Hoàn tác phiếu nhập sai lô',
    });
    expect(payloads[0]).not.toHaveProperty('id');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.queryByRole('button', { name: /Mở lại đơn/ })).not.toBeInTheDocument());
    expect(await screen.findByText('Đã nhận một phần')).toBeInTheDocument();
  });

  it('retries an uncertain reopen failure with the exact same operationKey', async () => {
    order = { ...order, workflowStatus: 'CLOSED', draftEdit: null, cancellable: false, reopenable: true };
    server.use(http.post('*/purchase-orders/:id/reopen', async ({ request }) => {
      payloads.push(await request.json() as Record<string, unknown>);
      return HttpResponse.error();
    }));
    mount();

    fireEvent.click(await screen.findByRole('button', { name: /Mở lại đơn/ }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Lý do mở lại/), { target: { value: 'Nhận lại phần hàng hoàn tác' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Mở lại đơn/ }));

    const retry = await within(dialog).findByRole('button', { name: /Thử lại/ });
    expect(within(dialog).getByRole('button', { name: /Quay lại/ })).toBeDisabled();
    fireEvent.click(retry);

    await waitFor(() => expect(payloads).toHaveLength(2));
    expect(payloads[1]).toEqual(payloads[0]);
  });

  it('keeps the reopen dialog open and shows the error on 409 conflict', async () => {
    order = { ...order, workflowStatus: 'CLOSED', draftEdit: null, cancellable: false, reopenable: true };
    server.use(http.post('*/purchase-orders/:id/reopen', async ({ request }) => {
      payloads.push(await request.json() as Record<string, unknown>);
      return HttpResponse.json(
        { success: false, message: 'Đơn mua đã thay đổi. Vui lòng tải lại trang.' },
        { status: 409 },
      );
    }));
    mount();

    fireEvent.click(await screen.findByRole('button', { name: /Mở lại đơn/ }));
    const dialog = await screen.findByRole('dialog');
    const reasonInput = within(dialog).getByLabelText(/Lý do mở lại/);
    fireEvent.change(reasonInput, { target: { value: 'Mở lại sau hoàn tác' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Mở lại đơn/ }));

    await waitFor(() => expect(payloads).toHaveLength(1));
    expect(await screen.findAllByText('Đơn mua đã thay đổi. Vui lòng tải lại trang.')).toHaveLength(1);
    expect(within(dialog).queryByText('Đơn mua đã thay đổi. Vui lòng tải lại trang.')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(reasonInput).toHaveValue('Mở lại sau hoàn tác');
  });
});
