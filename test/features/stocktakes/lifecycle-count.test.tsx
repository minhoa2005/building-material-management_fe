import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { server } from '@test/msw/server';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { stocktakeApi, type Count, type Snapshot, type Stocktake, type StocktakeLine } from '@features/stocktakes/api';
import { subDecimal } from '@features/stocktakes/decimal';
import { LiveStocktakeCreatePage, LiveStocktakePage } from '@features/stocktakes/live';

// Component tests for the slip -> activate -> count -> reconcile -> approve differences path (UC-95 to UC-99).

const EVIDENCE_ID = '507f1f77bcf86cd799439011';

/** Uploads one evidence file through the dialog's file input; the server answers with EVIDENCE_ID. */
async function uploadEvidence(dialogElement: HTMLElement, name = 'anh.jpg') {
  server.use(http.post('*/stocktakes/st-1/evidence', () => HttpResponse.json({ data: { id: EVIDENCE_ID, originalName: name, mediaType: 'image/jpeg', sizeBytes: 3 } })));
  const input = dialogElement.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [new File(['img'], name, { type: 'image/jpeg' })] } });
  await within(dialogElement).findByText(name);
}
const COUNTER = 'u-1';

const snapshot = (changes: Partial<Snapshot> = {}): Snapshot => ({
  id: 'snap-1', locationId: 'loc-1', batchId: 'b1', ownerType: 'STORE', qualityStatus: 'GOOD',
  bookQtyBase: '120', baseUnitSnapshot: 'Viên', origin: 'BOOK', ...changes,
});
const count = (changes: Partial<Count> = {}): Count => ({
  id: 'c-1', snapshotId: 'snap-1', attemptNo: 1, countedQtyBase: '118', targetType: 'STOCK', locationId: 'loc-1',
  countedAt: '2026-11-15T01:10:00Z', ...changes,
});
const emptyCount = (changes: Partial<Count> = {}): Count => count({ id: 'c-e', snapshotId: null, countedQtyBase: '0', targetType: 'EMPTY_LOCATION', locationId: 'loc-2', ...changes });

/** Mirrors the server `lines[]`: one line per snapshot with its newest attempt and the difference. */
const linesOf = (snapshots: Snapshot[], counts: Count[]): StocktakeLine[] => snapshots.map(snap => {
  const attempts = counts.filter(c => c.snapshotId === snap.id).sort((a, b) => a.attemptNo - b.attemptNo);
  const latest = attempts[attempts.length - 1];
  const difference = latest ? subDecimal(latest.countedQtyBase, snap.bookQtyBase ?? '0') : null;
  return {
    snapshotId: snap.id, origin: snap.origin, locationId: snap.locationId, batchId: snap.batchId, productId: 'p1', sku: 'SKU-1', productName: 'Gạch thử nghiệm',
    manufacturerLot: 'LOT-1', qualityStatus: snap.qualityStatus, ownerType: snap.ownerType, uomCode: 'PIECE', uomName: 'Viên', bookQtyBase: snap.bookQtyBase ?? '0',
    countedQtyBase: latest?.countedQtyBase ?? null, differenceBase: difference, latestCountId: latest?.id ?? null, attemptCount: attempts.length,
    status: !latest ? 'NOT_COUNTED' : difference === '0' ? 'MATCHED' : 'DIFFERENCE',
    attempts: attempts.map(a => ({ countId: a.id, attemptNo: a.attemptNo, countedQtyBase: a.countedQtyBase })), settlement: null, recount: null,
  };
});

const fixture = (changes: Partial<Stocktake> = {}): Stocktake => ({
  id: 'st-1', _id: 'st-1', documentNo: 'KK-TEST-000001', workflowStatus: 'COUNTING', version: 2,
  createdAt: '2026-11-15T01:00:00Z',
  header: { warehouseId: 'wh-1', plannedAt: '2026-11-10T01:00:00Z', cutoffAt: '2026-11-15T01:00:00Z', reason: 'Kiểm kê định kỳ', scopeVersion: 1, scopeLocationIds: ['loc-1', 'loc-2'], assignedCounterIds: [COUNTER] },
  lookups: {
    warehouses: [{ id: 'wh-1', code: 'WH-HN', name: 'Kho Hà Nội' }],
    locations: [
      { id: 'loc-1', warehouseId: 'wh-1', code: 'A-01', name: 'Kệ A' },
      { id: 'loc-2', warehouseId: 'wh-1', code: 'A-02', name: 'Kệ B' },
    ],
    batches: [{ id: 'b1', productId: 'p1', manufacturerLot: 'LOT-1' }],
    products: [{ id: 'p1', sku: 'SKU-1', name: 'Gạch thử nghiệm' }],
  },
  snapshots: [snapshot()],
  counts: [],
  resolutionPlans: [],
  locks: [{ id: 'lock-1', status: 'LOCKED', locationId: 'loc-1' }],
  ...changes,
  lines: changes.lines ?? linesOf(changes.snapshots ?? [snapshot()], changes.counts ?? []),
});

