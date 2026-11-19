import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { delay, http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { stocktakeApi, type Count, type Stocktake } from './api';
import { LiveStocktakePage } from './live';

const count = (id: string, snapshotId: string, quantity: string, attemptNo = 1): Count => ({
  id, snapshotId, locationId: 'l1', targetType: 'STOCK', countedQtyBase: quantity, attemptNo,
  countedAt: '2026-11-15T01:10:00Z',
});
const fixture = (changes: Partial<Stocktake> = {}): Stocktake => ({
  id: 'st-1', _id: 'st-1', documentNo: 'KK-TEST-261115-000001', workflowStatus: 'RECONCILING', version: 2,
  createdAt: '2026-11-15T01:00:00Z',
  header: { warehouseId: 'w1', cutoffAt: '2026-11-15T01:00:00Z', scopeVersion: 1, scopeLocationIds: ['l1', 'l2'], assignedCounterIds: ['worker'] },
  lookups: {
    warehouses: [{ id: 'w1', code: 'WH-T', name: 'Kho thử nghiệm' }],
    locations: [{ id: 'l1', warehouseId: 'w1', code: 'A-01', name: 'Kệ thử nghiệm' }, { id: 'l2', warehouseId: 'w1', code: 'A-02', name: 'Kệ trống' }],
    batches: [{ id: 'b1', productId: 'p1', manufacturerLot: 'LOT-TEST' }],
    products: [{ id: 'p1', sku: 'SKU-TEST', name: 'Gạch thử nghiệm' }],
  },
  snapshots: [{ id: 's1', locationId: 'l1', batchId: 'b1', ownerType: 'STORE', qualityStatus: 'GOOD', bookQtyBase: '10.25', baseUnitSnapshot: 'Viên', origin: 'BOOK' }],
  counts: [], resolutionPlans: [], locks: [{ id: 'lock1', locationId: 'l1', status: 'LOCKED' }],
  ...changes,
});
const setUser = (permissions = ['stocktake:read']) => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ id: 'reader', role: 'warehouse', permissions }));
  window.dispatchEvent(new Event('storage'));
};
function renderPage() {
  return render(<Provider store={store}><MemoryRouter initialEntries={['/stocktakes/st-1']}>
    <Link to="/stocktakes/st-2">Next stocktake</Link>
    <Routes><Route path="/stocktakes/:id" element={<LiveStocktakePage/>}/></Routes>
  </MemoryRouter></Provider>);
}
function respond(doc = fixture()) {
  server.use(http.get('*/stocktakes/:id', () => HttpResponse.json({ data: doc })));
}
afterEach(() => {
  cleanup();
  localStorage.clear();
  store.dispatch(baseApi.util.resetApiState());
});

