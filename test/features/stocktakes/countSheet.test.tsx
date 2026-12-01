import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import type { Stocktake } from '@features/stocktakes/api';
import type { CountSheet } from '@features/stocktakes/countSheetApi';
import { LiveStocktakePage } from '@features/stocktakes/live';

const printSpy = vi.spyOn(window, 'print');

const fixture = (workflowStatus: string): Stocktake => ({
  id: 'st-1', _id: 'st-1', documentNo: 'KK-TEST-261115-000001', workflowStatus, version: 2,
  createdAt: '2026-11-15T01:00:00Z',
  header: { warehouseId: 'w1', cutoffAt: '2026-11-15T01:00:00Z', scopeVersion: 1, scopeLocationIds: ['l1', 'l2'], assignedCounterIds: ['worker'] },
  lookups: {
    warehouses: [{ id: 'w1', code: 'WH-T', name: 'Kho thử nghiệm' }],
    locations: [{ id: 'l1', warehouseId: 'w1', code: 'A-01', name: 'Kệ thử nghiệm' }, { id: 'l2', warehouseId: 'w1', code: 'A-02', name: 'Kệ trống' }],
    batches: [{ id: 'b1', productId: 'p1', manufacturerLot: 'LOT-TEST' }],
    products: [{ id: 'p1', sku: 'SKU-TEST', name: 'Gạch thử nghiệm' }],
  },
  snapshots: [{ id: 's1', locationId: 'l1', batchId: 'b1', ownerType: 'STORE', qualityStatus: 'GOOD', bookQtyBase: '777', baseUnitSnapshot: 'Viên', origin: 'BOOK' }],
  counts: [], resolutionPlans: [], lines: [], locks: [{ id: 'lock1', locationId: 'l1', status: 'LOCKED' }],
});

// Rows carry the frozen book quantity and the unit (since 22/11/2026); counts and variance never appear.
const sheet = (): CountSheet => ({
  stocktake: { id: 'st-1', documentNo: 'KK-TEST-261115-000001', workflowStatus: 'COUNTING', scopeVersion: 1, cutoffAt: '2026-11-15T01:00:00Z', activatedAt: '2026-11-15T01:00:00Z' },
  warehouse: { id: 'w1', code: 'WH-T', name: 'Kho thử nghiệm' },
  counters: [{ id: 'worker', username: 'worker', fullName: 'Nhân viên đếm' }],
  locations: [
    { locationId: 'l1', code: 'A-01', name: 'Kệ thử nghiệm', emptyConfirmation: false, rows: [
      { snapshotId: 's1', productId: 'p1', sku: 'SKU-TEST', productName: 'Gạch thử nghiệm', batchId: 'b1', manufacturerLot: 'LOT-TEST', qualityStatus: 'GOOD', ownerType: 'STORE', ownerId: null, owner: null, baseUnit: 'Viên', uomName: 'Viên', bookQtyBase: '777' },
      { snapshotId: 's2', productId: 'p2', sku: 'SKU-KHACH', productName: 'Gạch khách gửi', batchId: 'b2', manufacturerLot: 'LOT-KHACH', qualityStatus: 'DAMAGED', ownerType: 'CUSTOMER', ownerId: 'c1', owner: { code: 'KH-01', name: 'Khách A' }, baseUnit: 'Hộp' },
    ] },
    { locationId: 'l2', code: 'A-02', name: 'Kệ trống', emptyConfirmation: true, rows: [] },
  ],
});

let requests: { method: string; path: string }[] = [];
const sheetCalls = () => requests.filter(r => r.path.endsWith('/count-sheet'));

function respond(workflowStatus: string, sheetResponse: () => Response = () => HttpResponse.json({ success: true, data: sheet() })) {
  server.use(
    http.get('*/stocktakes/:id', () => HttpResponse.json({ data: fixture(workflowStatus) })),
    http.get('*/stocktakes/:id/count-sheet', sheetResponse),
  );
}
const setUser = (role: string, id: string, permissions: string[]) => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ id, role, permissions }));
  window.dispatchEvent(new Event('storage'));
};
const base = ['stocktake:read', 'stocktake:export'];
const refusal = () => screen.queryAllByRole('alert').find(a => a.classList.contains('ant-alert') && a.textContent?.includes('Bạn không được giao thực hiện phiếu kiểm kho này'));
const printButton = () => screen.queryByRole('button', { name: /In phiếu đếm/ });
async function renderPage() {
  render(<Provider store={store}><MemoryRouter initialEntries={['/stocktakes/st-1']}>
    <Routes><Route path="/stocktakes/:id" element={<LiveStocktakePage/>}/></Routes>
  </MemoryRouter></Provider>);
  await screen.findByRole('heading', { name: /KK-TEST/ });
}

beforeEach(() => {
  requests = [];
  printSpy.mockReset();
  server.events.on('request:start', ({ request }) => requests.push({ method: request.method, path: new URL(request.url).pathname }));
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  server.events.removeAllListeners();
  store.dispatch(baseApi.util.resetApiState());
  document.documentElement.classList.remove('count-sheet-printing');
});

