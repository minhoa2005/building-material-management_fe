import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PurchaseOrderDetailPage } from './PurchaseOrderDetailPage';
import { Provider } from 'react-redux';
import { store } from '@app/store';
import { http, HttpResponse } from 'msw';
import { server } from '../../../test/msw/server';

const query = vi.hoisted(() => vi.fn());
vi.mock('../api/purchaseOrdersApi', async (importOriginal) => ({
  ...await importOriginal<typeof import('../api/purchaseOrdersApi')>(),
  useGetPurchaseOrderQuery: query,
}));
function renderPage() {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'accountant', permissions: ['purchase_order:read'] }));
  server.use(http.get('*/po-inspections',()=>HttpResponse.json({success:true,data:{items:[],total:0}})));
  server.use(http.get('*/purchase-orders/:id/inspection-context',()=>HttpResponse.json({success:true,data:{lines:[],quantities:[],locations:[]}})));
  return render(<Provider store={store}><MemoryRouter initialEntries={['/purchase-orders/abc']}><Routes>
    <Route path="/purchase-orders/:id" element={<PurchaseOrderDetailPage />} />
  </Routes></MemoryRouter></Provider>);
}
afterEach(() => { cleanup(); query.mockReset(); });
describe('purchase order detail', () => {
  it('shows API data and preserves incomplete quantities', () => {
    query.mockReturnValue({ data: { data: {
      id: 'abc', documentNo: 'PO-123', supplier: { name: 'NCC A' }, warehouse: { name: 'Kho A' },
      workflowStatus: 'OPEN', createdAt: null, expectedOn: null, version: 1, outstandingStatus: 'UNKNOWN',
      lines: [{ lineId: 'line1', product: { id: 'p', name: 'Gạch A', sku: 'SKU' }, baseUom: { name: 'Viên' },
        orderedQtyBase: '100', confirmedQtyBase: null, receivedQtyBase: null, outstandingQtyBase: null, quantityState: 'INCOMPLETE' }],
    } }, refetch: vi.fn() });
    renderPage();
    expect(query).toHaveBeenCalledWith('abc', { skip: false });
    expect(screen.getByRole('heading',{name:'Đơn mua hàng PO-123'})).toBeInTheDocument();
    expect(screen.getByText('Gạch A')).toBeInTheDocument();
    expect(screen.getByText('Chưa đủ căn cứ')).toBeInTheDocument();
    expect(screen.queryByText('Không tìm thấy đơn mua hàng')).not.toBeInTheDocument();
  });
  it.each([[404, 'Không tìm thấy đơn mua hàng'], [403, 'Bạn không có quyền xem đơn mua hàng này'], [500, 'Không thể tải đơn mua hàng']])('distinguishes HTTP %s', (status, title) => {
    query.mockReturnValue({ error: { status }, refetch: vi.fn() });
    renderPage();
    expect(screen.getByText(title)).toBeInTheDocument();
  });
});
