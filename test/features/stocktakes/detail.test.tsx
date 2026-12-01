import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { delay, http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { stocktakeApi, type Count, type Snapshot, type Stocktake, type StocktakeLine } from '@features/stocktakes/api';
import { subDecimal } from '@features/stocktakes/decimal';
import { LiveStocktakePage } from '@features/stocktakes/live';

const count = (id: string, snapshotId: string, quantity: string, attemptNo = 1): Count => ({
  id, snapshotId, locationId: 'l1', targetType: 'STOCK', countedQtyBase: quantity, attemptNo,
  countedAt: '2026-11-15T01:10:00Z',
});
/** Mirrors the server `lines[]`: one line per snapshot with its attempts (oldest first) and the difference of the newest. */
const linesOf = (snapshots: Snapshot[], counts: Count[]): StocktakeLine[] => snapshots.map(snap => {
  const attempts = counts.filter(c => c.snapshotId === snap.id).sort((a, b) => a.attemptNo - b.attemptNo);
  const latest = attempts[attempts.length - 1];
  const diff = latest ? subDecimal(latest.countedQtyBase, snap.bookQtyBase ?? '0') : null;
  return {
    snapshotId: snap.id, origin: snap.origin, locationId: snap.locationId, batchId: snap.batchId, productId: 'p1', sku: 'SKU-TEST', productName: 'Gạch thử nghiệm', manufacturerLot: 'LOT-TEST',
    qualityStatus: snap.qualityStatus, ownerType: snap.ownerType, uomCode: 'PIECE', uomName: 'Viên', bookQtyBase: snap.bookQtyBase ?? '0', countedQtyBase: latest?.countedQtyBase ?? null,
    differenceBase: diff, latestCountId: latest?.id ?? null, attemptCount: attempts.length, status: !latest ? 'NOT_COUNTED' : diff === '0' ? 'MATCHED' : 'DIFFERENCE',
    attempts: attempts.map(a => ({ countId: a.id, attemptNo: a.attemptNo, countedQtyBase: a.countedQtyBase, recountReason: a.recountReason ?? null, countedAt: a.countedAt })), settlement: null, recount: null,
  };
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
  lines: changes.lines ?? linesOf(changes.snapshots ?? [{ id: 's1', locationId: 'l1', batchId: 'b1', ownerType: 'STORE', qualityStatus: 'GOOD', bookQtyBase: '10.25', baseUnitSnapshot: 'Viên', origin: 'BOOK' }], changes.counts ?? []),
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
    doc.lines = linesOf(doc.snapshots, doc.counts);
    respond(doc);
    setUser();
    renderPage();
    expect(await screen.findByRole('heading', { name: /KK-TEST/ })).toBeInTheDocument();
    expect(screen.getByText('WH-T, Kho thử nghiệm')).toBeInTheDocument();
    expect(screen.getAllByText('LOT-TEST')).toHaveLength(2);
    expect(screen.getByText('08:00:00 15/11/2026')).toBeInTheDocument();
    expect(screen.getByText('Chưa đếm')).toBeInTheDocument();
    expect(screen.getAllByText('Khớp').length).toBeGreaterThan(0);
    // Book quantity with its unit, in the vi-VN number format.
    expect(screen.getByText('10,25 Viên')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Duyệt|Yêu cầu đếm lại/ })).not.toBeInTheDocument();
    expect(inventoryRequests).toBe(0);
  });

  it('shows the ordered attempts of a line with the recount reason and no evidence links', async () => {
    const doc = fixture({ counts: [count('c2', 's1', '10.25', 2), { ...count('c1', 's1', '9.75'), conditionNote: 'Mẻ cạnh', evidenceIds: ['private-evidence'] }] });
    doc.counts[0].recountReason = 'Kiểm tra lại vị trí';
    doc.lines = linesOf(doc.snapshots, doc.counts);
    respond(doc);
    setUser();
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Xem lịch sử đếm' }));
    const history = await screen.findByRole('list', { name: 'Lịch sử đếm của dòng' });
    const items = within(history).getAllByRole('listitem');
    expect(items[0].textContent).toContain('Lần 1');
    expect(items[0].textContent).toContain('9,75 Viên');
    expect(items[1].textContent).toContain('Lần 2');
    expect(items[1].textContent).toContain('Kiểm tra lại vị trí');
    expect(within(history).queryByRole('link')).not.toBeInTheDocument();
    expect(document.body.textContent).not.toContain('private-evidence');
  });

  it('shows frozen values and variance with their unit while counting, in the DOM and the detail cache (no blind count)', async () => {
    respond(fixture({ workflowStatus: 'COUNTING', counts: [count('c1', 's1', '9.75')] }));
    setUser();
    renderPage();
    await screen.findByRole('heading', { name: /KK-TEST/ });
    expect(await screen.findByText('10,25 Viên')).toBeInTheDocument();
    expect(screen.getByText('-0,5 Viên')).toBeInTheDocument();
    expect(stocktakeApi.endpoints.stocktakeDetail.select('st-1')(store.getState()).data?.snapshots[0].bookQtyBase).toBe('10.25');
  });

  it('retains the scope with no snapshots and does not invent empty confirmations', async () => {
    respond(fixture({ workflowStatus: 'PLANNED', snapshots: [], locks: [] }));
    setUser();
    renderPage();
    expect((await screen.findAllByText('Chưa kích hoạt: chưa có số sổ')).length).toBeGreaterThan(0);
    expect(screen.getByText('A-02, Kệ trống')).toBeInTheDocument();
    expect(screen.queryByText(/Đã xác nhận trống/)).not.toBeInTheDocument();
  });

  it('preserves missing catalogue references as unavailable without an inventory fallback', async () => {
    respond(fixture({ lookups: undefined }));
    setUser(['stocktake:read', 'inventory:read']);
    renderPage();
    expect(await screen.findByText(/Kho chưa có thông tin/)).toBeInTheDocument();
    expect(screen.getAllByText(/Vị trí chưa có thông tin/).length).toBeGreaterThan(0);
  });

  it('does not request protected data without permission', async () => {
    let requests = 0;
    server.use(http.get('*/stocktakes/:id', () => { requests++; return HttpResponse.json({ data: fixture() }); }));
    setUser([]);
    renderPage();
    expect(await screen.findByText('Bạn không có quyền xem phiếu kiểm kho')).toBeInTheDocument();
    expect(requests).toBe(0);
    expect(screen.queryByRole('heading', { name: /KK-TEST/ })).not.toBeInTheDocument();
  });

  it.each([403, 404])('shows a safe %s state with no protected record', async status => {
    server.use(http.get('*/stocktakes/:id', () => HttpResponse.json({ message: 'Private record' }, { status })));
    setUser();
    renderPage();
    expect(await screen.findByText(status === 403 ? 'Bạn không có quyền xem phiếu kiểm kho này' : 'Không tìm thấy phiếu kiểm kho')).toBeInTheDocument();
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
    expect(screen.getByRole('status', { name: 'Đang tải chi tiết phiếu kiểm kho' })).toBeInTheDocument();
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
    expect(screen.getByRole('status', { name: 'Đang tải chi tiết phiếu kiểm kho' })).toBeInTheDocument();
    expect(await screen.findByText('Không tìm thấy phiếu kiểm kho')).toBeInTheDocument();
  });

  it('removes rendered protected details when read permission is lost', async () => {
    respond();
    setUser();
    renderPage();
    await screen.findByRole('heading', { name: /KK-TEST/ });
    act(() => setUser([]));
    await waitFor(() => expect(screen.queryByRole('heading', { name: /KK-TEST/ })).not.toBeInTheDocument());
    expect(screen.getByText('Bạn không có quyền xem phiếu kiểm kho')).toBeInTheDocument();
  });
});
