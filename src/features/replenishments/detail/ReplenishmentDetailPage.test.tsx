import { cleanup, render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@test/msw/server';
import { store } from '@app/store';
import { ownerStore } from '@shared/lib';
import type { ReplenishmentOrder } from '@features/replenishments/types';
import { ReplenishmentDetailPage } from './ReplenishmentDetailPage';
import { ReplenishmentsListPage } from '../list/ReplenishmentsListPage';

function renderDetail(role: string, request: ReplenishmentOrder, permissions: string[] = []) {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role, permissions }));
  vi.spyOn(ownerStore, 'getReplenishmentById').mockReturnValue(request);
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[`/replenishments/${request.id}`]}>
        <Routes>
          <Route path="/replenishments/:id" element={<ReplenishmentDetailPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

describe('replenishment role actions', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('keeps pending requests read-only for accountants', async () => {
    const request = ownerStore.getReplenishments().find((order) => order.status === 'pending')!;
    renderDetail('accountant', request, ['purchase_order:create', 'supplier:read']);
    await screen.findByRole('heading', { name: request.code });
    expect(screen.queryByRole('button', { name: /Phê duyệt/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Từ chối/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tạo đơn mua hàng/ })).not.toBeInTheDocument();
  });

  it('allows owner approval and quantity adjustment on pending requests', async () => {
    const request = ownerStore.getReplenishments().find((order) => order.status === 'pending')!;
    renderDetail('owner', request);
    expect(await screen.findByRole('button', { name: /Phê duyệt/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Từ chối/ })).toBeInTheDocument();
    expect(screen.getAllByRole('spinbutton')).toHaveLength(request.items.length);
  });

  it('resets approval quantities when navigating to another request', async () => {
    const first = ownerStore.getReplenishments().find((order) => order.status === 'pending')!;
    const second: ReplenishmentOrder = {
      ...first,
      id: 'rep-navigation-test',
      code: 'RR-NAVIGATION-TEST',
      items: [{ ...first.items[0], approvedQty: 3 }],
    };
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'owner' }));
    vi.spyOn(ownerStore, 'getReplenishmentById').mockImplementation((id) =>
      id === second.id ? second : first,
    );
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={[`/replenishments/${first.id}`]}>
          <Link to={`/replenishments/${second.id}`}>Mở phiếu tiếp theo</Link>
          <Routes>
            <Route path="/replenishments/:id" element={<ReplenishmentDetailPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );
    fireEvent.change(screen.getAllByRole('spinbutton')[0], { target: { value: '7' } });
    fireEvent.click(screen.getByRole('link', { name: 'Mở phiếu tiếp theo' }));
    expect(await screen.findByRole('heading', { name: second.code })).toBeInTheDocument();
    expect(screen.getByRole('spinbutton')).toHaveValue(3);
  });

  it('offers warehouse draft editing and submission', async () => {
    const request = ownerStore.getReplenishments().find((order) => order.status === 'draft')!;
    renderDetail('warehouse', request);
    expect(await screen.findByRole('button', { name: /Sửa/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gửi duyệt/ })).toBeInTheDocument();
  });

  it('allows remaining approved lines after a partial PO conversion', async () => {
    const approved = ownerStore.getReplenishments().find((order) => order.status === 'approved')!;
    const request = { ...approved, status: 'po_created' as const, items: [{ ...approved.items[0], approvedQty: 4, purchaseOrderId: undefined }] };
    renderDetail('accountant', request, ['purchase_order:create', 'supplier:read']);
    expect(await screen.findByRole('button', { name: /Tạo đơn mua hàng/ })).toBeInTheDocument();
  });

  it('does not offer PO creation for consumed or zero approved lines', async () => {
    const approved = ownerStore.getReplenishments().find((order) => order.status === 'approved')!;
    const request = { ...approved, items: [{ ...approved.items[0], approvedQty: 4, purchaseOrderId: 'po-existing' }, { ...approved.items[0], id: 'zero', approvedQty: 0 }] };
    renderDetail('accountant', request, ['purchase_order:create', 'supplier:read']);
    await screen.findByRole('heading', { name: request.code });
    expect(screen.queryByRole('button', { name: /Tạo đơn mua hàng/ })).not.toBeInTheDocument();
  });

  it('starts accountants on approved requests without batch approval', async () => {
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'accountant' }));
    render(
      <Provider store={store}>
        <MemoryRouter>
          <ReplenishmentsListPage />
        </MemoryRouter>
      </Provider>,
    );
    const tab = await screen.findByRole('tab', { name: /Đã duyệt/ });
    expect(tab).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('button', { name: /Tạo yêu cầu/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Duyệt hàng loạt/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });
});

