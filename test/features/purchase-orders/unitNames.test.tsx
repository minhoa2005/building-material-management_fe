// Plan "Đơn vị tính lấy từ danh mục", Phần 3b (06/12/2026): PO screens show unit names, never a typed "Thùng".
// Written before the implementation: these cases fail until the PO mapping, orderedBaseNote and the progress table use the catalogue names.
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { uomCatalogue } from '@test/msw/uoms';
import { purchaseOrdersApi } from '@features/purchase-orders/api/purchaseOrdersApi';
import { orderedBaseNote } from '@features/purchase-orders/components/purchaseOrderLineUtils';
import { PurchaseOrderProgressTable } from '@features/purchase-orders/detail/components/PurchaseOrderProgressTable';
import type { PurchaseOrderDetail } from '@shared/types/purchase-orders/purchase-order.types';

beforeEach(() => { store.dispatch(baseApi.util.resetApiState()); });
afterEach(cleanup);

describe('PO unit names (Phần 3b)', () => {
  it('orderedBaseNote names the carton it is given and stays in base units without one', () => {
    expect(orderedBaseNote('14', 1, false, '100', 'Viên', 4, 'Hộp')).toBe('= 3 Hộp + 2 Viên');
    expect(orderedBaseNote('14', 1, false, '100', 'Viên', 4)).toBe('= 14 Viên');
  });

  it('list mapping keeps the fallback carton unit the BE returns', async () => {
    server.use(http.get('*/purchase-orders', () => HttpResponse.json({ success: true, data: { total: 1, page: 1, limit: 10, items: [{
      _id: 'po-1', documentNo: 'PO-UNIT-01', workflowStatus: 'DRAFT', version: 1, createdAt: '2026-12-06', header: { warehouseId: 'wh-1' },
      items: [{ _id: 'l1', lineNo: 1, productId: 'p1', qtyBase: '26', baseUnitSnapshot: 'PIECE', fallbackPiecesPerCarton: '4', fallbackPackageUnit: 'BOX' }],
    }] } })));
    const result = await store.dispatch(purchaseOrdersApi.endpoints.getPurchaseOrders.initiate({ page: 1, limit: 10 }));
    expect(result.data?.data.items[0].linePreview[0]).toMatchObject({ fallbackPiecesPerCarton: '4', fallbackPackageUnit: 'BOX' });
  });

  it('progress table names cartons from the snapshot, then the fallback unit, else shows base units only', async () => {
    server.use(uomCatalogue());
    const line = (lineId: string, extra: Record<string, unknown>) => ({
      lineId, lineNo: 1, product: { id: lineId, name: `Gạch ${lineId}`, sku: null }, baseUom: { id: 'PIECE', code: 'PIECE', name: null },
      orderedQtyBase: '26', confirmedQtyBase: null, receivedQtyBase: '0', outstandingQtyBase: '0', quantityState: 'KNOWN', ...extra,
    });
    const order = { lines: [
      line('A', { packagingSnapshot: { packageUnit: 'BOX', baseUnitsPerPackage: '5' } }),
      line('B', { packagingSnapshot: null, fallbackPiecesPerCarton: '4', fallbackPackageUnit: 'BOX' }),
      line('C', { packagingSnapshot: null, fallbackPiecesPerCarton: '4' }),
    ] } as unknown as PurchaseOrderDetail;
    render(<Provider store={store}><PurchaseOrderProgressTable order={order} quantities={[]} /></Provider>);

    const rowOf = (name: string) => screen.getAllByRole('row').find(row => row.textContent?.includes(name))?.textContent ?? '';
    await waitFor(() => expect(rowOf('Gạch A')).toContain('5 Hộp + 1 Viên'));
    expect(rowOf('Gạch B')).toContain('6 Hộp + 2 Viên');
    expect(rowOf('Gạch C')).toContain('26 Viên');
    const table = screen.getAllByRole('row').map(row => row.textContent).join(' ');
    expect(table).not.toContain('Thùng');
    expect(table).not.toContain('PIECE');
  });
});
