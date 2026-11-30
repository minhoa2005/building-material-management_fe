import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { server } from '@test/msw/server';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { LiveAdjustmentDetailPage } from '@features/adjustments/detail/LiveAdjustmentDetailPage';

const A = 'a'.repeat(24);
const B = 'b'.repeat(24);

const line = (changes: Record<string, unknown> = {}) => ({
  id: 'i1', lineNo: 1, productId: 'prod-1', lotId: 'lot-1', productNameSnapshot: 'Gạch men 60x60', baseUnitSnapshot: 'Viên',
  qtyBase: '2.25', executedQtyBase: '1', details: { actionKind: 'DELTA', deltaQty: '-2.25', countId: 'c1', fromBalanceId: null, toBalanceId: null, holdId: null },
  snapshotId: 's1', fromSnapshotId: null, toSnapshotId: null,
  variance: { locationId: 'loc-1', qualityStatus: 'GOOD', baseUnit: 'Viên', bookQtyBase: '10.25', countedQtyBase: '8', differenceBase: '-2.25' },
  ...changes,
});
const detail = (changes: Record<string, unknown> = {}, plan: Record<string, unknown> = {}) => ({
  plan: {
    id: B, documentNo: 'DC-HN-261101-0002', workflowStatus: 'PENDING_APPROVAL', version: 1, planVersion: 2, scopeVersion: 1,
    previousPlanId: A, reason: 'Đã chỉnh số lượng sau khi trả lại', note: null, createdBy: 'u1', proposedBy: 'u1', proposedAt: '2026-11-03T02:30:00Z',
    approvalId: null, closureBatchId: null, closedBy: null, closedAt: null,
    items: [line()], selectedCounts: [{ snapshotId: 's1', countId: 'c1' }], reviewDecisions: [], executionRecords: [],
    ...plan,
  },
  stocktake: { id: 'st-1', documentNo: 'KK-HN-261101-0001', workflowStatus: 'RECONCILING', version: 3,
    header: { warehouseId: 'wh-1', scopeVersion: 1, scopeLocationIds: ['loc-1'], plannedAt: null, cutoffAt: '2026-11-01T01:00:00Z', activatedAt: null, completedAt: null } },
  versions: [
    { id: A, documentNo: 'DC-HN-261101-0001', planVersion: 1, workflowStatus: 'REJECTED' },
    { id: B, documentNo: 'DC-HN-261101-0002', planVersion: 2, workflowStatus: 'PENDING_APPROVAL' },
  ],
  snapshots: [{ id: 's1', locationId: 'loc-1', batchId: 'lot-1', sourceBalanceId: 'bal-1', ownerType: 'STORE', ownerId: null, qualityStatus: 'GOOD', bookQtyBase: '10.25', baseUnitSnapshot: 'Viên', origin: 'BOOK' }],
  counts: [],
  lookups: {
    warehouses: [{ id: 'wh-1', code: 'WH-HN', name: 'Kho Hà Nội' }],
    locations: [{ id: 'loc-1', warehouseId: 'wh-1', code: 'A-01', name: 'Kệ A' }],
    batches: [{ id: 'lot-1', productId: 'prod-1', manufacturerLot: 'L-001' }],
    products: [{ id: 'prod-1', sku: 'SKU-1', name: 'Gạch men 60x60' }],
    users: [{ id: 'u1', username: 'thukho', fullName: 'Nguyễn Thủ Kho' }, { id: 'u2', username: 'chu', fullName: 'Chủ Cửa Hàng' }],
  },
  ...changes,
});

const setUser = (permissions: string[]) => {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'owner', name: 'Chủ Cửa Hàng', permissions }));
  window.dispatchEvent(new Event('storage'));
};
const full = ['stock_adjustment:read', 'stocktake:read'];
function renderPage(id = B) {
  return render(<Provider store={store}><MemoryRouter initialEntries={[`/adjustments/${id}`]}>
    <Routes><Route path="/adjustments/:id" element={<LiveAdjustmentDetailPage/>}/><Route path="/adjustments" element={<div>Danh sách</div>}/></Routes>
  </MemoryRouter></Provider>);
}
const respond = (doc: unknown) => server.use(http.get('*/stocktakes/resolution-plans/:planId', () => HttpResponse.json({ success: true, data: doc })));
const noDecisionControls = () => {
  for (const name of [/^Duyệt/, /^Từ chối/, /Trả lại/, /Ghi nhận thực hiện$/, /Chốt/, /Tạo/, /Lập/]) expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
};