const setUser = (permissions: string[], id: string | undefined = COUNTER) => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ ...(id ? { id } : {}), role: 'custom', permissions }));
  window.dispatchEvent(new Event('storage'));
};

function DetailProbe() {
  return <p>Opened session {useParams().id}</p>;
}

function renderDetail() {
  return render(<Provider store={store}><MemoryRouter initialEntries={['/stocktakes/st-1']}>
    <Routes><Route path="/stocktakes/:id" element={<LiveStocktakePage/>}/></Routes>
  </MemoryRouter></Provider>);
}

function renderCreate() {
  return render(<Provider store={store}><MemoryRouter initialEntries={['/stocktakes/create']}>
    <Routes>
      <Route path="/stocktakes/create" element={<LiveStocktakeCreatePage/>}/>
      <Route path="/stocktakes/:id" element={<DetailProbe/>}/>
    </Routes>
  </MemoryRouter></Provider>);
}

/** Serves the detail from a mutable holder so a command can change what the refetch returns. */
function serve(initial: Stocktake) {
  const state = { doc: initial, detailGets: 0 };
  server.use(http.get('*/stocktakes/:id', () => { state.detailGets++; return HttpResponse.json({ data: state.doc }); }));
  return state;
}

type Body = Record<string, unknown>;
/** Records every POST body to `path` and answers with `respond`. */
function post(path: string, respond: () => Response = () => HttpResponse.json({ data: { id: 'st-1', version: 3 } })) {
  const bodies: Body[] = [];
  server.use(http.post(`*${path}`, async ({ request }) => { bodies.push(await request.json() as Body); return respond(); }));
  return bodies;
}

const pickOption = async (label: string, option: string) => {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: label }));
  fireEvent.click(await screen.findByText(option, { selector: '.ant-select-item-option-content' }));
};
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const detailCache = () => stocktakeApi.endpoints.stocktakeDetail.select('st-1')(store.getState()).data;

afterEach(() => {
  cleanup();
  localStorage.clear();
  store.dispatch(baseApi.util.resetApiState());
});

