import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PurchaseOrderDetailPage } from '@features/purchase-orders/detail/PurchaseOrderDetailPage';
import { Provider } from 'react-redux';
import { baseApi } from '@shared/lib';
import { store } from '@app/store';
import { http, HttpResponse } from 'msw';
import { server } from '@test/msw/server';

const query = vi.hoisted(() => vi.fn());
vi.mock('@features/purchase-orders/api/purchaseOrdersApi', async (importOriginal) => ({
  ...await importOriginal<typeof import('@features/purchase-orders/api/purchaseOrdersApi')>(),
  useGetPurchaseOrderQuery: query,
}));

const mockSummary = {
  purchaseOrder: { id: 'abc', documentNo: 'PO-123', workflowStatus: 'OPEN', version: 1 },
  poVersion: 1,
  computedAt: '2026-11-11T00:00:00Z',
  quantities: [
    {
      lineId: 'line1',
      orderedQtyBase: '100',
      receivedQtyBase: '40',
      cancelledQtyBase: '10',
      outstandingQtyBase: '50',
      openDraftCommitmentQtyBase: '15',
      acceptanceHeadroomQtyBase: '35',
      snapshot: { productNameSnapshot: 'Gạch A', baseUnitSnapshot: 'Viên' },
    },
  ],
  documents: [
    {
      kind: 'GR_PURCHASE',
      id: 'rec1',
      documentNo: 'PNK-001',
      workflowStatus: 'POSTED',
      occurredAt: '2026-11-10T14:00:00+07:00',
      createdAt: '2026-11-10T14:00:00+07:00',
      lines: [{ poLineId: 'line1', qtyBase: '40' }],
    },
    {
      kind: 'INSPECTION',
      id: 'insp1',
      documentNo: 'PKH-001',
      workflowStatus: 'CONFIRMED',
      occurredAt: '2026-11-10T10:00:00+07:00',
      createdAt: '2026-11-10T10:00:00+07:00',
      lines: [{ poLineId: 'line1', qtyBase: '40' }],
    },
  ],
  tripCount: 1,
  openWork: {
    draftInspections: 0,
    draftReceipts: 0,
  },
};

function renderPage(permissions = ['purchase_order:read'], role = 'accountant') {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role, permissions }));
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/purchase-orders/abc']}>
        <Routes>
          <Route path="/purchase-orders/:id" element={<PurchaseOrderDetailPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
}

beforeEach(() => {
  store.dispatch(baseApi.util.resetApiState());
  server.use(
    http.get('*/po-inspections', () => HttpResponse.json({ success: true, data: { items: [], total: 0 } })),
    http.get('*/goods-inspections', () => HttpResponse.json({ success: true, data: { items: [], total: 0 } })),
    http.get('*/purchase-orders/:id/inspection-context', () =>
      HttpResponse.json({ success: true, data: { lines: [], quantities: [], locations: [] } })
    ),
    http.get('*/purchase-orders/:id/receiving-trips', () =>
      HttpResponse.json({ success: true, data: { items: [], total: 0 } })
    ),
    http.get('*/purchase-orders/:id/receiving-summary', () =>
      HttpResponse.json({ success: true, data: mockSummary })
    )
  );
});

afterEach(() => {
  cleanup();
  query.mockReset();
  localStorage.clear();
});

