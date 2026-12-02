import { cleanup, render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@test/msw/server';
import { store } from '@app/store';
import { ownerStore } from '@shared/lib';
import type { ReplenishmentOrder } from '@features/replenishments/types';
import { ReplenishmentDetailPage } from '@features/replenishments/detail/ReplenishmentDetailPage';
import { ReplenishmentsListPage } from '@features/replenishments/list/ReplenishmentsListPage';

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
    expect(screen.queryByRole('button', { name: /Duyệt/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Từ chối/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tạo đơn/ })).not.toBeInTheDocument();
  });

  it('allows owner approval and quantity adjustment on pending requests', async () => {
    const request = ownerStore.getReplenishments().find((order) => order.status === 'pending')!;
    renderDetail('owner', request);
    expect(await screen.findByRole('button', { name: /(?:check-circle\s+)?Duyệt$/ })).toBeInTheDocument();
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
    expect(await screen.findByRole('button', { name: /Tạo đơn/ })).toBeInTheDocument();
  });

  it('does not offer PO creation for consumed or zero approved lines', async () => {
    const approved = ownerStore.getReplenishments().find((order) => order.status === 'approved')!;
    const request = { ...approved, items: [{ ...approved.items[0], approvedQty: 4, purchaseOrderId: 'po-existing' }, { ...approved.items[0], id: 'zero', approvedQty: 0 }] };
    renderDetail('accountant', request, ['purchase_order:create', 'supplier:read']);
    await screen.findByRole('heading', { name: request.code });
    expect(screen.queryByRole('button', { name: /Tạo đơn/ })).not.toBeInTheDocument();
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
    expect(screen.queryByRole('button', { name: /Tạo mới|Tạo yêu cầu/ })).not.toBeInTheDocument();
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

  it('renders document header, status, and warehouse info from API', async () => {
    renderApiDetail();

    expect(await screen.findByRole('heading', { name: 'RR-20261027-0001' })).toBeInTheDocument();
    expect(screen.queryByText(/Phiên bản v/i)).not.toBeInTheDocument();
    expect(screen.getAllByText(/Kho Hà Nội \(Kho Tổng\)/)[0]).toBeInTheDocument();
    expect(screen.getByText('Chờ duyệt')).toBeInTheDocument();
  });

  it('renders requested lines table with real-time stock and converted quantities', async () => {
    renderApiDetail();

    // Product SKU and Name
    expect(await screen.findByText('TILE-PRIM-80')).toBeInTheDocument();
    expect(screen.getByText('Gạch Prime Khắc Kim 80x80')).toBeInTheDocument();

    // Requested entered quantity & breakdown
    expect(screen.getAllByText('50 Thùng').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('50 Thùng, 72 Mét vuông')).toBeInTheDocument();

    // Current warehouse available stock
    expect(screen.getByText('15,5 Mét vuông')).toBeInTheDocument();
  });

  it('renders approval history and related purchase orders sections', async () => {
    renderApiDetail();

    // Approval history
    expect(await screen.findByText('Lịch sử duyệt')).toBeInTheDocument();
    expect(screen.getByText('Đã duyệt theo yêu cầu tiến độ')).toBeInTheDocument();

    // Related PO reference
    expect(screen.getByText('Đơn hàng & giữ chỗ')).toBeInTheDocument();
    expect(screen.getByText('PO-202610-001')).toBeInTheDocument();
  });

  it('opens line evaluation snapshot modal on demand', async () => {
    renderApiDetail();

    const detailBtn = await screen.findByRole('button', { name: /Xem chi tiết/ });
    fireEvent.click(detailBtn);

    // Modal opens
    expect(
      await screen.findByText(/Chi tiết Nguồn nhu cầu & Đánh giá hệ thống, Dòng #1/),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Thiếu hàng theo yêu cầu của khách').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Cung cấp cho công trình Gamuda').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Đánh giá khi lập yêu cầu')).toBeInTheDocument();
    expect(screen.getByText('Lượng hệ thống gợi ý:')).toBeInTheDocument();
  });

  it('allows accountant to open create purchase order modal from approved API replenishment', async () => {
    renderApiDetail('671e00000000000000000002', 'accountant', ['purchase_order:create', 'supplier:read']);

    const createPoBtn = await screen.findByRole('button', { name: /Tạo đơn/i });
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
    const approveBtn = await screen.findByRole('button', { name: /Duyệt$/ });
    fireEvent.click(approveBtn);

    const dialog = await screen.findByRole('dialog');
    const confirmApproveBtn = within(dialog).getByRole('button', { name: /Duyệt/ });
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

  it('shows the rounded approval total on load, overwrites m2 on blur, and submits approvedQtyBase only', async () => {
    let capturedReviewBody: Record<string, unknown> | null = null;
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
                enteredQty: '100.08',
                enteredUnit: 'M2',
                enteredUom: { id: 'uom-m2', code: 'M2', name: 'm²', areaMm2: '1000000' },
                conversionSnapshot: '2.777777777778',
                qtyBase: '278',
                baseUom: { id: 'uom-piece', code: 'PIECE', name: 'Viên' },
              },
            ],
          },
        }),
      ),
      http.post('*/replenishments/:id/review', async ({ request }) => {
        capturedReviewBody = (await request.json()) as Record<string, unknown> | null;
        return HttpResponse.json({
          success: true,
          data: { id: '671e00000000000000000099', workflowStatus: 'APPROVED' },
        });
      }),
    );

    renderApiDetail('671e00000000000000000099', 'owner', ['replenishment_request:approve']);

    expect(await screen.findByText('100,08 m²')).toBeInTheDocument();
    expect(screen.getAllByText('278 Viên, 100,08 m²').length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText(/Làm tròn lên/)).not.toBeInTheDocument();
    const approvalInput = screen.getByRole('spinbutton', { name: 'Số lượng duyệt GAC-60' });
    expect(approvalInput).toHaveValue(100.08);
    expect(screen.getByText('Tổng duyệt: 278 Viên')).toBeInTheDocument();

    fireEvent.change(approvalInput, { target: { value: '10' } });
    expect(screen.getByText('Tổng duyệt: 28 Viên')).toBeInTheDocument();
    fireEvent.blur(approvalInput);
    await waitFor(() => expect(approvalInput).toHaveValue(10.08));

    fireEvent.change(screen.getByLabelText('Lý do duyệt giảm dòng 1'), {
      target: { value: 'Giảm theo tồn kho' },
    });
    fireEvent.click(screen.getByRole('button', { name: /(?:check-circle\s+)?Duyệt$/ }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /Duyệt/ }));

    await waitFor(() => expect(capturedReviewBody).not.toBeNull());
    expect(capturedReviewBody).toMatchObject({
      decision: 'APPROVE',
      lines: [
        {
          lineId: 'line-area-1',
          approvedQtyBase: '28',
          reason: 'Giảm theo tồn kho',
        },
      ],
    });
    expect(
      ((capturedReviewBody as Record<string, unknown> | null)?.lines as Array<Record<string, unknown>>)?.[0],
    ).not.toHaveProperty('approvedEnteredQty');
  });

  it('preserves a one-millionth reduction in the approval payload for a large decimal quantity', async () => {
    const { mockReplenishmentDetail } = await import('@test/msw/handlers');
    const line = mockReplenishmentDetail.lines[0];
    const requestId = '671e00000000000000000098';
    let review: unknown;
    server.use(
      http.get('*/replenishments/:id', () => HttpResponse.json({
        success: true,
        data: { ...mockReplenishmentDetail, id: requestId, lines: [{
          ...line,
          product: { ...line.product, sku: 'DEC-01', wholeBaseUnits: false },
          qtyBase: '99999999999999.000002',
          enteredQty: '99999999999999.000002',
          enteredUnit: 'M2',
          enteredUom: { code: 'M2', name: 'm²' },
          baseUom: { code: 'M2', name: 'm²' },
          conversionSnapshot: '1',
        }] },
      })),
      http.post('*/replenishments/:id/review', async ({ request }) => {
        review = await request.json();
        return HttpResponse.json({ success: true, data: { id: requestId, workflowStatus: 'APPROVED' } });
      }),
    );
    renderApiDetail(requestId, 'owner', ['replenishment_request:approve']);
    const input = await screen.findByRole('spinbutton', { name: 'Số lượng duyệt DEC-01' });
    fireEvent.change(input, { target: { value: '99999999999999.000001' } });
    fireEvent.blur(input);
    fireEvent.change(screen.getByLabelText('Lý do duyệt giảm dòng 1'), { target: { value: 'Giảm theo lượng cần' } });
    fireEvent.click(screen.getByRole('button', { name: /(?:check-circle\s+)?Duyệt$/ }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /Duyệt/ }));
    await waitFor(() => expect(review).toMatchObject({
      lines: [{ approvedQtyBase: '99999999999999.000001', reason: 'Giảm theo lượng cần' }],
    }));
  });

  it('supports match-all and reset-all-to-zero approval buttons', async () => {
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
                enteredQty: '100.08',
                enteredUnit: 'M2',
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
    expect(await screen.findByText('Tổng duyệt: 278 Viên')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Đặt về 0/ }));
    expect(screen.getByText('Tổng duyệt: 0 Viên')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Duyệt gợi ý/ }));
    expect(screen.getByText('Tổng duyệt: 278 Viên')).toBeInTheDocument();
  });

  it('displays rejection reason alert banner at the top when API status is REJECTED', async () => {
    const { mockReplenishmentDetail } = await import('@test/msw/handlers');
    server.use(
      http.get('*/replenishments/:id', () =>
        HttpResponse.json({
          success: true,
          data: {
            ...mockReplenishmentDetail,
            id: '671e00000000000000000101',
            documentNo: 'RR-REJECTED-001',
            workflowStatus: 'REJECTED',
            latestDecision: {
              id: 'dec-rej-1',
              documentVersion: 1,
              isForCurrentVersion: true,
              decisionKind: 'REPLENISHMENT_APPROVAL',
              decision: 'REJECT',
              requestedBy: { id: 'u1', fullName: 'Nguyễn Văn Kho' },
              decidedBy: { id: 'owner-1', fullName: 'Trần Chủ Cửa Hàng' },
              decidedAt: '2026-10-28T10:00:00.000Z',
              reason: 'Kho còn đủ hàng tồn thực tế, chưa cần nhập thêm',
            },
          },
        }),
      ),
    );

    renderApiDetail('671e00000000000000000101', 'warehouse', ['replenishment_request:read']);

    expect(await screen.findByText('Đề nghị đã bị từ chối')).toBeInTheDocument();
    expect(
      screen.getByText('Kho còn đủ hàng tồn thực tế, chưa cần nhập thêm'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Trần Chủ Cửa Hàng/)).toBeInTheDocument();
  });

  it('shows PO linked progress per line for APPROVED requests', async () => {
    const { mockReplenishmentDetail } = await import('@test/msw/handlers');
    server.use(
      http.get('*/replenishments/:id', () =>
        HttpResponse.json({
          success: true,
          data: {
            ...mockReplenishmentDetail,
            id: '671e00000000000000000102',
            documentNo: 'RR-APPROVED-PO-1',
            workflowStatus: 'APPROVED',
            lines: [
              {
                ...mockReplenishmentDetail.lines[0],
                id: 'line-po-1',
                approvedQtyBase: '72',
              },
            ],
            purchaseLineLinks: [
              {
                id: 'plink-1',
                replenishmentLineId: 'line-po-1',
                purchaseLineId: 'po-line-1',
                linkedQtyBase: '36',
                purchaseOrder: {
                  id: 'po-101',
                  documentKind: 'PO',
                  access: 'READABLE',
                  documentNo: 'PO-202610-001',
                  workflowStatus: 'OPEN',
                },
              },
            ],
          },
        }),
      ),
    );

    renderApiDetail('671e00000000000000000102', 'accountant', [
      'replenishment_request:read',
      'purchase_order:create',
      'supplier:read',
    ]);

    expect(
      await screen.findByText('Đã lập PO: 36 / 72 Mét vuông · Còn chờ đặt: 36 Mét vuông'),
    ).toBeInTheDocument();
  });

  it('shows received-full status and allows accountant to close an APPROVED request without draft POs', async () => {
    let capturedCloseBody: Record<string, unknown> | undefined;
    const { mockReplenishmentDetail } = await import('@test/msw/handlers');
    server.use(
      http.get('*/replenishments/:id', () =>
        HttpResponse.json({
          success: true,
          data: {
            ...mockReplenishmentDetail,
            id: '671e00000000000000000199',
            documentNo: 'RR-MULTI-PO-1',
            workflowStatus: 'APPROVED',
            version: 3,
            lines: [
              {
                ...mockReplenishmentDetail.lines[0],
                id: 'line-rec-1',
                approvedQtyBase: '72',
              },
            ],
            purchaseReferences: [
              {
                id: 'po-done-1',
                documentKind: 'PO',
                access: 'READABLE',
                documentNo: 'PO-202611-001',
                workflowStatus: 'COMPLETED',
              },
            ],
            purchaseLineLinks: [
              {
                id: 'plink-done-1',
                replenishmentLineId: 'line-rec-1',
                purchaseLineId: 'po-line-done-1',
                linkedQtyBase: '72',
                receivedQtyBase: '72',
                purchaseOrder: {
                  id: 'po-done-1',
                  documentKind: 'PO',
                  access: 'READABLE',
                  documentNo: 'PO-202611-001',
                  workflowStatus: 'COMPLETED',
                },
              },
            ],
          },
        }),
      ),
      http.post('*/replenishments/:id/close', async ({ request }) => {
        capturedCloseBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          success: true,
          data: { id: '671e00000000000000000199', workflowStatus: 'CLOSED', version: 4 },
        });
      }),
    );

    renderApiDetail('671e00000000000000000199', 'accountant', [
      'replenishment_request:read',
      'purchase_order:create',
      'supplier:read',
    ]);

    expect(await screen.findByText('Đã nhận đủ (72 / 72 Mét vuông)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tạo đơn/i })).not.toBeInTheDocument();

    const closeBtn = screen.getByRole('button', { name: /Đóng đề nghị/i });
    fireEvent.click(closeBtn);

    const dialog = await screen.findByRole('dialog');
    const reasonInput = within(dialog).getByLabelText(/Lý do đóng đề nghị/i);
    fireEvent.change(reasonInput, { target: { value: 'Đã đặt và nhận đủ nhu cầu' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Xác nhận đóng/i }));

    await waitFor(() => expect(capturedCloseBody).toBeDefined());
    expect(capturedCloseBody?.reason).toBe('Đã đặt và nhận đủ nhu cầu');
    expect(capturedCloseBody?.expectedVersion).toBe(3);
  });

  it('places Hủy phiếu in the command bar and opens cancel dialog on click', async () => {
    renderApiDetail('671e00000000000000000001', 'warehouse', [
      'replenishment_request:read',
      'replenishment_request:update',
    ]);

    const cancelBtn = await screen.findByRole('button', { name: /Hủy phiếu/i });
    fireEvent.click(cancelBtn);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Hủy đề nghị nhập hàng: RR-20261027-0001/)).toBeInTheDocument();
  });

  it('shows Hủy phiếu for owner on APPROVED requests when only CANCELLED purchase orders exist in history', async () => {
    let capturedCancelBody: Record<string, unknown> | null = null;
    const { mockApprovedReplenishmentDetail } = await import('@test/msw/handlers');
    server.use(
      http.get('*/replenishments/:id', () =>
        HttpResponse.json({
          success: true,
          data: {
            ...mockApprovedReplenishmentDetail,
            id: '671e00000000000000000104',
            documentNo: 'RR-APPROVED-CANCELLED-PO',
            workflowStatus: 'APPROVED',
            purchaseReferences: [
              {
                id: 'po-cancelled-1',
                documentKind: 'PO',
                access: 'READABLE',
                documentNo: 'PO-202610-099',
                workflowStatus: 'CANCELLED',
                version: 2,
              },
            ],
          },
        }),
      ),
      http.post('*/replenishments/:id/cancel', async ({ request }) => {
        capturedCancelBody = (await request.json()) as Record<string, unknown> | null;
        return HttpResponse.json({
          success: true,
          data: { id: '671e00000000000000000104' },
        });
      }),
    );

    renderApiDetail('671e00000000000000000104', 'owner', [
      'replenishment_request:read',
      'replenishment_request:approve',
    ]);

    const cancelBtn = await screen.findByRole('button', { name: /Hủy phiếu/i });
    fireEvent.click(cancelBtn);

    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Lý do hủy đề nghị/i), {
      target: { value: 'PO đã hủy, không cần nhập nữa' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Xác nhận hủy/i }));

    await waitFor(() => expect(capturedCancelBody).not.toBeNull());
    expect(capturedCancelBody).toMatchObject({
      expectedVersion: 1,
      reason: 'PO đã hủy, không cần nhập nữa',
    });
  });

  it('hides Hủy phiếu for owner on APPROVED requests when an active purchase order exists alongside cancelled ones', async () => {
    const { mockApprovedReplenishmentDetail } = await import('@test/msw/handlers');
    server.use(
      http.get('*/replenishments/:id', () =>
        HttpResponse.json({
          success: true,
          data: {
            ...mockApprovedReplenishmentDetail,
            id: '671e00000000000000000105',
            documentNo: 'RR-APPROVED-ACTIVE-PO',
            workflowStatus: 'APPROVED',
            purchaseReferences: [
              {
                id: 'po-cancelled-1',
                documentKind: 'PO',
                access: 'READABLE',
                documentNo: 'PO-202610-099',
                workflowStatus: 'CANCELLED',
                version: 2,
              },
              {
                id: 'po-active-1',
                documentKind: 'PO',
                access: 'READABLE',
                documentNo: 'PO-202610-100',
                workflowStatus: 'OPEN',
                version: 1,
              },
            ],
          },
        }),
      ),
    );

    renderApiDetail('671e00000000000000000105', 'owner', [
      'replenishment_request:read',
      'replenishment_request:approve',
    ]);

    await screen.findByRole('heading', { name: 'RR-APPROVED-ACTIVE-PO' });
    expect(screen.queryByRole('button', { name: /Hủy phiếu/i })).not.toBeInTheDocument();
  });

  it.each([
    ['approval permission', '671e00000000000000000301', ['replenishment_request:approve'], true],
    ['PO creation with RR read', '671e00000000000000000302', ['purchase_order:create', 'replenishment_request:read'], true],
    ['PO creation without RR read', '671e00000000000000000303', ['purchase_order:create'], false],
  ])('offers closing an APPROVED request by permission: %s', async (_name, id, permissions, offered) => {
    const { mockReplenishmentDetail } = await import('@test/msw/handlers');
    server.use(
      http.get('*/replenishments/:id', () =>
        HttpResponse.json({
          success: true,
          data: { ...mockReplenishmentDetail, id, documentNo: 'RR-CLOSE-RIGHTS', workflowStatus: 'APPROVED' },
        }),
      ),
    );

    renderApiDetail(id, 'warehouse', permissions);

    await screen.findByRole('heading', { name: 'RR-CLOSE-RIGHTS' });
    expect(Boolean(screen.queryByRole('button', { name: /Đóng đề nghị/i }))).toBe(offered);
  });

  it('keeps the source check in the approval dialog', async () => {
    renderApiDetail('671e00000000000000000001', 'owner', ['replenishment_request:approve']);

    const approveButton = await screen.findByRole('button', { name: /(?:check-circle\s+)?Duyệt$/ });
    expect(screen.queryByRole('button', { name: /Kiểm tra nguồn & tồn/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Nhập số lượng duyệt trên từng dòng/)).not.toBeInTheDocument();

    fireEvent.click(approveButton);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: /Kiểm tra$/i })).toBeInTheDocument();
  });

  it('navigates to /replenishments/:id/edit when warehouse clicks Sửa on a draft request', async () => {
    const { mockReplenishmentDetail } = await import('@test/msw/handlers');
    server.use(
      http.get('*/replenishments/:id', () =>
        HttpResponse.json({
          success: true,
          data: {
            ...mockReplenishmentDetail,
            id: '671e00000000000000000103',
            documentNo: 'RR-DRAFT-001',
            workflowStatus: 'DRAFT',
          },
        }),
      ),
    );

    localStorage.setItem(
      'tile_erp_user',
      JSON.stringify({
        role: 'warehouse',
        permissions: ['replenishment_request:read', 'replenishment_request:update'],
      }),
    );

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/replenishments/671e00000000000000000103']}>
          <Routes>
            <Route path="/replenishments/:id" element={<ReplenishmentDetailPage />} />
            <Route path="/replenishments/:id/edit" element={<div>Edit Replenishment Page</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    const editBtn = await screen.findByRole('button', { name: /Sửa/i });
    fireEvent.click(editBtn);

    expect(await screen.findByText('Edit Replenishment Page')).toBeInTheDocument();
  });

  it('displays cancellation reason, actor, and time on detail banner and history tab when CANCELLED', async () => {
    const { mockApprovedReplenishmentDetail } = await import('@test/msw/handlers');
    server.use(
      http.get('*/replenishments/:id', () =>
        HttpResponse.json({
          success: true,
          data: {
            ...mockApprovedReplenishmentDetail,
            id: '671e00000000000000000106',
            documentNo: 'RR-CANCELLED-001',
            workflowStatus: 'CANCELLED',
            cancelReason: 'Đã điều chuyển hàng từ kho khác sang nên hủy đề nghị',
            cancelledAt: '2026-11-25T09:30:00.000Z',
            cancelledBy: { id: 'owner-1', fullName: 'Trần Văn Chủ' },
          },
        }),
      ),
    );

    renderApiDetail('671e00000000000000000106', 'warehouse', ['replenishment_request:read']);

    expect(await screen.findByText('Đề nghị đã bị hủy')).toBeInTheDocument();
    expect(
      screen.getAllByText('Đã điều chuyển hàng từ kho khác sang nên hủy đề nghị').length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Người hủy: Trần Văn Chủ/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Lịch sử duyệt/i }));
    expect(screen.getByText('Đã hủy phiếu')).toBeInTheDocument();
    expect(screen.getByText('Trần Văn Chủ')).toBeInTheDocument();
  });

  it('displays per-line reduction reason only for reduced lines in table and history tab', async () => {
    const { mockApprovedReplenishmentDetail } = await import('@test/msw/handlers');
    const firstLine = mockApprovedReplenishmentDetail.lines[0];
    const secondLine = {
      ...firstLine,
      id: 'line-full-2',
      lineNo: 2,
      product: { ...firstLine.product, id: 'prod-2', sku: 'GACH-FULL', name: 'Gạch duyệt đủ' },
      qtyBase: '20',
      approvedQtyBase: '20',
    };
    const reducedFirstLine = {
      ...firstLine,
      id: 'line-reduced-1',
      qtyBase: '20',
      approvedQtyBase: '12',
    };
    const approval = {
      id: 'appr-reduce-1',
      documentVersion: 2,
      isForCurrentVersion: true,
      decisionKind: 'REPLENISHMENT_APPROVAL',
      decision: 'APPROVE' as const,
      requestedBy: { id: 'wh-1', fullName: 'Nhân viên kho' },
      decidedBy: { id: 'owner-1', fullName: 'Chủ cửa hàng' },
      decidedAt: '2026-11-25T08:00:00.000Z',
      reason: 'Duyệt theo nhu cầu thực tế',
      lines: [
        {
          lineId: 'line-reduced-1',
          approvedQtyBase: '12',
          outcome: 'APPROVE',
          reason: 'Kho còn tồn lô cũ nên giảm bớt số lượng nhập',
        },
        {
          lineId: 'line-full-2',
          approvedQtyBase: '20',
          outcome: 'APPROVE',
          reason: 'Duyệt theo nhu cầu thực tế',
        },
      ],
    };

    server.use(
      http.get('*/replenishments/:id', () =>
        HttpResponse.json({
          success: true,
          data: {
            ...mockApprovedReplenishmentDetail,
            id: '671e00000000000000000107',
            documentNo: 'RR-REDUCED-001',
            workflowStatus: 'APPROVED',
            lines: [reducedFirstLine, secondLine],
            latestDecision: approval,
            approvalHistory: [approval],
          },
        }),
      ),
    );

    renderApiDetail('671e00000000000000000107', 'warehouse', ['replenishment_request:read']);

    expect(await screen.findByRole('heading', { name: 'RR-REDUCED-001' })).toBeInTheDocument();
    // Appears in lines table and history tab (forceRender), only for the reduced line.
    expect(
      screen.getAllByText('Kho còn tồn lô cũ nên giảm bớt số lượng nhập'),
    ).toHaveLength(2);
    expect(screen.getAllByText(/Lý do duyệt giảm:/i)).toHaveLength(2);
  });
});



