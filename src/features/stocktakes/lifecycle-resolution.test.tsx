import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { server } from '@test/msw/server';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import type { Count, ExecutionRecord, Plan, PlanItem, Snapshot, Stocktake } from './api';
import { LiveStocktakePage } from './live';

// Component tests for resolving and clearing differences (UC-102 to UC-105).

const EVIDENCE_ID = '507f1f77bcf86cd799439011';

/** Uploads one evidence file through the dialog's file input; the server answers with EVIDENCE_ID. */
async function uploadEvidence(dialogElement: HTMLElement, name = 'anh.jpg') {
  server.use(http.post('*/stocktakes/st-1/evidence', () => HttpResponse.json({ data: { id: EVIDENCE_ID, originalName: name, mediaType: 'image/jpeg', sizeBytes: 3 } })));
  const input = dialogElement.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [new File(['img'], name, { type: 'image/jpeg' })] } });
  await within(dialogElement).findByText(name);
}
const COUNTER = 'u-1';
const PROPOSER = 'staff-1';

const snapshot = (changes: Partial<Snapshot> = {}): Snapshot => ({
  id: 'snap-1', locationId: 'loc-1', batchId: 'b1', ownerType: 'STORE', qualityStatus: 'GOOD',
  bookQtyBase: '0.3', baseUnitSnapshot: 'Viên', origin: 'BOOK', sourceBalanceId: 'bal-1', ...changes,
});
const count = (changes: Partial<Count> = {}): Count => ({
  id: 'c-1', snapshotId: 'snap-1', attemptNo: 1, countedQtyBase: '0.1', targetType: 'STOCK', locationId: 'loc-1',
  countedAt: '2026-11-15T01:10:00Z', ...changes,
});
const emptyCount = (): Count => count({ id: 'c-e', snapshotId: null, countedQtyBase: '0', targetType: 'EMPTY_LOCATION', locationId: 'loc-2' });

const item = (changes: Partial<PlanItem> = {}): PlanItem => ({
  _id: 'pi-1', productNameSnapshot: 'Gạch thử nghiệm', qtyBase: '2', details: { actionKind: 'DELTA', countId: 'c-1', deltaQty: '-2' }, ...changes,
});
const plan = (changes: Partial<Plan> = {}): Plan => ({
  _id: 'plan-1', documentNo: 'ST_PLAN-0001', workflowStatus: 'PENDING_APPROVAL', version: 3, createdBy: PROPOSER,
  header: { planVersion: 2, scopeVersion: 1, reason: 'Hao hụt khi vận chuyển' },
  items: [item()], selectedCounts: [{ snapshotId: 'snap-1', countId: 'c-1' }], executionRecords: [], reviewDecisions: [], ...changes,
});
const executed = (itemId: string, quantityBase: string): ExecutionRecord => ({ itemId, quantityBase, performedBy: COUNTER, evidenceIds: [EVIDENCE_ID] });

const fixture = (changes: Partial<Stocktake> = {}): Stocktake => ({
  id: 'st-1', _id: 'st-1', documentNo: 'KK-TEST-000001', workflowStatus: 'RECONCILING', version: 5,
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
  counts: [count(), emptyCount()],
  resolutionPlans: [],
  locks: [{ id: 'lock-1', status: 'LOCKED', locationId: 'loc-1' }],
  ...changes,
});

const setUser = (permissions: string[], id: string | undefined = COUNTER) => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ ...(id ? { id } : {}), role: 'custom', permissions }));
  window.dispatchEvent(new Event('storage'));
};

function renderDetail() {
  return render(<Provider store={store}><MemoryRouter initialEntries={['/stocktakes/st-1']}>
    <Routes><Route path="/stocktakes/:id" element={<LiveStocktakePage/>}/></Routes>
  </MemoryRouter></Provider>);
}

function serve(doc: Stocktake) {
  server.use(http.get('*/stocktakes/:id', () => HttpResponse.json({ data: doc })));
}

type Body = Record<string, unknown>;
function post(path: string, respond: () => Response = () => HttpResponse.json({ data: { id: 'st-1', version: 6 } })) {
  const bodies: Body[] = [];
  server.use(http.post(`*${path}`, async ({ request }) => { bodies.push(await request.json() as Body); return respond(); }));
  return bodies;
}