describe('UC-95 create stocktake plan', () => {
  const options = {
    warehouses: [{ id: 'wh-1', code: 'WH-HN', name: 'Kho Hà Nội' }],
    locations: [
      { id: 'loc-1', warehouseId: 'wh-1', code: 'A-01', name: 'Kệ A' },
      { id: 'loc-2', warehouseId: 'wh-1', code: 'A-02', name: 'Kệ B' },
    ],
    counters: [{ id: COUNTER, fullName: 'Nhân viên kho', warehouseIds: ['wh-1'] }],
  };

  it('submits the exact request body and redirects to the new session', async () => {
    server.use(http.get('*/stocktakes/options', () => HttpResponse.json({ data: options })));
    const bodies = post('/stocktakes', () => HttpResponse.json({ data: { id: 'st-new', version: 1 } }));
    setUser(['stocktake:create'], 'owner-1');
    renderCreate();
    await screen.findByRole('heading', { level: 1, name: 'Tạo phiếu kiểm kho' });
    await pickOption('Kho', 'WH-HN, Kho Hà Nội');
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Vị trí kiểm kho' })).toBeEnabled());
    type('Thời điểm kiểm kho dự kiến', '2026-11-20T08:30');
    type('Lý do kiểm kho', 'Kiểm kê cuối quý');
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Vị trí kiểm kho' }));
    fireEvent.click(await screen.findByText('A-01, Kệ A', { selector: '.ant-select-item-option-content' }));
    fireEvent.click(await screen.findByText('A-02, Kệ B', { selector: '.ant-select-item-option-content' }));
    await pickOption('Nhân viên đếm', 'Nhân viên kho');
    fireEvent.click(screen.getByRole('button', { name: 'Tạo phiếu kiểm kho' }));

    expect(await screen.findByText('Opened session st-new')).toBeInTheDocument();
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toEqual({
      reason: 'Kiểm kê cuối quý',
      plannedAt: new Date('2026-11-20T08:30').toISOString(),
      scope: { locationIds: ['loc-1', 'loc-2'] },
      assignedCounterIds: [COUNTER],
      warehouseId: 'wh-1',
      idempotencyKey: expect.any(String),
    });
    // A new document has no version to guard.
    expect(bodies[0]).not.toHaveProperty('expectedVersion');
  });

  it('keeps the form and blocks the request while required scope fields are missing', async () => {
    server.use(http.get('*/stocktakes/options', () => HttpResponse.json({ data: options })));
    const bodies = post('/stocktakes');
    setUser(['stocktake:create'], 'owner-1');
    renderCreate();
    await screen.findByRole('heading', { level: 1, name: 'Tạo phiếu kiểm kho' });
    fireEvent.click(screen.getByRole('button', { name: 'Tạo phiếu kiểm kho' }));
    expect(await screen.findByText('Chọn ít nhất một vị trí')).toBeInTheDocument();
    expect(screen.getByText('Giao ít nhất một nhân viên đếm')).toBeInTheDocument();
    expect(bodies).toHaveLength(0);
    expect(screen.getByRole('heading', { level: 1, name: 'Tạo phiếu kiểm kho' })).toBeInTheDocument();
  });

  it('refuses a user without stocktake:create and loads no planning data', async () => {
    let optionRequests = 0;
    server.use(http.get('*/stocktakes/options', () => { optionRequests++; return HttpResponse.json({ data: options }); }));
    setUser(['stocktake:read', 'stocktake:update'], 'staff-1');
    renderCreate();
    expect(await screen.findByText('Chỉ Chủ cửa hàng được tạo phiếu kiểm kho.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tạo phiếu kiểm kho' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Kho')).not.toBeInTheDocument();
    expect(optionRequests).toBe(0);
  });
});

describe('UC-96 activate stocktake session', () => {
  const activate = 'Kích hoạt đóng băng vị trí';
  const planned = () => fixture({ workflowStatus: 'PLANNED', snapshots: [], locks: [], version: 4 });

  it('offers activation to an assigned holder of stocktake:update and sends the session version', async () => {
    const state = serve(planned());
    const bodies = post('/stocktakes/st-1/activate', () => HttpResponse.json({ data: { id: 'st-1', version: 5, workflowStatus: 'COUNTING' } }));
    setUser(['stocktake:read', 'stocktake:update']);
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: activate }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toEqual({ idempotencyKey: expect.any(String), expectedVersion: 4 });
    // The command invalidates the detail, so the page reloads the new state.
    await waitFor(() => expect(state.detailGets).toBeGreaterThan(1));
  });

  it.each([
    ['holder of stocktake:update who is not an assigned counter', ['stocktake:read', 'stocktake:update'], 'u-9'],
    ['assigned counter without stocktake:update', ['stocktake:read', 'stocktake:reconcile'], COUNTER],
    ['Owner who can only plan', ['stocktake:read', 'stocktake:create'], 'owner-1'],
  ])('does not offer activation to a %s', async (_name, permissions, id) => {
    serve(planned());
    setUser(permissions, id);
    renderDetail();
    expect(await screen.findByRole('heading', { name: /KK-TEST-000001/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: activate })).not.toBeInTheDocument();
  });

  it.each(['COUNTING', 'RECONCILING', 'COMPLETED'])('does not offer activation once the session is %s', async workflowStatus => {
    serve(fixture({ workflowStatus, version: 4 }));
    setUser(['stocktake:read', 'stocktake:update']);
    renderDetail();
    expect(await screen.findByRole('heading', { name: /KK-TEST-000001/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: activate })).not.toBeInTheDocument();
  });

  it('keeps the form and shows the server message when activation cannot freeze safely', async () => {
    serve(planned());
    const bodies = post('/stocktakes/st-1/activate', () => HttpResponse.json({ message: 'Vị trí A-01 đang bị khóa bởi đợt kiểm kê khác' }, { status: 409 }));
    setUser(['stocktake:read', 'stocktake:update']);
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: activate }));
    expect(await screen.findByText('Vị trí A-01 đang bị khóa bởi đợt kiểm kê khác')).toBeInTheDocument();
    expect(bodies).toHaveLength(1);
    expect(screen.getByRole('button', { name: activate })).toBeEnabled();
    expect(screen.getByText('Chờ kích hoạt')).toBeInTheDocument();
  });
});

