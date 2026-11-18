import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, expect, it } from 'vitest';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { OpeningStockPage } from './OpeningStockPage';

const grants = ['opening_stock:read', 'opening_stock:create', 'opening_stock:post'];
function show(path: string, role = 'owner') {
  localStorage.setItem('tile_erp_user', JSON.stringify({ id: 'owner-1', role, permissions: grants }));
  return render(<Provider store={store}><MemoryRouter initialEntries={[path]}><Routes><Route path="/settings/opening-stocks" element={<OpeningStockPage />} /><Route path="/settings/opening-stocks/:id" element={<OpeningStockPage />} /></Routes></MemoryRouter></Provider>);
}
afterEach(() => { cleanup(); store.dispatch(baseApi.util.resetApiState()); localStorage.clear(); });
function mockDocument(workflowStatus: string, items: Record<string, unknown>[] = []) {
  server.use(http.get('*/opening-stocks/TDK-1', () => HttpResponse.json({ data: { id: 'TDK-1', documentNo: 'TDK-1', createdBy: 'owner-1', version: 1, workflowStatus,
    header: { warehouseId: 'WH1', warehouseName: 'Kho A', openingAt: '2026-11-16T00:00:00Z', sourceDescription: 'Verified opening' }, items } })));
}
const openingItem = { _id: 'L1', sku: 'TEST', productNameSnapshot: 'Test tile', manufacturerLot: 'B1', tone: 'T1', calibre: 'C1', locationCode: 'TONDAU-NHAN',
  enteredQty: '8', enteredUnit: 'PIECE', qtyBase: '8', baseUnitSnapshot: 'PIECE', qualityStatus: 'GOOD', packagingState: 'SEALED' };
it('points posted opening stock to location movement for put-away', async () => {
  mockDocument('POSTED', [openingItem]); show('/settings/opening-stocks/TDK-1');
  expect(await screen.findByText(/Hàng đang ở khu tiếp nhận TONDAU-NHAN/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Điều chuyển vị trí' })).toHaveAttribute('href', '/location-moves');
  expect(screen.getByText(/T1 \/ C1/)).toBeInTheDocument();
});
it('does not ask to put away an empty-warehouse opening or a draft', async () => {
  mockDocument('POSTED'); show('/settings/opening-stocks/TDK-1');
  await screen.findByText(/Đã ghi tồn/);
  expect(screen.queryByText(/Hàng đang ở khu tiếp nhận/)).not.toBeInTheDocument();
  cleanup(); store.dispatch(baseApi.util.resetApiState());
  mockDocument('DRAFT', [openingItem]); show('/settings/opening-stocks/TDK-1');
  await screen.findByRole('button', { name: 'Xác nhận và ghi tồn' });
  expect(screen.queryByText(/Hàng đang ở khu tiếp nhận/)).not.toBeInTheDocument();
});
it('lets the Owner who created a draft confirm it', async () => {
  mockDocument('DRAFT'); show('/settings/opening-stocks/TDK-1');
  expect(await screen.findByRole('button', { name: 'Xác nhận và ghi tồn' })).toBeInTheDocument();
  expect(screen.queryByText(/khác người lập/)).not.toBeInTheDocument();
});
it('keeps a posted opening read-only', async () => {
  mockDocument('POSTED'); show('/settings/opening-stocks/TDK-1');
  await screen.findByText(/Đã ghi tồn/);
  expect(screen.queryByRole('button', { name: 'Xác nhận và ghi tồn' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Hủy nháp' })).not.toBeInTheDocument();
});
it('does not expose import controls to Warehouse Staff with stale grants', () => {
  show('/settings/opening-stocks', 'warehouse');
  expect(screen.getByText('Chỉ Chủ cửa hàng được sử dụng chức năng tồn đầu kỳ.')).toBeInTheDocument();
  expect(screen.queryByText('Chọn file Excel')).not.toBeInTheDocument();
});
it('locks import controls when all available warehouses have been initialized', async () => {
  server.use(http.get('*/opening-stocks/options', () => HttpResponse.json({ data: { warehouses: [{ id: 'WH1', code: 'WH1', name: 'Kho A', initialized: true }], categories: [], units: [] } })),
    http.get('*/opening-stocks', () => HttpResponse.json({ data: { items: [], total: 0 } })));
  show('/settings/opening-stocks');
  expect(await screen.findByText('Các kho đã khởi tạo tồn đầu kỳ. Chỉ có thể xem lại; không được nhập tồn đầu lần nữa.')).toBeInTheDocument();
  expect(screen.queryByText('Chọn file Excel')).not.toBeInTheDocument();
});
it('opens the import modal with a searchable warehouse list and file picker', async () => {
  server.use(http.get('*/opening-stocks/options', () => HttpResponse.json({ data: { warehouses: [{ id: 'WH1', code: 'WH1', name: 'Kho A', initialized: false }, { id: 'WH2', code: 'WH2', name: 'Kho B', initialized: true }], categories: [], units: [] } })),
    http.get('*/opening-stocks', () => HttpResponse.json({ data: { items: [], total: 0 } })));
  show('/settings/opening-stocks');
  const dialog = await screen.findByRole('dialog', { name: 'Nhập tồn đầu từ Excel' });
  const select = within(dialog).getByRole('combobox', { name: 'Kho tồn đầu' });
  fireEvent.change(select, { target: { value: 'Kho A' } });
  expect(await screen.findByTitle('WH1 — Kho A')).toBeInTheDocument();
  expect(within(dialog).getByRole('button', { name: /Chọn file Excel/ })).toBeInTheDocument();
  expect(within(dialog).getByRole('button', { name: 'Kiểm tra dữ liệu' })).toBeDisabled();
});