const dialog = () => screen.findByRole('dialog');
const pickOption = async (label: string, option: string | RegExp, index = 0) => {
  fireEvent.mouseDown((await screen.findAllByRole('combobox', { name: label }))[index]);
  fireEvent.click(await screen.findByText(option, { selector: '.ant-select-item-option-content' }));
};

afterEach(() => {
  cleanup();
  localStorage.clear();
  store.dispatch(baseApi.util.resetApiState());
});

describe('UC-102 submit a resolution plan for a discrepancy', () => {
  const submit = 'Gửi phương án xử lý chênh lệch';
  const staff = () => setUser(['stocktake:read', 'stock_adjustment:create']);

  it('offers the form to an assigned holder of stock_adjustment:create and submits selected counts and exact decimal lines', async () => {
    serve(fixture());
    const bodies = post('/stocktakes/st-1/resolution-plans');
    staff();
    renderDetail();
    // 0.1 - 0.3 is -0.2 in exact decimals (binary floats give -0.19999999999999998).
    expect(await screen.findByText('-0.2')).toBeInTheDocument();
    expect(screen.getByLabelText('Số lượng theo lý do')).toHaveValue('0.2');
    await pickOption('Lý do chênh lệch', 'Mất/thất lạc');
    fireEvent.click(screen.getByRole('button', { name: submit }));
    expect(await screen.findByText('Vui lòng nhập thông tin')).toBeInTheDocument();
    expect(bodies).toHaveLength(0);

    fireEvent.change(screen.getByLabelText('Lý do phương án'), { target: { value: 'Hao hụt khi vận chuyển' } });
    fireEvent.click(screen.getByRole('button', { name: submit }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toEqual({
      scopeVersion: 1,
      selectedCounts: [{ snapshotId: 'snap-1', countId: 'c-1' }],
      items: [{ snapshotId: 'snap-1', countId: 'c-1', actionKind: 'DELTA', qtyBase: '0.2', deltaQty: '-0.2', reasonCode: 'LOST' }],
      reason: 'Hao hụt khi vận chuyển',
      idempotencyKey: expect.any(String),
      expectedVersion: 5,
    });
  });

  it('refuses a plan that leaves part of a difference unresolved and signs a surplus positively', async () => {
    serve(fixture({ snapshots: [snapshot({ bookQtyBase: '10.1' })], counts: [count({ countedQtyBase: '10.3' }), emptyCount()] }));
    const bodies = post('/stocktakes/st-1/resolution-plans');
    staff();
    renderDetail();
    expect((await screen.findAllByText('+0.2')).length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText('Số lượng theo lý do'), { target: { value: '0.15' } });
    await pickOption('Lý do chênh lệch', 'Thừa/tìm thấy');
    fireEvent.change(screen.getByLabelText('Lý do phương án'), { target: { value: 'Thừa hàng chưa nhập sổ' } });
    fireEvent.click(screen.getByRole('button', { name: submit }));
    // An approved plan cannot be replaced, so an incomplete one is stopped before it reaches approval.
    expect(await screen.findByText(/Phương án phải giải trình đủ toàn bộ chênh lệch/)).toBeInTheDocument();
    expect(bodies).toHaveLength(0);
    fireEvent.change(screen.getByLabelText('Số lượng theo lý do'), { target: { value: '0.2' } });
    fireEvent.click(screen.getByRole('button', { name: submit }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0].items).toEqual([{ snapshotId: 'snap-1', countId: 'c-1', actionKind: 'DELTA', qtyBase: '0.2', deltaQty: '0.2', reasonCode: 'FOUND' }]);
  });

  it('sends the selected count recorded on the session rather than the latest attempt', async () => {
    serve(fixture({
      counts: [count(), count({ id: 'c-2', attemptNo: 2, countedQtyBase: '0.05' }), emptyCount()],
      header: { ...fixture().header, selectedCounts: [{ snapshotId: 'snap-1', countId: 'c-1' }] },
    }));
    const bodies = post('/stocktakes/st-1/resolution-plans');
    staff();
    renderDetail();
    await pickOption('Lý do chênh lệch', 'Mất/thất lạc');
    fireEvent.change(screen.getByLabelText('Lý do phương án'), { target: { value: 'Giữ lần đếm đã chọn' } });
    fireEvent.click(screen.getByRole('button', { name: submit }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0].selectedCounts).toEqual([{ snapshotId: 'snap-1', countId: 'c-1' }]);
    expect((bodies[0].items as Body[])[0]).toMatchObject({ countId: 'c-1', qtyBase: '0.2', deltaQty: '-0.2' });
  });

  it('rejects a line that exceeds the difference, is zero or has a blank quantity before sending', async () => {
    serve(fixture());
    const bodies = post('/stocktakes/st-1/resolution-plans');
    staff();
    renderDetail();
    await pickOption('Lý do chênh lệch', 'Mất/thất lạc');
    fireEvent.change(screen.getByLabelText('Lý do phương án'), { target: { value: 'Giải trình' } });
    fireEvent.change(screen.getByLabelText('Số lượng theo lý do'), { target: { value: '0.21' } });
    fireEvent.click(screen.getByRole('button', { name: submit }));
    expect(await screen.findByText('Số lượng vượt chênh lệch của nhóm tồn')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Số lượng theo lý do'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: submit }));
    expect(await screen.findByText('Số lượng phải lớn hơn 0')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Số lượng theo lý do'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: submit }));
    expect(await screen.findByText('Vui lòng nhập thông tin')).toBeInTheDocument();
    expect(bodies).toHaveLength(0);
    expect(screen.getByLabelText('Lý do phương án')).toHaveValue('Giải trình');
  });

  it('submits a RECLASS line between two stock groups with their source balances', async () => {
    serve(fixture({
      snapshots: [
        snapshot({ bookQtyBase: '5' }),
        snapshot({ id: 'snap-2', qualityStatus: 'DAMAGED', bookQtyBase: '0', sourceBalanceId: 'bal-2' }),
      ],
      counts: [count({ countedQtyBase: '4' }), count({ id: 'c-2', snapshotId: 'snap-2', countedQtyBase: '1' }), emptyCount()],
    }));
    const bodies = post('/stocktakes/st-1/resolution-plans');
    staff();
    renderDetail();
    await screen.findByLabelText('Lý do phương án');
    // Good short and damaged over at one location are pre-paired as broken tiles moved to damaged stock.
    expect(screen.getAllByRole('button', { name: 'Bỏ dòng' })).toHaveLength(1);
    expect(screen.getByText('Mọi chênh lệch đã được giải trình đủ số lượng.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Lý do phương án'), { target: { value: 'Hai viên vỡ' } });
    fireEvent.click(screen.getByRole('button', { name: submit }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0].items).toEqual([{ snapshotId: 'snap-1', countId: 'c-1', actionKind: 'RECLASS', qtyBase: '1', fromBalanceId: 'bal-1', toBalanceId: 'bal-2', reasonCode: 'DAMAGED' }]);
    expect(bodies[0].selectedCounts).toEqual([{ snapshotId: 'snap-1', countId: 'c-1' }, { snapshotId: 'snap-2', countId: 'c-2' }]);
  });

  it.each([
    ['holder of stock_adjustment:create who is not an assigned counter', ['stocktake:read', 'stock_adjustment:create'], 'u-9'],
    ['assigned counter without stock_adjustment:create', ['stocktake:read', 'stocktake:reconcile', 'stocktake:update'], COUNTER],
    ['Owner who can only approve and close', ['stocktake:read', 'stock_adjustment:approve', 'stock_adjustment:post'], 'owner-1'],
  ])('shows no resolution form to a %s', async (_name, permissions, id) => {
    serve(fixture());
    setUser(permissions, id);
    renderDetail();
    expect(await screen.findByText(/Có chênh lệch/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: submit })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Lý do phương án')).not.toBeInTheDocument();
  });

  it('offers no form when every counted quantity matches its book quantity', async () => {
    serve(fixture({ counts: [count({ countedQtyBase: '0.3' }), emptyCount()] }));
    staff();
    renderDetail();
    expect(await screen.findByText(/Số đếm khớp số sổ/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: submit })).not.toBeInTheDocument();
  });

  it('keeps the form and shows the server message when the plan is refused', async () => {
    serve(fixture());
    post('/stocktakes/st-1/resolution-plans', () => HttpResponse.json({ message: 'Kết quả đếm đã thay đổi' }, { status: 409 }));
    staff();
    renderDetail();
    await pickOption('Lý do chênh lệch', 'Mất/thất lạc');
    fireEvent.change(screen.getByLabelText('Lý do phương án'), { target: { value: 'Giải trình' } });
    fireEvent.click(screen.getByRole('button', { name: submit }));
    expect(await screen.findByText('Kết quả đếm đã thay đổi')).toBeInTheDocument();
    expect(screen.getByLabelText('Lý do phương án')).toHaveValue('Giải trình');
    expect(screen.getByLabelText('Số lượng theo lý do')).toHaveValue('0.2');
  });
});

describe('UC-104 approve or return the pending plan', () => {
  const pending = () => fixture({
    workflowStatus: 'PENDING_APPROVAL',
    resolutionPlans: [
      plan({ _id: 'plan-0', documentNo: 'ST_PLAN-0000', workflowStatus: 'REJECTED', version: 2, header: { planVersion: 1, scopeVersion: 1 }, reviewDecisions: [{ decision: 'REJECT', reason: 'Thiếu giải trình' }] }),
      plan(),
    ],
  });
  const reviewer = () => setUser(['stocktake:read', 'stock_adjustment:approve'], 'owner-2');

  it('approves the pending plan version with the opinion and both versions', async () => {
    serve(pending());
    const bodies = post('/stocktakes/st-1/resolution-plans/plan-1/review');
    reviewer();
    renderDetail();
    expect(await screen.findByRole('heading', { name: 'Phương án ST_PLAN-0001 · bản 2' })).toBeInTheDocument();
    expect(screen.getByText('Giải trình: Hao hụt khi vận chuyển')).toBeInTheDocument();
    // The rejected earlier revision stays in the history and is not offered for a decision.
    expect(screen.getByText('Thiếu giải trình')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Duyệt phương án' }));
    expect(await screen.findByText('Vui lòng nhập thông tin')).toBeInTheDocument();
    expect(bodies).toHaveLength(0);

    fireEvent.change(screen.getByLabelText('Ý kiến duyệt'), { target: { value: 'Đồng ý xử lý' } });
    fireEvent.click(screen.getByRole('button', { name: 'Duyệt phương án' }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toEqual({ decision: 'APPROVE', reason: 'Đồng ý xử lý', expectedPlanVersion: 3, idempotencyKey: expect.any(String), expectedVersion: 5 });
  });

  it('rejects by default and returns the plan for revision when asked, always with a reason', async () => {
    serve(pending());
    const bodies = post('/stocktakes/st-1/resolution-plans/plan-1/review');
    reviewer();
    renderDetail();
    const returnButton = await screen.findByRole('button', { name: 'Từ chối / yêu cầu sửa' });
    fireEvent.click(returnButton);
    expect(await screen.findByText('Vui lòng nhập thông tin')).toBeInTheDocument();
    expect(bodies).toHaveLength(0);

    fireEvent.change(screen.getByLabelText('Lý do từ chối'), { target: { value: 'Số lượng chưa đúng' } });
    fireEvent.click(returnButton);
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toEqual({ decision: 'REJECT', reason: 'Số lượng chưa đúng', expectedPlanVersion: 3, idempotencyKey: expect.any(String), expectedVersion: 5 });

    await pickOption('Quyết định', 'Yêu cầu sửa');
    fireEvent.change(screen.getByLabelText('Lý do từ chối'), { target: { value: 'Bổ sung giải trình' } });
    fireEvent.click(returnButton);
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1]).toMatchObject({ decision: 'REVISE', reason: 'Bổ sung giải trình', expectedPlanVersion: 3 });
  });

  it('keeps the form and shows the server message when the decision is stale', async () => {
    serve(pending());
    post('/stocktakes/st-1/resolution-plans/plan-1/review', () => HttpResponse.json({ message: 'Phương án đã được sửa đổi' }, { status: 409 }));
    reviewer();
    renderDetail();
    fireEvent.change(await screen.findByLabelText('Ý kiến duyệt'), { target: { value: 'Đồng ý' } });
    fireEvent.click(screen.getByRole('button', { name: 'Duyệt phương án' }));
    expect(await screen.findByText('Phương án đã được sửa đổi')).toBeInTheDocument();
    expect(screen.getByLabelText('Ý kiến duyệt')).toHaveValue('Đồng ý');
  });

  it('does not let the proposer decide their own plan', async () => {
    serve(pending());
    const bodies = post('/stocktakes/st-1/resolution-plans/plan-1/review');
    setUser(['stocktake:read', 'stock_adjustment:approve'], PROPOSER);
    renderDetail();
    expect(await screen.findByText(/không thể tự duyệt/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Duyệt phương án' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Từ chối / yêu cầu sửa' })).not.toBeInTheDocument();
    expect(bodies).toHaveLength(0);
  });

  it('shows the plan but no decision control without stock_adjustment:approve', async () => {
    serve(pending());
    setUser(['stocktake:read', 'stock_adjustment:create'], 'owner-2');
    renderDetail();
    expect(await screen.findByRole('heading', { name: 'Phương án ST_PLAN-0001 · bản 2' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Duyệt phương án' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Từ chối / yêu cầu sửa' })).not.toBeInTheDocument();
    expect(screen.queryByText(/không thể tự duyệt/)).not.toBeInTheDocument();
  });
});

describe('UC-103 record execution of the approved plan', () => {
  const twoLines = (records: ExecutionRecord[] = []) => fixture({
    workflowStatus: 'APPROVED',
    resolutionPlans: [plan({
      workflowStatus: 'APPROVED',
      items: [item(), item({ _id: 'pi-2', qtyBase: '1.5', details: { actionKind: 'DELTA', countId: 'c-1', deltaQty: '-1.5' } })],
      executionRecords: records,
    })],
  });
  const record = 'Ghi nhận thực hiện';
  const staff = () => setUser(['stocktake:read', 'stock_adjustment:update']);

  it('records a line only with a quantity and evidence and sends the plan version', async () => {
    serve(twoLines());
    const bodies = post('/stocktakes/st-1/resolution-plans/plan-1/executions');
    staff();
    renderDetail();
    expect(await screen.findByRole('heading', { name: 'Thực hiện phương án ST_PLAN-0001' })).toBeInTheDocument();
    fireEvent.click((await screen.findAllByRole('button', { name: record }))[0]);
    const form = within(await dialog());
    // The quantity starts at what is still outstanding for the line.
    expect(form.getByLabelText('Số lượng đã thực hiện')).toHaveValue('2');
    fireEvent.change(form.getByLabelText('Số lượng đã thực hiện'), { target: { value: '' } });
    fireEvent.click(form.getByRole('button', { name: record }));
    expect(await form.findByText('Vui lòng nhập thông tin')).toBeInTheDocument();
    expect(form.getByText('Cần tải lên ít nhất một tệp bằng chứng')).toBeInTheDocument();
    expect(bodies).toHaveLength(0);

    fireEvent.change(form.getByLabelText('Số lượng đã thực hiện'), { target: { value: '1.25' } });
    fireEvent.click(form.getByRole('button', { name: record }));
    await waitFor(() => expect(form.getByText('Cần tải lên ít nhất một tệp bằng chứng')).toBeInTheDocument());
    expect(bodies).toHaveLength(0);

    await uploadEvidence(await dialog());
    fireEvent.click(form.getByRole('button', { name: record }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toEqual({
      expectedPlanVersion: 3, itemId: 'pi-1', quantityBase: '1.25', evidenceIds: [EVIDENCE_ID],
      idempotencyKey: expect.any(String), expectedVersion: 5,
    });
  });

  it('does not upload evidence that is not an image or PDF', async () => {
    serve(twoLines());
    const bodies = post('/stocktakes/st-1/resolution-plans/plan-1/executions');
    let uploads = 0;
    server.use(http.post('*/stocktakes/st-1/evidence', () => { uploads += 1; return HttpResponse.json({ data: {} }); }));
    staff();
    renderDetail();
    fireEvent.click((await screen.findAllByRole('button', { name: record }))[0]);
    const form = within(await dialog());
    const input = (await dialog()).querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(['text'], 'ghi-chu.txt', { type: 'text/plain' })] } });
    fireEvent.click(form.getByRole('button', { name: record }));
    expect(await form.findByText('Cần tải lên ít nhất một tệp bằng chứng')).toBeInTheDocument();
    expect(bodies).toHaveLength(0);
    expect(uploads).toBe(0);
  });

  it.each([
    ['holder of stock_adjustment:update who is not an assigned counter', ['stocktake:read', 'stock_adjustment:update'], 'u-9'],
    ['assigned counter without stock_adjustment:update', ['stocktake:read', 'stock_adjustment:create'], COUNTER],
    ['Owner who can only approve and close', ['stocktake:read', 'stock_adjustment:approve', 'stock_adjustment:post'], 'owner-1'],
  ])('offers no recording control to a %s', async (_name, permissions, id) => {
    serve(twoLines());
    setUser(permissions, id);
    renderDetail();
    expect(await screen.findByRole('heading', { name: 'Thực hiện phương án ST_PLAN-0001' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: record })).not.toBeInTheDocument();
    expect(screen.queryByText(/Ghi nhận không ghi sổ tồn kho/)).not.toBeInTheDocument();
  });

  it('marks a fully executed line as complete and keeps the control only on the outstanding line', async () => {
    serve(twoLines([executed('pi-1', '2')]));
    staff();
    renderDetail();
    expect(await screen.findByText('Đủ')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: record })).toHaveLength(1);
  });

  it('keeps close unavailable until every line is fully executed', async () => {
    serve(twoLines([executed('pi-1', '2'), executed('pi-2', '1.4')]));
    setUser(['stocktake:read', 'stock_adjustment:post'], 'owner-1');
    renderDetail();
    expect(await screen.findByText(/Chưa thể chốt/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Chốt kiểm kê và mở khóa' })).not.toBeInTheDocument();
    cleanup();
    store.dispatch(baseApi.util.resetApiState());

    serve(twoLines([executed('pi-1', '2'), executed('pi-2', '0.5'), executed('pi-2', '1')]));
    renderDetail();
    expect(await screen.findByRole('button', { name: 'Chốt kiểm kê và mở khóa' })).toBeInTheDocument();
    expect(screen.queryByText(/Chưa thể chốt/)).not.toBeInTheDocument();
  });

  it('keeps the form and shows the server message when the record is refused', async () => {
    serve(twoLines());
    post('/stocktakes/st-1/resolution-plans/plan-1/executions', () => HttpResponse.json({ message: 'Vượt quá số lượng của dòng' }, { status: 422 }));
    staff();
    renderDetail();
    fireEvent.click((await screen.findAllByRole('button', { name: record }))[0]);
    const form = within(await dialog());
    await uploadEvidence(await dialog());
    fireEvent.click(form.getByRole('button', { name: record }));
    expect(await form.findByText('Vượt quá số lượng của dòng')).toBeInTheDocument();
    expect(form.getByLabelText('Số lượng đã thực hiện')).toHaveValue('2');
  });
});

describe('UC-105 close with the approved plan', () => {
  const close = 'Chốt kiểm kê và mở khóa';
  const approved = (changes: Partial<Stocktake> = {}, planChanges: Partial<Plan> = {}) => fixture({
    workflowStatus: 'APPROVED',
    resolutionPlans: [plan({
      workflowStatus: 'APPROVED',
      items: [
        item({ _id: 'pi-1', qtyBase: '2', details: { actionKind: 'DELTA', countId: 'c-1', deltaQty: '2' } }),
        item({ _id: 'pi-2', qtyBase: '1', details: { actionKind: 'DELTA', countId: 'c-1', deltaQty: '-1' } }),
      ],
      executionRecords: [executed('pi-1', '2'), executed('pi-2', '1')],
      ...planChanges,
    })],
    ...changes,
  });
  const owner = () => setUser(['stocktake:read', 'stock_adjustment:post'], 'owner-1');
  const volumeField = () => screen.getByLabelText(/thể tích thực đo phần tăng/);

  it('sends the plan, its version, the measured volume of a surplus line and the reason', async () => {
    serve(approved());
    const bodies = post('/stocktakes/st-1/close');
    owner();
    renderDetail();
    expect(await screen.findByLabelText(/thể tích thực đo phần tăng/)).toBeInTheDocument();
    // Only the surplus line asks for a measured volume.
    expect(screen.getAllByLabelText(/thể tích thực đo/)).toHaveLength(1);
    fireEvent.change(volumeField(), { target: { value: '1500000.5' } });
    fireEvent.change(screen.getByLabelText('Lý do chốt'), { target: { value: 'Đã xử lý đủ phương án' } });
    fireEvent.click(screen.getByRole('button', { name: close }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toEqual({
      reason: 'Đã xử lý đủ phương án',
      planId: 'plan-1',
      expectedPlanVersion: 3,
      packaging: [{ lineId: 'pi-1', portions: [{ packagingState: 'LOOSE', quantityBase: '2', measuredVolumeMm3: '1500000.5' }] }],
      idempotencyKey: expect.any(String),
      expectedVersion: 5,
    });
    expect(bodies[0]).not.toHaveProperty('selectedCounts');
  });

  it('omits packaging when no volume is measured and still requires a reason', async () => {
    serve(approved());
    const bodies = post('/stocktakes/st-1/close');
    owner();
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: close }));
    expect(await screen.findByText('Vui lòng nhập thông tin')).toBeInTheDocument();
    expect(bodies).toHaveLength(0);
    fireEvent.change(screen.getByLabelText('Lý do chốt'), { target: { value: 'Toàn bộ là thùng nguyên' } });
    fireEvent.click(screen.getByRole('button', { name: close }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toEqual({
      reason: 'Toàn bộ là thùng nguyên', planId: 'plan-1', expectedPlanVersion: 3, idempotencyKey: expect.any(String), expectedVersion: 5,
    });
  });

  it.each(['abc', '0', '-3', '1e3', '1,5'])('rejects the measured volume %j before sending', async volume => {
    serve(approved());
    const bodies = post('/stocktakes/st-1/close');
    owner();
    renderDetail();
    await screen.findByLabelText(/thể tích thực đo phần tăng/);
    fireEvent.change(volumeField(), { target: { value: volume } });
    fireEvent.change(screen.getByLabelText('Lý do chốt'), { target: { value: 'Đã xử lý' } });
    fireEvent.click(screen.getByRole('button', { name: close }));
    expect(await screen.findByText('Thể tích thực đo phải là số dương')).toBeInTheDocument();
    expect(bodies).toHaveLength(0);
    expect(screen.getByLabelText('Lý do chốt')).toHaveValue('Đã xử lý');
    expect(volumeField()).toHaveValue(volume);
  });

  it('closes on an IN_PROGRESS session whose plan is already marked EXECUTED', async () => {
    serve(approved({ workflowStatus: 'IN_PROGRESS' }, { workflowStatus: 'EXECUTED' }));
    const bodies = post('/stocktakes/st-1/close');
    owner();
    renderDetail();
    fireEvent.change(await screen.findByLabelText('Lý do chốt'), { target: { value: 'Hoàn tất' } });
    fireEvent.click(screen.getByRole('button', { name: close }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ planId: 'plan-1', expectedPlanVersion: 3 });
  });

  it('does not offer the close without stock_adjustment:post', async () => {
    serve(approved());
    setUser(['stocktake:read', 'stock_adjustment:update'], COUNTER);
    renderDetail();
    expect(await screen.findByRole('heading', { name: 'Thực hiện phương án ST_PLAN-0001' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: close })).not.toBeInTheDocument();
  });

  it('keeps the form and shows the server message when the close fails validation', async () => {
    serve(approved());
    post('/stocktakes/st-1/close', () => HttpResponse.json({ message: 'Hàng đang được giữ chỗ, không thể chốt' }, { status: 409 }));
    owner();
    renderDetail();
    fireEvent.change(await screen.findByLabelText('Lý do chốt'), { target: { value: 'Chốt phương án' } });
    fireEvent.click(screen.getByRole('button', { name: close }));
    expect(await screen.findByText('Hàng đang được giữ chỗ, không thể chốt')).toBeInTheDocument();
    expect(screen.getByLabelText('Lý do chốt')).toHaveValue('Chốt phương án');
  });
});