describe('UC-97 inline count, recount and discovered item', () => {
  const countingUser = () => setUser(['stocktake:read', 'stocktake:update']);
  const qtyBox = () => screen.findByLabelText('Số lượng thực tế SKU-1 lô LOT-1');

  it('treats a blank box as not counted, rejects negatives and saves an explicit zero on blur', async () => {
    serve(fixture());
    const bodies = post('/stocktakes/st-1/counts');
    countingUser();
    renderDetail();
    const box = await qtyBox();
    fireEvent.blur(box);
    expect(bodies).toHaveLength(0);

    fireEvent.change(box, { target: { value: '-1' } });
    fireEvent.blur(box);
    expect(await screen.findByText('Nhập số không âm (ví dụ 12 hoặc 12,5).')).toBeInTheDocument();
    expect(bodies).toHaveLength(0);

    fireEvent.change(box, { target: { value: '0' } });
    fireEvent.blur(box);
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toEqual({
      targetType: 'STOCK', snapshotId: 'snap-1', countedQtyBase: '0', idempotencyKey: expect.any(String), expectedVersion: 2,
    });
  });

  it('recounts a counted line without asking for a reason and sends the previous attempt with a default one', async () => {
    serve(fixture({ counts: [count()] }));
    const bodies = post('/stocktakes/st-1/counts');
    countingUser();
    renderDetail();
    const box = await qtyBox();
    expect(box).toHaveValue('118');
    fireEvent.change(box, { target: { value: '119.5' } });
    expect(screen.queryByLabelText('Lý do đếm lại SKU-1')).not.toBeInTheDocument();
    fireEvent.blur(box);
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toEqual({
      targetType: 'STOCK', snapshotId: 'snap-1', countedQtyBase: '119.5', previousCountId: 'c-1', recountReason: 'Thủ kho sửa số đếm',
      idempotencyKey: expect.any(String), expectedVersion: 2,
    });
  });

  it('records a discovered item inline, without asking for the location again, only with a valid lot, quantity and evidence', async () => {
    serve(fixture());
    server.use(http.get('*/stocktakes/st-1/lots', () => HttpResponse.json({ data: { items: [{ id: 'lot-9', manufacturerLot: 'LOT-9', product: { id: 'p9', sku: 'SKU-9', name: 'Gạch lạ' } }] } })));
    const bodies = post('/stocktakes/st-1/counts');
    countingUser();
    renderDetail();
    // One header per scoped location; the second (A-02) is the one without book stock.
    fireEvent.click((await screen.findAllByRole('button', { name: /Hàng phát hiện ngoài sổ/ }))[1]);
    const form = within(await screen.findByRole('region', { name: 'Hàng phát hiện ngoài sổ' }));
    expect(form.queryByRole('combobox', { name: /Vị trí/ })).not.toBeInTheDocument();
    await pickOption('Lô hàng', 'SKU-9, Gạch lạ, Lô LOT-9');
    fireEvent.change(form.getByLabelText('Số lượng tìm thấy'), { target: { value: '0' } });
    fireEvent.click(form.getByRole('button', { name: 'Ghi nhận hàng phát hiện' }));
    expect(await form.findByText('Số lượng phải lớn hơn 0')).toBeInTheDocument();
    expect(form.getByText('Cần tải lên ít nhất một tệp bằng chứng')).toBeInTheDocument();
    expect(bodies).toHaveLength(0);

    fireEvent.change(form.getByLabelText('Số lượng tìm thấy'), { target: { value: '3.5' } });
    await uploadEvidence(screen.getByRole('region', { name: 'Hàng phát hiện ngoài sổ' }));
    fireEvent.click(form.getByRole('button', { name: 'Ghi nhận hàng phát hiện' }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toEqual({
      targetType: 'STOCK',
      discovered: { locationId: 'loc-2', batchId: 'lot-9', ownerType: 'STORE', qualityStatus: 'GOOD' },
      countedQtyBase: '3.5',
      evidenceIds: [EVIDENCE_ID],
      idempotencyKey: expect.any(String),
      expectedVersion: 2,
    });
  });

  it('shows the frozen book quantity with its unit while COUNTING, with one table and no location column', async () => {
    serve(fixture({ counts: [count()] }));
    setUser(['stocktake:read', 'stocktake:update', 'stocktake:reconcile']);
    renderDetail();
    await qtyBox();
    expect(screen.getByText('120 Viên')).toBeInTheDocument();
    expect(screen.getByText('-2 Viên')).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader', { name: 'Số lượng thực tế' })).toHaveLength(1);
    expect(screen.queryByRole('columnheader', { name: 'Vị trí' })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: /Chất lượng/ })).not.toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/đếm mù|ẩn số sổ/i);
    expect(detailCache()?.snapshots[0].bookQtyBase).toBe('120');
  });

  it('offers no count entry to a holder of stocktake:update who is not an assigned counter', async () => {
    serve(fixture());
    setUser(['stocktake:read', 'stocktake:update'], 'u-9');
    renderDetail();
    expect(await screen.findByText(/không được giao/)).toBeInTheDocument();
    expect(await qtyBox()).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Hàng phát hiện ngoài sổ/ })).not.toBeInTheDocument();
  });
});

