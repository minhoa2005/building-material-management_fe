import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { server } from '@test/msw/server';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { LiveStocktakesPage, LiveStocktakeCreatePage, LiveStocktakePage } from '@features/stocktakes/live';

type Doc = Record<string, unknown>;

type Row = Record<string, unknown>;

/** Mirrors the server `lines[]` for the snapshots and counts of a fixture. */
const linesFor = (snapshots: Row[], counts: Row[]): Row[] => snapshots.map(snap => {
  const attempts = counts.filter(c => c.snapshotId === snap.id);
  const latest = attempts[attempts.length - 1];
  const diff = latest ? String(Number(latest.countedQtyBase) - Number(snap.bookQtyBase)) : null;
  return {
    snapshotId: snap.id, origin: 'BOOK', locationId: snap.locationId, batchId: snap.batchId, productId: 'p-1', sku: 'SKU-1', productName: 'Gạch 80x80', manufacturerLot: 'LOT-1',
    qualityStatus: 'GOOD', ownerType: 'STORE', uomCode: 'PIECE', uomName: 'Viên', bookQtyBase: snap.bookQtyBase, countedQtyBase: latest?.countedQtyBase ?? null, differenceBase: diff,
    latestCountId: latest?.id ?? null, attemptCount: attempts.length, status: !latest ? 'NOT_COUNTED' : diff === '0' ? 'MATCHED' : 'DIFFERENCE', attempts: [], settlement: null, recount: null,
  };
});

const doc = (overrides: Doc): Doc => withLines({
  id: 'st-1',
  _id: 'st-1',
  documentNo: 'ST-2026-0001',
  workflowStatus: 'COUNTING',
  version: 2,
  createdAt: '2026-11-01T00:00:00Z',
  items: [],
  header: { warehouseId: 'wh-1', plannedAt: '2026-11-10', reason: 'Kiểm kê định kỳ', scopeVersion: 1, scopeLocationIds: ['loc-1', 'loc-2'], assignedCounterIds: ['u-1'] },
  resolutionPlans: [],
  lookups: {
    warehouses: [{ id: 'wh-1', code: 'WH-HN', name: 'Kho Hà Nội' }],
    locations: [
      { id: 'loc-1', warehouseId: 'wh-1', code: 'A-01', name: 'Kệ A' },
      { id: 'loc-2', warehouseId: 'wh-1', code: 'A-02', name: 'Kệ B' },
    ],
    batches: [], products: [],
  },
  snapshots: [{ id: 'snap-1', locationId: 'loc-1', batchId: 'BATCH-1', qualityStatus: 'GOOD', bookQtyBase: '120' }],
  counts: [],
  locks: [{ id: 'lock-1', status: 'LOCKED', locationId: 'loc-1' }],
  ...overrides,
});

function withLines(base: Doc): Doc {
  return { ...base, lines: base.lines ?? linesFor(base.snapshots as Row[], base.counts as Row[]) };
}

const setUser = (permissions: string[]) => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ id: 'u-1', role: 'owner', name: 'Chủ Cửa Hàng', permissions }));
  window.dispatchEvent(new Event('storage'));
};

const renderPage = (node: React.ReactElement, path = '/stocktakes') =>
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/stocktakes" element={node} />
          <Route path="/stocktakes/create" element={node} />
          <Route path="/stocktakes/:id" element={node} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

const mockStocktake = (payload: Doc) => {
  server.use(
    http.get('*/inventory/options', () => HttpResponse.json({ success: true, data: {
      warehouses: [{ id: 'wh-1', code: 'WH-HN', name: 'Kho Hà Nội', isActive: true }],
      locations: [
        { id: 'loc-1', warehouseId: 'wh-1', code: 'A-01', name: 'Kệ A' },
        { id: 'loc-2', warehouseId: 'wh-1', code: 'A-02', name: 'Kệ B' },
      ],
    } })),
    http.get('*/stocktakes/options', () => HttpResponse.json({ success: true, data: {
      warehouses: [{ id: 'wh-1', code: 'WH-HN', name: 'Kho Hà Nội' }],
      locations: [
        { id: 'loc-1', warehouseId: 'wh-1', code: 'A-01', name: 'Kệ A' },
        { id: 'loc-2', warehouseId: 'wh-1', code: 'A-02', name: 'Kệ B' },
      ],
      counters: [{ id: 'u-1', fullName: 'Nhân viên kho', warehouseIds: ['wh-1'] }],
    } })),
    http.get('*/stocktakes', () => HttpResponse.json({ success: true, data: { items: [payload], total: 1 } })),
    http.get('*/stocktakes/:id', () => HttpResponse.json({ success: true, data: payload })),
    http.get('*/users', () => HttpResponse.json({ success: true, data: { items: [{ id: 'u-1', fullName: 'Nhân viên kho' }] } })),
  );
};