describe('UC-121 count sheet print action', () => {
  it('is hidden without stocktake:export', async () => {
    respond('COUNTING');
    setUser('warehouse', 'worker', ['stocktake:read', 'stocktake:update']);
    await renderPage();
    expect(printButton()).not.toBeInTheDocument();
  });

  it('is hidden for staff who are not assigned counters, but offered to the Owner and to assigned counters', async () => {
    respond('COUNTING');
    setUser('warehouse', 'stranger', base);
    await renderPage();
    expect(printButton()).not.toBeInTheDocument();
    cleanup();
    setUser('warehouse', 'worker', base);
    await renderPage();
    expect(printButton()).toBeInTheDocument();
    cleanup();
    setUser('owner', 'owner-1', base);
    await renderPage();
    expect(printButton()).toBeInTheDocument();
  });

  it.each(['PLANNED', 'CANCELLED'])('is hidden on a %s session even for the Owner', async status => {
    respond(status);
    setUser('owner', 'owner-1', base);
    await renderPage();
    expect(printButton()).not.toBeInTheDocument();
  });

  it('fetches only on click and prints the count sheet with blank cells, empty-location line and found-item rows', async () => {
    printSpy.mockImplementation(() => {});
    respond('COUNTING');
    setUser('warehouse', 'worker', base);
    await renderPage();
    expect(sheetCalls()).toHaveLength(0);
    fireEvent.click(printButton()!);
    const doc = await screen.findByRole('article', { name: 'Phiếu đếm kiểm kho' });
    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
    expect(sheetCalls()).toHaveLength(1);
    expect(document.documentElement).toHaveClass('count-sheet-printing');
    expect(doc.parentElement).toHaveClass('count-sheet-print');
    expect(doc.parentElement?.parentElement).toBe(document.body);

    const view = within(doc);
    expect(view.getByText('KK-TEST-261115-000001')).toBeInTheDocument();
    expect(view.getByText('WH-T, Kho thử nghiệm')).toBeInTheDocument();
    expect(view.getByText('Nhân viên đếm')).toBeInTheDocument();
    expect(view.getByText(/15\/11\/2026/)).toBeInTheDocument();

    const location = within(view.getByRole('region', { name: 'Vị trí A-01' }));
    expect(location.getByRole('columnheader', { name: 'Số lượng thực đếm' })).toBeInTheDocument();
    expect(location.getByRole('columnheader', { name: 'Ghi chú tình trạng' })).toBeInTheDocument();
    const [, soldRow, guestRow] = location.getAllByRole('row');
    expect(within(soldRow).getByText('SKU-TEST')).toBeInTheDocument();
    expect(within(soldRow).getByText('LOT-TEST')).toBeInTheDocument();
    expect(within(soldRow).queryByText('Đạt')).not.toBeInTheDocument();
    expect(within(soldRow).queryByText('Cửa hàng')).not.toBeInTheDocument();
    expect(within(soldRow).getByText('777 Viên')).toBeInTheDocument();
    expect(within(guestRow).getByText('Khách hàng, Khách A')).toBeInTheDocument();
    expect(within(guestRow).getByText('Hư hỏng')).toBeInTheDocument();
    // Count and note cells are the last two cells and stay blank.
    for (const row of [soldRow, guestRow]) {
      const cells = within(row).getAllByRole('cell');
      expect(cells).toHaveLength(5);
      expect(cells[3]).toBeEmptyDOMElement();
      expect(cells[4]).toBeEmptyDOMElement();
    }

    const empty = within(view.getByRole('region', { name: 'Vị trí A-02' }));
    expect(empty.getByText(/Xác nhận vị trí trống/)).toBeInTheDocument();
    expect(empty.queryByRole('columnheader', { name: 'Số lượng tồn' })).not.toBeInTheDocument();

    const found = within(view.getByRole('region', { name: 'Hàng phát hiện ngoài sổ tại A-01' }));
    expect(found.getAllByRole('row').length).toBeGreaterThan(3);

    // The sheet shows the book quantity with its unit but no variance, and no blind-count wording.
    expect(doc.textContent).not.toMatch(/Chênh lệch|đếm mù/);
    expect(view.getByText(/Ghi số lượng thực đếm vào ô trống/)).toBeInTheDocument();
  });

  it('leaves the print layout when printing ends and changes nothing on the server', async () => {
    printSpy.mockImplementation(() => {});
    respond('COUNTING');
    setUser('warehouse', 'worker', base);
    await renderPage();
    for (let attempt = 1; attempt <= 2; attempt++) {
      fireEvent.click(printButton()!);
      expect(await screen.findByRole('article', { name: 'Phiếu đếm kiểm kho' })).toBeInTheDocument();
      await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(attempt));
      window.dispatchEvent(new Event('afterprint'));
      await waitFor(() => expect(screen.queryByRole('article', { name: 'Phiếu đếm kiểm kho' })).not.toBeInTheDocument());
      expect(document.documentElement).not.toHaveClass('count-sheet-printing');
    }
    // Printing twice is two fresh reads and nothing else was written.
    expect(sheetCalls()).toHaveLength(2);
    expect(requests.filter(r => r.method !== 'GET')).toEqual([]);
  });

  it('shows the server refusal, does not print, and retries without side effects', async () => {
    printSpy.mockImplementation(() => {});
    let attempts = 0;
    respond('COUNTING', () => ++attempts === 1
      ? HttpResponse.json({ success: false, message: 'Bạn không được giao thực hiện phiếu kiểm kho này' }, { status: 403 })
      : HttpResponse.json({ success: true, data: sheet() }));
    setUser('warehouse', 'worker', base);
    await renderPage();
    fireEvent.click(printButton()!);
    await waitFor(() => expect(refusal()).toBeInTheDocument());
    expect(printSpy).not.toHaveBeenCalled();
    expect(screen.queryByRole('article', { name: 'Phiếu đếm kiểm kho' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByRole('article', { name: 'Phiếu đếm kiểm kho' })).toBeInTheDocument();
    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
    expect(refusal()).toBeUndefined();
    expect(requests.filter(r => r.method !== 'GET')).toEqual([]);
  });
});