afterEach(() => {
  cleanup();
  localStorage.clear();
  store.dispatch(baseApi.util.resetApiState());
});

describe('resolution request detail (UC-101)', () => {
  it('shows exact book, counted and negative difference in the base unit, proposer and a link to the stocktake', async () => {
    respond(detail());
    setUser(full);
    renderPage();
    expect(await screen.findByRole('heading', { name: /DC-HN-261101-0002/ })).toBeInTheDocument();
    const row = screen.getByText('Gạch men 60x60', { selector: '.font-medium' }).closest('tr')!;
    expect(within(row).getByText('SKU-1, Lô L-001')).toBeInTheDocument();
    expect(within(row).getByText('A-01, Kệ A')).toBeInTheDocument();
    expect(within(row).getByText('10.25 Viên')).toBeInTheDocument();
    expect(within(row).getByText('8 Viên')).toBeInTheDocument();
    expect(within(row).getByText('-2.25 Viên')).toBeInTheDocument();
    expect(within(row).getByText('Thiếu so với sổ')).toBeInTheDocument();
    expect(within(row).getByText('Giảm 2.25')).toBeInTheDocument();
    expect(screen.getByText('Nguyễn Thủ Kho')).toBeInTheDocument();
    expect(screen.getByText('WH-HN, Kho Hà Nội')).toBeInTheDocument();
    expect(screen.getByText('Đã chỉnh số lượng sau khi trả lại')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'KK-HN-261101-0001, Chờ duyệt chênh lệch' })).toHaveAttribute('href', '/stocktakes/st-1');
    expect(screen.getByRole('link', { name: 'Mở phiếu kiểm kê KK-HN-261101-0001' })).toHaveAttribute('href', '/stocktakes/st-1');
    noDecisionControls();
  });

  it('keeps a pending request free of approve or reject controls and points to the stocktake', async () => {
    respond(detail());
    setUser(full);
    renderPage();
    await screen.findByRole('heading', { name: /DC-HN-261101-0002/ });
    expect(within(screen.getByRole('heading', { level: 1 })).getByText('Chờ duyệt')).toBeInTheDocument();
    expect(screen.getByText(/Phương án cũ, chỉ xem/)).toBeInTheDocument();
    expect(screen.getAllByRole('button').map(b => b.textContent)).toEqual(['Lịch sử phương án', 'Xuất Excel', 'Mở phiếu kiểm kê KK-HN-261101-0001']);
    noDecisionControls();
  });

  it('shows each version with its own decision history and links between a returned and a resubmitted request', async () => {
    server.use(http.get('*/stocktakes/resolution-plans/:planId', ({ params }) => HttpResponse.json({ success: true, data: params.planId === A
      ? detail({}, { id: A, documentNo: 'DC-HN-261101-0001', workflowStatus: 'REJECTED', planVersion: 1, previousPlanId: null, reason: 'Số lượng ban đầu',
        reviewDecisions: [{ decisionId: 'd1', revision: 1, reviewedBy: 'u2', reviewedAt: '2026-11-02T03:00:00Z', decision: 'REJECT', reason: 'Thiếu bằng chứng vỡ hàng' }] })
      : detail() })));
    setUser(full);
    renderPage(B);
    await screen.findByRole('heading', { name: /DC-HN-261101-0002/ });
    expect(screen.getByText('Phiên bản này chưa có quyết định nào được ghi nhận')).toBeInTheDocument();
    expect(screen.queryByText('Thiếu bằng chứng vỡ hàng')).not.toBeInTheDocument();
    expect(screen.getByText('Đang xem')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'DC-HN-261101-0001' }));
    expect(await screen.findByRole('heading', { name: /DC-HN-261101-0001/ })).toBeInTheDocument();
    expect(screen.getByText('Thiếu bằng chứng vỡ hàng')).toBeInTheDocument();
    expect(screen.getByText('Từ chối', { selector: '.ant-tag' })).toBeInTheDocument();
    expect(screen.getByText('Chủ Cửa Hàng')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'DC-HN-261101-0002' })).toHaveAttribute('href', `/adjustments/${B}`);
  });

  it('marks unresolved evidence and references as unavailable while the rest stays readable', async () => {
    const ghost = 'f'.repeat(24);
    respond(detail({}, {
      workflowStatus: 'EXECUTED',
      items: [line(), line({ id: 'i2', lotId: ghost, variance: null, productNameSnapshot: 'Gạch cũ' })],
      executionRecords: [{ itemId: 'i1', performedBy: ghost, performedAt: '2026-11-04T01:00:00Z', quantityBase: '1', transactionId: null, note: null,
        evidence: [{ id: 'e1', available: true, status: 'ATTACHED', originalName: 'anh-vo-hang.jpg', mediaType: 'image/jpeg' }, { id: ghost, available: false }] }],
    }));
    setUser(full);
    renderPage();
    await screen.findByRole('heading', { name: /DC-HN-261101-0002/ });
    expect(screen.getByText('anh-vo-hang.jpg (image/jpeg)')).toBeInTheDocument();
    expect(screen.getByText('Bằng chứng Không khả dụng (…ffffff)')).toBeInTheDocument();
    const ghostRow = screen.getByText('Gạch cũ').closest('tr')!;
    expect(within(ghostRow).getAllByText('Không khả dụng').length).toBeGreaterThanOrEqual(3);
    expect(within(ghostRow).getByText('Không khả dụng (…ffffff)')).toBeInTheDocument();
    expect(within(ghostRow).getByText('Giảm 2.25')).toBeInTheDocument();
    const executionRow = screen.getByText('anh-vo-hang.jpg (image/jpeg)').closest('tr')!;
    expect(within(executionRow).getByText('Không khả dụng (…ffffff)')).toBeInTheDocument();
    expect(within(screen.getByText('Gạch men 60x60', { selector: '.font-medium' }).closest('tr')!).getByText('-2.25 Viên')).toBeInTheDocument();
  });

  it('shows a forbidden result when the server refuses the request', async () => {
    server.use(http.get('*/stocktakes/resolution-plans/:planId', () => HttpResponse.json({ success: false, message: 'Forbidden' }, { status: 403 })));
    setUser(full);
    renderPage();
    expect(await screen.findByText('Bạn không có quyền xem phương án này')).toBeInTheDocument();
    expect(screen.queryByText('Gạch men 60x60')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Về lịch sử phương án' })).toHaveAttribute('href', '/adjustments');
  });

  it('shows not found for an unknown request without rendering another record', async () => {
    server.use(http.get('*/stocktakes/resolution-plans/:planId', () => HttpResponse.json({ success: false, message: 'Not found' }, { status: 404 })));
    setUser(full);
    renderPage();
    expect(await screen.findByText('Không tìm thấy phương án')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thử lại' })).not.toBeInTheDocument();
  });

  it('offers a retry for other failures', async () => {
    server.use(http.get('*/stocktakes/resolution-plans/:planId', () => HttpResponse.json({ success: false, message: 'Máy chủ bận' }, { status: 500 })));
    setUser(full);
    renderPage();
    expect(await screen.findByText('Không tải được chi tiết phương án')).toBeInTheDocument();
    // The global error middleware also toasts the same message.
    expect((await screen.findAllByText('Máy chủ bận')).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
  });

  it('refuses without stock_adjustment:read and sends no request', async () => {
    let requested = 0;
    server.use(http.get('*/stocktakes/resolution-plans/:planId', () => { requested++; return HttpResponse.json({ data: detail() }); }));
    setUser(['stocktake:read']);
    renderPage();
    expect(await screen.findByText('Bạn không có quyền xem lịch sử phương án')).toBeInTheDocument();
    expect(requested).toBe(0);
  });

  it('shows the stocktake number as text when the user cannot read stocktakes', async () => {
    respond(detail());
    setUser(['stock_adjustment:read']);
    renderPage();
    await screen.findByRole('heading', { name: /DC-HN-261101-0002/ });
    expect(screen.getByText(/KK-HN-261101-0001/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /KK-HN-261101-0001/ })).not.toBeInTheDocument();
  });
});