describe('UC-02 View replenishment request details (ReplenishmentDetailPage)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  function renderApiDetail(id = '671e00000000000000000001', role = 'owner', permissions: string[] = []) {
    localStorage.setItem('tile_erp_user', JSON.stringify({ role, permissions }));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={[`/replenishments/${id}`]}>
          <Routes>
            <Route path="/replenishments/:id" element={<ReplenishmentDetailPage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );
  }

  it('renders document header, version, status, and warehouse info from API', async () => {
    renderApiDetail();

    expect(await screen.findByRole('heading', { name: 'RR-20261027-0001' })).toBeInTheDocument();
    expect(screen.getAllByText('Phiên bản v1').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Kho Hà Nội \(Kho Tổng\)/)[0]).toBeInTheDocument();
    expect(screen.getAllByText('Chờ duyệt').length).toBeGreaterThanOrEqual(1);
  });

  it('renders requested lines table with real-time stock and converted quantities', async () => {
    renderApiDetail();

    // Product SKU and Name
    expect(await screen.findByText('TILE-PRIM-80')).toBeInTheDocument();
    expect(screen.getByText('Gạch Prime Khắc Kim 80x80')).toBeInTheDocument();

    // Requested entered quantity & base quantity
    expect(screen.getAllByText('50 Thùng').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('72 Mét vuông')).toBeInTheDocument();
    expect(screen.getByText('(Tỷ lệ quy đổi: 1.44)')).toBeInTheDocument();

    // Current warehouse available stock
    expect(screen.getByText('15,5 Mét vuông')).toBeInTheDocument();
  });

  it('renders approval history and related purchase orders sections', async () => {
    renderApiDetail();

    // Approval history
    expect(await screen.findByText('Lịch sử phê duyệt theo phiên bản')).toBeInTheDocument();
    expect(screen.getByText('Đã duyệt theo yêu cầu tiến độ')).toBeInTheDocument();

    // Related PO reference
    expect(screen.getByText('Chứng từ liên quan & Phân bổ chuỗi cung ứng')).toBeInTheDocument();
    expect(screen.getByText('PO-202610-001')).toBeInTheDocument();
  });

  it('opens line evaluation snapshot modal on demand', async () => {
    renderApiDetail();

    const detailBtn = await screen.findByRole('button', { name: /Xem chi tiết/ });
    fireEvent.click(detailBtn);

    // Modal opens
    expect(
      await screen.findByText(/Chi tiết Nguồn nhu cầu & Đánh giá hệ thống · Dòng #1/),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Thiếu hàng đơn bán (SO)').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Cung cấp cho công trình Gamuda').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Lượng hệ thống gợi ý:')).toBeInTheDocument();
  });

  it('allows accountant to open create purchase order modal from approved API replenishment', async () => {
    renderApiDetail('671e00000000000000000002', 'accountant', ['purchase_order:create', 'supplier:read']);

    const createPoBtn = await screen.findByRole('button', { name: /Tạo đơn mua hàng/i });
    expect(createPoBtn).toBeInTheDocument();

    fireEvent.click(createPoBtn);

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getAllByText('RR-20261027-0002').length).toBeGreaterThanOrEqual(1);
  });

  it('submits review approval without sending evaluations payload', async () => {
    let capturedReviewBody: Record<string, unknown> | null = null;
    server.use(
      http.post('*/replenishments/:id/review', async ({ request }) => {
        capturedReviewBody = (await request.json()) as Record<string, unknown> | null;
        return HttpResponse.json({ success: true, data: { id: '671e00000000000000000001', workflowStatus: 'APPROVED' } });
      }),
    );

    renderApiDetail('671e00000000000000000001', 'owner', ['replenishment_request:approve']);
    const approveBtn = await screen.findByRole('button', { name: /Phê duyệt/ });
    fireEvent.click(approveBtn);

    const dialog = await screen.findByRole('dialog');
    const confirmApproveBtn = within(dialog).getByRole('button', { name: /Xác nhận duyệt/ });
    fireEvent.click(confirmApproveBtn);

    await waitFor(() => expect(capturedReviewBody).not.toBeNull());
    expect(capturedReviewBody).toMatchObject({
      decision: 'APPROVE',
    });
    expect(capturedReviewBody).not.toHaveProperty('evaluations');
  });

  it('navigates back to the previous page or falls back to /replenishments when opened directly', async () => {
    const request = ownerStore.getReplenishments()[0]!;
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'owner' }));
    vi.spyOn(ownerStore, 'getReplenishmentById').mockReturnValue(request);

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/purchase-orders/po-1', `/replenishments/${request.id}`]}>
          <Routes>
            <Route path="/purchase-orders/:id" element={<div>Previous PO Page</div>} />
            <Route path="/replenishments/:id" element={<ReplenishmentDetailPage />} />
            <Route path="/replenishments" element={<div>Replenishments List Page</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Quay lại/i }));
    expect(await screen.findByText('Previous PO Page')).toBeInTheDocument();

    cleanup();
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={[`/replenishments/${request.id}`]}>
          <Routes>
            <Route path="/replenishments/:id" element={<ReplenishmentDetailPage />} />
            <Route path="/replenishments" element={<div>Replenishments List Page</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Quay lại/i }));
    expect(await screen.findByText('Replenishments List Page')).toBeInTheDocument();
  });

  it('shows rounding preview on detail conversion and approval input for area units', async () => {
    const { mockReplenishmentDetail } = await import('@test/msw/handlers');
    server.use(
      http.get('*/replenishments/:id', () =>
        HttpResponse.json({
          success: true,
          data: {
            ...mockReplenishmentDetail,
            id: '671e00000000000000000099',
            documentNo: 'RR-AREA-001',
            lines: [
              {
                ...mockReplenishmentDetail.lines[0],
                id: 'line-area-1',
                product: {
                  id: 'prod-area-1',
                  sku: 'GAC-60',
                  name: 'Gạch lát 60x60',
                  isActive: true,
                  wholeBaseUnits: true,
                },
                enteredQty: '100',
                enteredUom: { id: 'uom-m2', code: 'M2', name: 'm²', areaMm2: '1000000' },
                conversionSnapshot: '2.777777777778',
                qtyBase: '278',
                baseUom: { id: 'uom-piece', code: 'PIECE', name: 'Viên' },
              },
            ],
          },
        }),
      ),
    );

    renderApiDetail('671e00000000000000000099', 'owner', ['replenishment_request:approve']);

    expect(await screen.findByText('278 Viên')).toBeInTheDocument();
    expect(screen.getByText('→ 278 Viên')).toBeInTheDocument();
    expect(screen.getAllByText('Làm tròn lên từ 277,778')).toHaveLength(2);
  });
});