describe('UC-94 stocktake details', () => {
  it('uses authorized metadata without inventory requests and shows missing count separately from explicit zero', async () => {
    let inventoryRequests = 0;
    server.use(http.get('*/inventory/options', () => { inventoryRequests++; return HttpResponse.json({}, { status: 403 }); }));
    const doc = fixture();
    doc.snapshots.push({ ...doc.snapshots[0], id: 's2', qualityStatus: 'DAMAGED', bookQtyBase: '0', origin: 'DISCOVERED' });
    doc.counts = [count('zero', 's2', '0')];
    respond(doc);
    setUser();
    renderPage();
    expect(await screen.findByRole('heading', { name: /KK-TEST/ })).toBeInTheDocument();
    expect(screen.getByText('WH-T · Kho thử nghiệm')).toBeInTheDocument();
    expect(screen.getAllByText('SKU-TEST · Gạch thử nghiệm · Lô LOT-TEST')).toHaveLength(2);
    expect(screen.getByText('08:00:00 15/11/2026')).toBeInTheDocument();
    expect(screen.getByText('Chưa đếm')).toBeInTheDocument();
    expect(screen.getByText('Khớp')).toBeInTheDocument();
    expect(screen.getAllByText('Viên').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /^Lưu số đếm/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nhập kèm ghi chú' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Chốt kiểm kê' })).not.toBeInTheDocument();
    expect(inventoryRequests).toBe(0);
  });

  it('shows ordered recount history with selected-versus-latest markers and no evidence links', async () => {
    const doc = fixture({ counts: [count('c2', 's1', '10.25', 2), { ...count('c1', 's1', '9.75'), conditionNote: 'Mẻ cạnh', evidenceIds: ['private-evidence'] }] });
    doc.counts[0].recountReason = 'Kiểm tra lại vị trí';
    doc.header.selectedCounts = [{ snapshotId: 's1', countId: 'c1' }];
    respond(doc);
    setUser();
    renderPage();
    expect(await screen.findByText('-0.5')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Xem lịch sử đếm' }));
    const history = await screen.findByRole('region', { name: 'Lịch sử đếm' });
    expect(within(history).getByText('Đang dùng đối chiếu')).toBeInTheDocument();
    expect(within(history).getByText('Mới nhất')).toBeInTheDocument();
    expect(within(history).getByText('Mẻ cạnh')).toBeInTheDocument();
    expect(within(history).getByText('Kiểm tra lại vị trí')).toBeInTheDocument();
    const rows = within(history).getAllByRole('row');
    expect(rows[1].textContent).toContain('Lần 1');
    expect(rows[2].textContent).toContain('Lần 2');
    expect(within(history).queryByRole('link')).not.toBeInTheDocument();
    expect(document.body.textContent).not.toContain('private-evidence');
  });

  it('hides frozen values and variance in both DOM and the detail cache while counting', async () => {
    respond(fixture({ workflowStatus: 'COUNTING', counts: [count('c1', 's1', '9.75')] }));
    setUser();
    renderPage();
    await screen.findByRole('heading', { name: /KK-TEST/ });
    fireEvent.click(screen.getByRole('button', { name: 'Xem lịch sử đếm' }));
    expect(await screen.findByText('Lịch sử đếm / đếm lại')).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('10.25');
    expect(screen.queryByText('Sổ (đóng băng)')).not.toBeInTheDocument();
    expect(screen.queryByText('Chênh lệch')).not.toBeInTheDocument();
    expect(stocktakeApi.endpoints.stocktakeDetail.select('st-1')(store.getState()).data?.snapshots[0].bookQtyBase).toBeUndefined();
  });

  it('does not conclude a match or offer direct closure when the frozen quantity is missing', async () => {
    const doc = fixture({ counts: [count('c1', 's1', '0'), { ...count('e', 's1', '0'), snapshotId: null, targetType: 'EMPTY_LOCATION', locationId: 'l2' }] });
    delete doc.snapshots[0].bookQtyBase;
    respond(doc);
    setUser(['stocktake:read', 'stock_adjustment:post']);
    renderPage();
    expect(await screen.findByText('Chưa đối chiếu')).toBeInTheDocument();
    expect(screen.queryByText('Khớp')).not.toBeInTheDocument();
    expect(screen.queryByText(/Số đếm khớp số sổ/)).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Chốt/ })).not.toBeInTheDocument();
  });

  it('retains the scope with no snapshots and does not invent empty confirmations', async () => {
    respond(fixture({ workflowStatus: 'PLANNED', snapshots: [], locks: [] }));
    setUser();
    renderPage();
    expect(await screen.findByText('Chưa kích hoạt: chưa chụp snapshot số sổ')).toBeInTheDocument();
    expect(screen.getByText('A-02 · Kệ trống')).toBeInTheDocument();
    expect(screen.queryByText(/Đã xác nhận trống/)).not.toBeInTheDocument();
  });

  it('preserves missing catalogue references as unavailable without an inventory fallback', async () => {
    respond(fixture({ lookups: undefined }));
    setUser(['stocktake:read', 'inventory:read']);
    renderPage();
    expect(await screen.findByText(/Kho chưa có thông tin/)).toBeInTheDocument();
    expect(screen.getByText(/Lô chưa có thông tin/)).toBeInTheDocument();
  });

  it('does not request protected data without permission', async () => {
    let requests = 0;
    server.use(http.get('*/stocktakes/:id', () => { requests++; return HttpResponse.json({ data: fixture() }); }));
    setUser([]);
    renderPage();
    expect(await screen.findByText('Bạn không có quyền xem đợt kiểm kê')).toBeInTheDocument();
    expect(requests).toBe(0);
    expect(screen.queryByRole('heading', { name: /KK-TEST/ })).not.toBeInTheDocument();
  });

  it.each([403, 404])('shows a safe %s state with no protected record', async status => {
    server.use(http.get('*/stocktakes/:id', () => HttpResponse.json({ message: 'Private record' }, { status })));
    setUser();
    renderPage();
    expect(await screen.findByText(status === 403 ? 'Bạn không có quyền xem đợt kiểm kê này' : 'Không tìm thấy đợt kiểm kê')).toBeInTheDocument();
    expect(within(screen.getByRole('main')).queryByText('Private record')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thử lại' })).not.toBeInTheDocument();
  });

  it('shows loading then recovers from a failed request by explicit retry', async () => {
    let requests = 0;
    server.use(http.get('*/stocktakes/:id', async () => {
      await delay(80);
      return ++requests === 1 ? HttpResponse.json({ message: 'Read unavailable' }, { status: 500 }) : HttpResponse.json({ data: fixture() });
    }));
    setUser();
    renderPage();
    expect(screen.getByRole('status', { name: 'Đang tải chi tiết kiểm kê' })).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByRole('heading', { name: /KK-TEST/ })).toBeInTheDocument();
    expect(requests).toBe(2);
  });

  it('hides the previous record while another record is loading and remains hidden on 404', async () => {
    server.use(http.get('*/stocktakes/:id', async ({ params }) => {
      if (params.id === 'st-1') return HttpResponse.json({ data: fixture() });
      await delay(100);
      return HttpResponse.json({}, { status: 404 });
    }));
    setUser();
    renderPage();
    await screen.findByRole('heading', { name: /KK-TEST/ });
    fireEvent.click(screen.getByRole('link', { name: 'Next stocktake' }));
    expect(screen.queryByRole('heading', { name: /KK-TEST/ })).not.toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Đang tải chi tiết kiểm kê' })).toBeInTheDocument();
    expect(await screen.findByText('Không tìm thấy đợt kiểm kê')).toBeInTheDocument();
  });

  it('removes rendered protected details when read permission is lost', async () => {
    respond();
    setUser();
    renderPage();
    await screen.findByRole('heading', { name: /KK-TEST/ });
    act(() => setUser([]));
    await waitFor(() => expect(screen.queryByRole('heading', { name: /KK-TEST/ })).not.toBeInTheDocument());
    expect(screen.getByText('Bạn không có quyền xem đợt kiểm kê')).toBeInTheDocument();
  });
});