describe('UC-98 reconcile at full coverage', () => {
  const reconcile = 'Gửi kết quả cho chủ cửa hàng';
  // The counted line differs from the book, so the counter has chosen its reason (required since 23 Nov 2026).
  const covered = () => {
    const doc = fixture({ counts: [count(), emptyCount()] });
    return { ...doc, lines: doc.lines.map(line => ({ ...line, countReason: { reasonCode: 'LOST' as const } })) };
  };

  it('offers reconcile at full coverage to a holder of stocktake:reconcile and sends the version', async () => {
    const state = serve(covered());
    const bodies = post('/stocktakes/st-1/reconcile', () => HttpResponse.json({ data: { id: 'st-1', version: 3, workflowStatus: 'RECONCILING' } }));
    setUser(['stocktake:read', 'stocktake:reconcile']);
    renderDetail();
    expect(await screen.findByRole('button', { name: reconcile })).toBeInTheDocument();
    expect(detailCache()?.snapshots[0].bookQtyBase).toBe('120');
    // The refetch after the command returns the reconciled document with its frozen book quantities.
    state.doc = fixture({ workflowStatus: 'RECONCILING', version: 3, counts: [count(), emptyCount()] });
    fireEvent.click(screen.getByRole('button', { name: reconcile }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toEqual({ idempotencyKey: expect.any(String), expectedVersion: 2 });

    expect(await screen.findByRole('heading', { name: 'Chốt phiếu kiểm kho' })).toBeInTheDocument();
    expect(screen.getAllByText('Số lượng tồn').length).toBeGreaterThan(0);
    expect(screen.getByText('120 Viên')).toBeInTheDocument();
    expect(screen.getByText('118 Viên')).toBeInTheDocument();
    expect(screen.getByText('-2 Viên')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: reconcile })).not.toBeInTheDocument();
    expect(detailCache()?.snapshots[0].bookQtyBase).toBe('120');
  });

  it('withholds reconcile and explains what is missing while coverage is incomplete', async () => {
    serve(fixture({ counts: [count()] }));
    setUser(['stocktake:read', 'stocktake:reconcile']);
    renderDetail();
    expect(await screen.findByText(/Còn 1 mục chưa đếm/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: reconcile })).not.toBeInTheDocument();
  });

  it('does not count an empty scoped location as covered without its zero confirmation', async () => {
    serve(fixture({ counts: [count(), emptyCount({ id: 'c-x', locationId: 'loc-1' })] }));
    setUser(['stocktake:read', 'stocktake:reconcile']);
    renderDetail();
    expect(await screen.findByText(/Còn 1 mục chưa đếm/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: reconcile })).not.toBeInTheDocument();
  });

  it.each([
    ['holder of stocktake:update only', ['stocktake:read', 'stocktake:update'], COUNTER],
    ['holder of stocktake:reconcile who is not an assigned counter', ['stocktake:read', 'stocktake:reconcile'], 'u-9'],
  ])('does not offer reconcile to a %s', async (_name, permissions, id) => {
    serve(covered());
    setUser(permissions, id);
    renderDetail();
    expect(await screen.findByRole('heading', { name: /KK-TEST-000001/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: reconcile })).not.toBeInTheDocument();
  });

  it('keeps the form and the server message when reconcile is refused', async () => {
    serve(covered());
    post('/stocktakes/st-1/reconcile', () => HttpResponse.json({ message: 'Phiên bản đã thay đổi' }, { status: 409 }));
    setUser(['stocktake:read', 'stocktake:reconcile']);
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: reconcile }));
    expect(await screen.findByText('Phiên bản đã thay đổi')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gửi kết quả cho chủ cửa hàng/ })).toBeEnabled();
  });
});

