import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { PurchaseOrderDetailPage } from './PurchaseOrderDetailPage';
import type { PurchaseOrderDetail } from '../api/purchaseOrdersApi';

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
    draftEdit: { lines: [{ id: lineId, rrLineId: 'rr-line', approvalId: 'approval-a', enteredQty: '70', enteredUomCode: 'BOX' }] },
  };
  server.use(
    http.get('*/purchase-orders/:id', () => HttpResponse.json({ success: true, data: order })),
    http.get('*/purchase-orders/:id/receiving-trips', () => HttpResponse.json({ success: true, data: { items: [], total: 0 } })),
    http.get('*/po-inspections', () => HttpResponse.json({ success: true, data: { items: [], total: 0 } })),
    http.get('*/purchase-orders/:id/inspection-context', () => HttpResponse.json({ success: true, data: {
      purchaseOrder: { _id: poId, version: order.version, workflowStatus: order.workflowStatus }, lines: [], locations: [], quantities: [],
    } })),
    http.get('*/suppliers/names', () => HttpResponse.json({ success: true, data: [{ id: 'supplier-a', name: 'NCC A' }] })),
  );
});

afterEach(() => { cleanup(); localStorage.clear(); });

function mount(role = 'accountant', permissions = ['purchase_order:update', 'supplier:read', 'purchase_order:read']) {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role, permissions }));
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });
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
    fireEvent.click(await screen.findByRole('button', { name: 'Sửa PO nháp' }));
    const input = await screen.findByLabelText('Số lượng đặt mua Gạch A');
    expect(input).toHaveValue('70');
    fireEvent.change(input, { target: { value: '12.345678' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() => expect(payloads).toHaveLength(1));
    expect(payloads[0]).toMatchObject({ expectedVersion: 4, warehouseId: 'warehouse-a', supplierId: 'supplier-a',
      expectedOn: '2026-11-12T00:00:00.000Z', lines: [{ id: lineId, rrLineId: 'rr-line', approvalId: 'approval-a', enteredQty: '12.345678' }] });
    expect(payloads[0]).not.toHaveProperty('id');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await screen.findByText('Phiên bản: 5');
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận PO' }));
    expect(payloads).toHaveLength(1);
    expect(within(screen.getByRole('dialog')).getByText(/Thao tác này chưa tăng tồn kho/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận và mở nhận hàng' }));
    await waitFor(() => expect(payloads).toHaveLength(2));
    expect(payloads[1]).toMatchObject({ expectedVersion: 5 });
    expect(payloads[1].operationKey).not.toBe(payloads[0].operationKey);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Xác nhận PO' })).not.toBeInTheDocument());
    expect(await screen.findByText('Chờ nhận hàng')).toBeInTheDocument();
    cleanup();
    mount('warehouse', ['purchase_order:read', 'goods_receipt_inspection:read', 'goods_receipt_inspection:create']);
    expect(await screen.findByRole('button', { name: /Tạo phiếu kiểm hàng/ })).toBeInTheDocument();
  });

  it.each(['warehouse', 'owner', 'admin', 'sales'])('hides draft actions from %s even with update permission', async role => {
    mount(role);
    await screen.findByText('Bản nháp');
    expect(screen.queryByRole('button', { name: 'Sửa PO nháp' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xác nhận PO' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tạo phiếu kiểm hàng/ })).not.toBeInTheDocument();
  });

  it('hides actions without update permission or server draft access', async () => {
    mount('accountant', ['purchase_order:read']);
    await screen.findByText('Bản nháp');
    expect(screen.queryByRole('button', { name: 'Xác nhận PO' })).not.toBeInTheDocument();
    cleanup();
    order.draftEdit = null;
    mount();
    await screen.findByText('Bản nháp');
    expect(screen.queryByRole('button', { name: 'Sửa PO nháp' })).not.toBeInTheDocument();
  });

  it('validates positive quantities and keeps edits after a stale version error', async () => {
    server.use(http.put('*/purchase-orders/:id', async ({ request }) => {
      payloads.push(await request.json() as Record<string, unknown>);
      return HttpResponse.json({ success: false, message: 'PO đã thay đổi. Tải lại để kiểm tra phiên bản mới.' }, { status: 409 });
    }));
    mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Sửa PO nháp' }));
    const input = await screen.findByLabelText('Số lượng đặt mua Gạch A');
    fireEvent.change(input, { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await screen.findByText(/Nhập số lượng lớn hơn 0/);
    expect(payloads).toHaveLength(0);
    fireEvent.change(input, { target: { value: '80' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await screen.findByText('PO đã thay đổi. Tải lại để kiểm tra phiên bản mới.');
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
    fireEvent.click(await screen.findByRole('button', { name: action === 'save' ? 'Sửa PO nháp' : 'Xác nhận PO' }));
    fireEvent.click(screen.getByRole('button', { name: action === 'save' ? 'Lưu thay đổi' : 'Xác nhận và mở nhận hàng' }));
    const retry = await screen.findByRole('button', { name: action === 'save' ? 'Thử lưu lại cùng yêu cầu' : 'Thử xác nhận lại cùng yêu cầu' });
    fireEvent.click(retry);
    await waitFor(() => expect(payloads).toHaveLength(2));
    expect(payloads[1]).toEqual(payloads[0]);
    expect(screen.getByRole('button', { name: action === 'save' ? 'Hủy' : 'Quay lại' })).toBeDisabled();
  });

  it('splits draft line preserving existing id, omits id on new split line, sends notes, and validates against RR remaining limit', async () => {
    order = {
      ...order,
      replenishmentRequestId: 'rr-1',
      lines: [
        {
          ...order.lines[0],
          orderedQtyBase: '60',
          outstandingQtyBase: '60',
          note: 'Lô TA2311',
        },
      ],
      draftEdit: {
        lines: [
          {
            id: lineId,
            rrLineId: 'rr-line',
            approvalId: 'approval-a',
            enteredQty: '60',
            enteredUomCode: 'BOX',
            note: 'Lô TA2311',
          },
        ],
      },
    };

    server.use(
      http.get('*/replenishments/rr-1', () =>
        HttpResponse.json({
          success: true,
          data: {
            id: 'rr-1',
            documentNo: 'RR-1',
            lines: [
              {
                id: 'rr-line',
                approvedQtyBase: '70',
                conversionSnapshot: '1',
              },
            ],
            purchaseLineLinks: [
              {
                id: 'link-self',
                replenishmentLineId: 'rr-line',
                purchaseLineId: lineId,
                linkedQtyBase: '60',
                purchaseOrder: { id: poId, documentKind: 'PO', access: 'READABLE' },
              },
            ],
          },
        }),
      ),
      http.put('*/purchase-orders/:id', async ({ request }) => {
        payloads.push((await request.json()) as Record<string, unknown>);
        order = { ...order, version: 5 };
        return HttpResponse.json({ success: true, data: { id: poId, version: 5, workflowStatus: 'DRAFT' } });
      }),
    );

    mount('accountant', ['purchase_order:update', 'supplier:read', 'purchase_order:read', 'replenishment_request:read']);
    fireEvent.click(await screen.findByRole('button', { name: 'Sửa PO nháp' }));

    const qty1 = await screen.findByLabelText('Số lượng đặt mua Gạch A');
    const note1 = screen.getByLabelText('Ghi chú Gạch A');
    expect(note1).toHaveValue('Lô TA2311');

    fireEvent.change(qty1, { target: { value: '40' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tách dòng Gạch A' }));

    const qty2 = await screen.findByLabelText('Số lượng đặt mua Gạch A (dòng 2)');
    expect(qty2).toHaveValue('30');
    fireEvent.change(screen.getByLabelText('Ghi chú Gạch A (dòng 2)'), {
      target: { value: 'Lô TB2311' },
    });

    // Exceed limit (40 + 35 = 75 > 70)
    fireEvent.change(qty2, { target: { value: '35' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await screen.findByText(/vượt quá phần còn lại/i);
    expect(payloads).toHaveLength(0);

    // Fix back to valid sum (40 + 30 = 70)
    fireEvent.change(qty2, { target: { value: '30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));

    await waitFor(() => expect(payloads).toHaveLength(1));
    const sentLines = payloads[0].lines as Array<Record<string, unknown>>;
    expect(sentLines).toHaveLength(2);
    expect(sentLines[0]).toMatchObject({
      id: lineId,
      rrLineId: 'rr-line',
      approvalId: 'approval-a',
      enteredQty: '40',
      note: 'Lô TA2311',
    });
    expect(sentLines[1]).toEqual({
      rrLineId: 'rr-line',
      approvalId: 'approval-a',
      enteredQty: '30',
      unitPurchasePrice: '0',
      note: 'Lô TB2311',
    });
    expect(sentLines[1]).not.toHaveProperty('id');
  });
});