describe('purchase order detail', () => {
  it('shows API data and preserves incomplete quantities', () => {
    query.mockReturnValue({
      data: {
        data: {
          id: 'abc',
          documentNo: 'PO-123',
          supplier: { name: 'NCC A' },
          warehouse: { name: 'Kho A' },
          workflowStatus: 'OPEN',
          createdAt: null,
          expectedOn: null,
          version: 1,
          outstandingStatus: 'UNKNOWN',
          lines: [
            {
              lineId: 'line1',
              product: { id: 'p', name: 'Gạch A', sku: 'SKU' },
              baseUom: { name: 'Viên' },
              orderedQtyBase: '100',
              confirmedQtyBase: null,
              receivedQtyBase: null,
              outstandingQtyBase: null,
              quantityState: 'INCOMPLETE',
            },
          ],
        },
      },
      refetch: vi.fn(),
    });

    renderPage();
    expect(query).toHaveBeenCalledWith('abc', { skip: false });
    expect(screen.getByRole('heading', { name: 'Đơn mua hàng PO-123' })).toBeInTheDocument();
    expect(screen.getByText('Kho A')).toBeInTheDocument();
    expect(screen.getByText('NCC A')).toBeInTheDocument();
    expect(screen.getByText('Gạch A')).toBeInTheDocument();
    expect(screen.getByText('Chưa đủ căn cứ')).toBeInTheDocument();
    expect(screen.queryByText('Không tìm thấy đơn mua hàng')).not.toBeInTheDocument();
  });

  it.each([
    [404, 'Không tìm thấy đơn mua hàng'],
    [403, 'Bạn không có quyền xem đơn mua hàng này'],
    [500, 'Không thể tải đơn mua hàng'],
  ])('distinguishes HTTP %s', (status, title) => {
    query.mockReturnValue({ error: { status }, refetch: vi.fn() });
    renderPage();
    expect(screen.getByText(title)).toBeInTheDocument();
  });

  it('renders reschedule button for OPEN and PARTIAL when user has update permission', () => {
    query.mockReturnValue({
      data: {
        data: {
          id: 'abc',
          documentNo: 'PO-123',
          supplier: { name: 'NCC A' },
          warehouse: { name: 'Kho A' },
          workflowStatus: 'OPEN',
          createdAt: '2026-11-01T00:00:00Z',
          expectedOn: '2026-12-01T00:00:00Z',
          version: 2,
          outstandingStatus: 'YES',
          lines: [],
        },
      },
      refetch: vi.fn(),
    });

    renderPage(['purchase_order:read', 'purchase_order:update']);
    const rescheduleButtons = screen.getAllByRole('button', { name: /Đổi ngày/i });
    expect(rescheduleButtons.length).toBeGreaterThan(0);
  });

  it('hides reschedule button when user lacks update permission or PO is DRAFT/COMPLETED', () => {
    query.mockReturnValue({
      data: {
        data: {
          id: 'abc',
          documentNo: 'PO-123',
          supplier: { name: 'NCC A' },
          warehouse: { name: 'Kho A' },
          workflowStatus: 'COMPLETED',
          createdAt: '2026-11-01T00:00:00Z',
          expectedOn: '2026-12-01T00:00:00Z',
          version: 2,
          outstandingStatus: 'NO',
          lines: [],
        },
      },
      refetch: vi.fn(),
    });

    renderPage(['purchase_order:read', 'purchase_order:update']);
    expect(screen.queryByRole('button', { name: /Đổi ngày/i })).not.toBeInTheDocument();
  });

  it('submits reschedule modal with valid ISO offset date and reason', async () => {
    let capturedBody: Record<string, unknown> | null = null;
    server.use(
      http.post('*/purchase-orders/:id/expected-on', async ({ request }) => {
        capturedBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          success: true,
          data: {
            id: 'abc',
            version: 3,
            workflowStatus: 'OPEN',
            operationId: 'op-1',
            replayed: false,
          },
        });
      })
    );

    query.mockReturnValue({
      data: {
        data: {
          id: 'abc',
          documentNo: 'PO-123',
          supplier: { name: 'NCC A' },
          warehouse: { name: 'Kho A' },
          workflowStatus: 'OPEN',
          createdAt: '2026-11-01T00:00:00Z',
          expectedOn: '2026-12-01T00:00:00Z',
          version: 2,
          outstandingStatus: 'YES',
          lines: [],
        },
      },
      refetch: vi.fn(),
    });

    renderPage(['purchase_order:read', 'purchase_order:update']);
    const openBtn = screen.getAllByRole('button', { name: /Đổi ngày/i })[0];
    fireEvent.click(openBtn);

    expect(await screen.findByText(/Đổi ngày dự kiến giao, PO-123/i)).toBeInTheDocument();

    const dateInput = screen.getByLabelText(/Ngày dự kiến giao mới/i);
    fireEvent.change(dateInput, { target: { value: '2026-12-05' } });

    const reasonInput = screen.getByLabelText(/Lý do đổi ngày/i);
    fireEvent.change(reasonInput, { target: { value: 'NCC hoãn giao do thời tiết' } });

    const submitBtn = screen.getByRole('button', { name: /Lưu/ });
    fireEvent.click(submitBtn);

    await waitFor(() => expect(capturedBody).not.toBeNull());
    expect(capturedBody).toEqual(
      expect.objectContaining({
        expectedVersion: 2,
        expectedOn: expect.stringMatching(/2026-12-05T.*[+-]\d{2}:\d{2}/),
        reason: 'NCC hoãn giao do thời tiết',
        operationKey: expect.any(String),
      })
    );
  });

  it('renders receiving documents with Vietnamese tags and line quantities progress', async () => {
    query.mockReturnValue({
      data: {
        data: {
          id: 'abc',
          documentNo: 'PO-123',
          supplier: { name: 'NCC A' },
          warehouse: { name: 'Kho A' },
          workflowStatus: 'OPEN',
          createdAt: '2026-11-01T00:00:00Z',
          expectedOn: '2026-12-01T00:00:00Z',
          version: 1,
          outstandingStatus: 'YES',
          lines: [
            {
              lineId: 'line1',
              product: { id: 'p', name: 'Gạch A', sku: 'SKU' },
              baseUom: { name: 'Viên' },
              orderedQtyBase: '100',
              confirmedQtyBase: null,
              receivedQtyBase: '40',
              outstandingQtyBase: '50',
              quantityState: 'KNOWN',
            },
          ],
        },
      },
      refetch: vi.fn(),
    });

    renderPage(['purchase_order:read', 'goods_receipt_inspection:read']);

    // Progress table metrics
    expect(await screen.findByText('Tiến độ nhận hàng theo dòng (1)')).toBeInTheDocument();
    // QĐ-02: no carton size on the line, so quantities stay in the base unit.
    expect(screen.getByText('100 Viên')).toBeInTheDocument();
    expect(screen.getAllByText('40 Viên').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('50 Viên')).toBeInTheDocument();

    // Documents list
    fireEvent.click(screen.getByRole('tab', { name: /Phiếu liên quan/ }));
    expect(await screen.findByText('Phiếu kiểm hàng')).toBeInTheDocument();
    expect(screen.getByText('PNK-001')).toBeInTheDocument();
    expect(screen.getByText('PKH-001')).toBeInTheDocument();
    expect(screen.getByText('Phiếu nhập mua')).toBeInTheDocument();
    expect(screen.getByText('Đã nhập kho')).toBeInTheDocument();
    expect(screen.getByText('Đã chốt kiểm')).toBeInTheDocument();
  });

  it('navigates back to the previous page when history exists and falls back to /purchase-orders when opened directly', async () => {
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'accountant', permissions: ['purchase_order:read'] }));
    query.mockReturnValue({
      data: {
        data: {
          id: 'abc',
          documentNo: 'PO-123',
          supplier: { name: 'NCC A' },
          warehouse: { name: 'Kho A' },
          workflowStatus: 'OPEN',
          createdAt: '2026-11-01T00:00:00Z',
          version: 1,
          outstandingStatus: 'YES',
          lines: [],
        },
      },
      refetch: vi.fn(),
    });

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/replenishments/rr-1', '/purchase-orders/abc']}>
          <Routes>
            <Route path="/replenishments/:id" element={<div>Previous Replenishment Page</div>} />
            <Route path="/purchase-orders/:id" element={<PurchaseOrderDetailPage />} />
            <Route path="/purchase-orders" element={<div>Purchase Orders List Page</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>
    );

    fireEvent.click(await screen.findByRole('button', { name: /Quay lại/i }));
    expect(await screen.findByText('Previous Replenishment Page')).toBeInTheDocument();

    cleanup();
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/purchase-orders/abc']}>
          <Routes>
            <Route path="/purchase-orders/:id" element={<PurchaseOrderDetailPage />} />
            <Route path="/purchase-orders" element={<div>Purchase Orders List Page</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>
    );

    fireEvent.click(await screen.findByRole('button', { name: /Quay lại/i }));
    expect(await screen.findByText('Purchase Orders List Page')).toBeInTheDocument();
  });

  it('displays line note beside each split PO line in progress table', async () => {
    server.use(
      http.get('*/purchase-orders/:id/receiving-summary', () =>
        HttpResponse.json({
          success: true,
          data: {
            ...mockSummary,
            quantities: [
              {
                lineId: 'line-1',
                orderedQtyBase: '400',
                receivedQtyBase: '0',
                cancelledQtyBase: '0',
                outstandingQtyBase: '400',
                openDraftCommitmentQtyBase: '0',
                acceptanceHeadroomQtyBase: '400',
                snapshot: {
                  _id: 'line-1',
                  lineNo: 1,
                  productId: 'p',
                  productNameSnapshot: 'Gạch A',
                  baseUnitSnapshot: 'm2',
                  qtyBase: '400',
                  note: 'Lô TA2311',
                },
              },
              {
                lineId: 'line-2',
                orderedQtyBase: '200',
                receivedQtyBase: '0',
                cancelledQtyBase: '0',
                outstandingQtyBase: '200',
                openDraftCommitmentQtyBase: '0',
                acceptanceHeadroomQtyBase: '200',
                snapshot: {
                  _id: 'line-2',
                  lineNo: 2,
                  productId: 'p',
                  productNameSnapshot: 'Gạch A',
                  baseUnitSnapshot: 'm2',
                  qtyBase: '200',
                  note: 'Lô TB2311',
                },
              },
            ],
          },
        }),
      ),
    );

    query.mockReturnValue({
      data: {
        data: {
          id: 'abc',
          documentNo: 'PO-123',
          supplier: { name: 'NCC A' },
          warehouse: { name: 'Kho A' },
          workflowStatus: 'OPEN',
          createdAt: null,
          expectedOn: null,
          version: 1,
          outstandingStatus: 'YES',
          lines: [
            {
              lineId: 'line-1',
              lineNo: 1,
              product: { id: 'p', name: 'Gạch A', sku: 'GACHA' },
              baseUom: { name: 'm2' },
              orderedQtyBase: '400',
              confirmedQtyBase: null,
              receivedQtyBase: '0',
              outstandingQtyBase: '400',
              quantityState: 'KNOWN',
              note: 'Lô TA2311',
            },
            {
              lineId: 'line-2',
              lineNo: 2,
              product: { id: 'p', name: 'Gạch A', sku: 'GACHA' },
              baseUom: { name: 'm2' },
              orderedQtyBase: '200',
              confirmedQtyBase: null,
              receivedQtyBase: '0',
              outstandingQtyBase: '200',
              quantityState: 'KNOWN',
              note: 'Lô TB2311',
            },
          ],
        },
      },
      refetch: vi.fn(),
    });

    renderPage(['purchase_order:read', 'goods_receipt_inspection:read']);

    expect(await screen.findByText('Tiến độ nhận hàng theo dòng (2)')).toBeInTheDocument();
    expect(screen.getByText('Ghi chú: Lô TA2311')).toBeInTheDocument();
    expect(screen.getByText('Ghi chú: Lô TB2311')).toBeInTheDocument();
  });
});