afterEach(() => {
  cleanup();
  localStorage.clear();
  store.dispatch(baseApi.util.resetApiState());
});

describe('live stocktake lifecycle UI', () => {
  it('lists real stocktakes with Vietnamese status and gates plan creation by permission', async () => {
    mockStocktake(doc({ workflowStatus: 'PLANNED' }));
    setUser(['stocktake:read', 'stocktake:create']);
    renderPage(<LiveStocktakesPage />);
    expect(await screen.findByRole('link', { name: 'ST-2026-0001' })).toBeInTheDocument();
    expect(await screen.findByText('Chờ kích hoạt')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tạo phiếu kiểm kho' })).toBeInTheDocument();
    cleanup();
    setUser(['stocktake:read']);
    renderPage(<LiveStocktakesPage />);
    expect(await screen.findByRole('link', { name: 'ST-2026-0001' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Tạo phiếu kiểm kho' })).not.toBeInTheDocument();
  });

  it('shows an empty list state without fake demo documents', async () => {
    server.use(http.get('*/stocktakes', () => HttpResponse.json({ success: true, data: { items: [], total: 0 } })));
    setUser(['stocktake:read']);
    renderPage(<LiveStocktakesPage />);
    expect(await screen.findByText('Chưa có phiếu kiểm kho nào')).toBeInTheDocument();
  });

  it('renders the create form with warehouse-driven scope picker and staff assignment', async () => {
    mockStocktake(doc({}));
    setUser(['stocktake:create']);
    renderPage(<LiveStocktakeCreatePage />, '/stocktakes/create');
    expect(await screen.findByRole('heading', { level: 1, name: 'Tạo phiếu kiểm kho' })).toBeInTheDocument();
    expect(screen.queryByText('Lập kế hoạch kiểm kê')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Kho')).toBeInTheDocument();
    expect(screen.getByText('Nhân viên kho được giao đếm')).toBeInTheDocument();
    // Scope and counter pickers stay disabled until a warehouse is chosen.
    expect(screen.getByRole('combobox', { name: 'Vị trí kiểm kho' })).toBeDisabled();
    expect(screen.getByLabelText('Nhân viên đếm')).toBeDisabled();
  });

  it('shows the book quantity beside the inline count box and asks to confirm empty scoped locations', async () => {
    mockStocktake(doc({}));
    setUser(['stocktake:read', 'stocktake:update', 'stocktake:reconcile', 'inventory:read']);
    renderPage(<LiveStocktakePage />, '/stocktakes/st-1');
    expect(await screen.findByRole('heading', { name: /Nhập số lượng thực tế/ })).toBeInTheDocument();
    expect((await screen.findAllByText(/A-01, Kệ A/)).length).toBeGreaterThan(0);
    // The count box is always visible and carries the unit; the book quantity is shown with its unit.
    expect(screen.getByLabelText('Số lượng thực tế SKU-1 lô LOT-1')).toBeInTheDocument();
    expect(screen.getByText('120 Viên')).toBeInTheDocument();
    // loc-2 has no snapshot, so it needs an explicit zero confirmation.
    expect(screen.getByRole('button', { name: 'Xác nhận vị trí trống' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Hàng phát hiện ngoài sổ/ }).length).toBeGreaterThan(0);
    expect(screen.getByText(/Còn 2 mục chưa đếm/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/đếm mù|ẩn số sổ/i);
  });

  it('shows frozen book quantities and discrepancies on the reconciliation table', async () => {
    mockStocktake(doc({
      workflowStatus: 'RECONCILING',
      counts: [{ id: 'c-1', snapshotId: 'snap-1', attemptNo: 1, countedQtyBase: '118', targetType: 'STOCK', locationId: 'loc-1' }],
    }));
    setUser(['stocktake:read', 'stocktake:reconcile']);
    renderPage(<LiveStocktakePage />, '/stocktakes/st-1');
    expect(await screen.findByRole('heading', { name: 'Chốt phiếu kiểm kho' })).toBeInTheDocument();
    expect(screen.getByText('120 Viên')).toBeInTheDocument();
    expect(screen.getByText('118 Viên')).toBeInTheDocument();
    expect(screen.getAllByText('Chênh lệch').length).toBeGreaterThan(0);
    expect(screen.getByText('-2 Viên')).toBeInTheDocument();
    expect(screen.getByText(/Chủ cửa hàng sẽ duyệt chênh lệch/)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Nhập số lượng thực tế/ })).not.toBeInTheDocument();
  });

  it('shows the legacy notice and offers only the recount path for a slip left in the retired plan workflow', async () => {
    mockStocktake(doc({
      workflowStatus: 'PENDING_APPROVAL',
      counts: [{ id: 'c-1', snapshotId: 'snap-1', attemptNo: 1, countedQtyBase: '118', targetType: 'STOCK', locationId: 'loc-1' }],
      resolutionPlans: [{
        _id: 'plan-1', documentNo: 'ST_PLAN-2026-0001', workflowStatus: 'PENDING_APPROVAL', version: 1,
        header: { planVersion: 1, scopeVersion: 1, reason: 'Chênh lệch 2' }, items: [], selectedCounts: [], executionRecords: [], reviewDecisions: [],
      }],
    }));
    setUser(['stocktake:read', 'stocktake:create', 'stock_adjustment:post']);
    renderPage(<LiveStocktakePage />, '/stocktakes/st-1');
    expect(await screen.findByText(/được lập theo quy trình cũ/)).toBeInTheDocument();
    expect(screen.getByText('ST_PLAN-2026-0001')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Yêu cầu đếm lại (0)' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Duyệt/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Nhập số lượng thực tế/ })).not.toBeInTheDocument();
  });

  it('records the empty-location confirmation with the exact payload and refreshes progress', async () => {
    let current = doc({ header: { warehouseId: 'wh-1', scopeVersion: 1, scopeLocationIds: ['loc-1', 'loc-2'], assignedCounterIds: ['u-1'] } });
    mockStocktake(current);
    server.use(
      http.get('*/stocktakes/:id', () => HttpResponse.json({ success: true, data: current })),
      http.post('*/stocktakes/:id/counts', async ({ request }) => {
        const body = await request.json() as { targetType: string; locationId: string; countedQtyBase: string };
        expect(body).toMatchObject({ targetType: 'EMPTY_LOCATION', locationId: 'loc-2', countedQtyBase: '0' });
        current = { ...current, version: 3, counts: [{ id: 'c-e', snapshotId: null, attemptNo: 1, countedQtyBase: '0', targetType: 'EMPTY_LOCATION', locationId: 'loc-2' }] };
        return HttpResponse.json({ success: true, data: { id: 'st-1', version: 3, workflowStatus: 'COUNTING', resultRefs: [], replayed: false } });
      }),
    );
    setUser(['stocktake:read', 'stocktake:update', 'stocktake:reconcile', 'inventory:read']);
    renderPage(<LiveStocktakePage />, '/stocktakes/st-1');
    fireEvent.click(await screen.findByRole('button', { name: 'Xác nhận vị trí trống' }));
    await waitFor(() => expect(screen.getByText(/Còn 1 mục chưa đếm/)).toBeInTheDocument());
    // The command succeeded and progress was refreshed from the server document.
    expect(await screen.findByText(/Đã xác nhận trống, không có hàng \(lần 1\)/)).toBeInTheDocument();
  });

  it('shows no count or discovery action to a Staff member who is not assigned', async () => {
    localStorage.setItem('tile_erp_user', JSON.stringify({ id: 'u-9', role: 'warehouse', name: 'Nhân viên khác', permissions: ['stocktake:read', 'stocktake:update', 'stocktake:reconcile'] }));
    window.dispatchEvent(new Event('storage'));
    mockStocktake(doc({ header: { warehouseId: 'wh-1', scopeVersion: 1, scopeLocationIds: ['loc-1'], assignedCounterIds: ['u-1'] } }));
    renderPage(<LiveStocktakePage />, '/stocktakes/st-1');
    expect(await screen.findByText(/không được giao/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Hàng phát hiện ngoài sổ/ })).not.toBeInTheDocument();
  });
});