describe('UC-99 approve differences without a closing reason', () => {
  const approve = 'Duyệt chênh lệch (1)';
  const owner = () => setUser(['stocktake:read', 'stocktake:create', 'stock_adjustment:post'], 'owner-1');
  const reconciled = (changes: Partial<Stocktake> = {}) => fixture({
    workflowStatus: 'RECONCILING', version: 3,
    counts: [count({ countedQtyBase: '118' }), emptyCount()],
    ...changes,
  });

  it('approves every line with all:true, the version and no closing reason', async () => {
    serve(reconciled({ counts: [count({ countedQtyBase: '120' }), emptyCount()] }));
    const bodies = post('/stocktakes/st-1/approve-differences', () => HttpResponse.json({ data: { id: 'st-1', version: 4, workflowStatus: 'COMPLETED' } }));
    owner();
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Duyệt tất cả' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Duyệt và cập nhật tồn kho' }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toEqual({ all: true, idempotencyKey: expect.any(String), expectedVersion: 3 });
    expect(bodies[0]).not.toHaveProperty('reason');
    expect(screen.queryByLabelText('Lý do chốt')).not.toBeInTheDocument();
  });

  it('approves the ticked difference after a summary that states the delta with its unit and the stock effect', async () => {
    serve(reconciled());
    const bodies = post('/stocktakes/st-1/approve-differences');
    owner();
    renderDetail();
    fireEvent.click(await screen.findByRole('checkbox', { name: /Chọn SKU-1/ }));
    fireEvent.click(screen.getByRole('button', { name: approve }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText(/Tổng chênh lệch/)).toHaveTextContent('-2 Viên');
    expect(dialog.getByText(/Tồn kho sẽ được cập nhật theo số thực tế/)).toBeInTheDocument();
    fireEvent.click(dialog.getByRole('button', { name: 'Duyệt và cập nhật tồn kho' }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toEqual({ lines: [{ snapshotId: 'snap-1' }], idempotencyKey: expect.any(String), expectedVersion: 3 });
  });

  it('keeps the selection and shows the server message when approving fails', async () => {
    serve(reconciled());
    post('/stocktakes/st-1/approve-differences', () => HttpResponse.json({ message: 'Số dư không còn khớp mốc kiểm kê' }, { status: 400 }));
    owner();
    renderDetail();
    fireEvent.click(await screen.findByRole('checkbox', { name: /Chọn SKU-1/ }));
    fireEvent.click(screen.getByRole('button', { name: approve }));
    fireEvent.click(await screen.findByRole('button', { name: 'Duyệt và cập nhật tồn kho' }));
    expect(await screen.findByText('Số dư không còn khớp mốc kiểm kê')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Chọn SKU-1/ })).toBeChecked();
  });

  it('sends the ticked lines to recount with the optional note', async () => {
    serve(reconciled());
    const bodies = post('/stocktakes/st-1/recount', () => HttpResponse.json({ data: { id: 'st-1', version: 4, workflowStatus: 'COUNTING' } }));
    owner();
    renderDetail();
    fireEvent.click(await screen.findByRole('checkbox', { name: /Chọn SKU-1/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Yêu cầu đếm lại (1)' }));
    fireEvent.change(await screen.findByLabelText('Ghi chú yêu cầu đếm lại'), { target: { value: 'Kiểm tra pallet' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Yêu cầu đếm lại' })[0]);
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toEqual({ snapshotIds: ['snap-1'], note: 'Kiểm tra pallet', idempotencyKey: expect.any(String), expectedVersion: 3 });
  });

  it('does not offer approval or recount to a counter without the Owner permissions', async () => {
    serve(reconciled());
    setUser(['stocktake:read', 'stocktake:reconcile']);
    renderDetail();
    expect(await screen.findByText(/Chủ cửa hàng sẽ duyệt chênh lệch/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Duyệt/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Yêu cầu đếm lại/ })).not.toBeInTheDocument();
  });
});
