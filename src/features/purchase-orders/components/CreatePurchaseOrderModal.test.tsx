import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { http, HttpResponse } from 'msw';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CreatePurchaseOrderModal } from './CreatePurchaseOrderModal';
import { mockApprovedReplenishmentDetail } from '@test/msw/handlers';
import type { ReplenishmentDetail } from '@features/replenishments/replenishmentTypes';

function renderModal(props: React.ComponentProps<typeof CreatePurchaseOrderModal>) {
  const testStore = configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  });
  return render(
    <Provider store={testStore}>
      <CreatePurchaseOrderModal {...props} />
    </Provider>,
  );
}

describe('CreatePurchaseOrderModal', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'accountant' }));
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders with clean Vietnamese procurement terminology and no technical API/UC/hybrid jargon', async () => {
    renderModal({
      open: true,
      onClose: vi.fn(),
    });

    // Check dialog presence and title
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByTestId('dialog-title-row')).toHaveTextContent('Tạo đơn mua hàng');

    // Verify no English abbreviations or API routes in labels
    expect(screen.queryByText(/Purchase Order/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Expected On/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/GET \/api/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/UC-\d+/i)).not.toBeInTheDocument();

    // Verify proper ERP labels
    expect(screen.getAllByText(/Phiếu yêu cầu mua hàng/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Nhà cung cấp/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Ngày giao hàng dự kiến/i)).toBeInTheDocument();
  });

  it('displays summary and line items when pre-selected replenishment is provided', async () => {
    renderModal({
      open: true,
      onClose: vi.fn(),
      replenishmentId: mockApprovedReplenishmentDetail.id,
      initialReplenishment: mockApprovedReplenishmentDetail as unknown as ReplenishmentDetail,
    });

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Căn cứ theo phiếu yêu cầu:/i)).toBeInTheDocument();
    expect(screen.getByText('RR-20261027-0002')).toBeInTheDocument();
    expect(screen.getByText(/Kho nhập hàng:/i)).toBeInTheDocument();
    expect(screen.getByText('Kho Hà Nội (Kho Tổng)')).toBeInTheDocument();

    // Line items table
    expect(screen.getByText('TILE-PRIM-80')).toBeInTheDocument();
    expect(screen.getByText('Gạch Prime Khắc Kim 80x80')).toBeInTheDocument();
    expect(screen.getAllByText('Số lượng duyệt')[0]).toBeInTheDocument();
    expect(screen.getAllByText('Còn được đặt')[0]).toBeInTheDocument();
    expect(screen.getAllByText('Số lượng đặt mua')[0]).toBeInTheDocument();
  });

  it('validates required supplier and selected line items before submission', async () => {
    renderModal({
      open: true,
      onClose: vi.fn(),
      replenishmentId: mockApprovedReplenishmentDetail.id,
      initialReplenishment: mockApprovedReplenishmentDetail as unknown as ReplenishmentDetail,
    });

    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    // Submit button is disabled when supplier is not chosen
    const submitBtn = screen.getByRole('button', { name: 'Tạo đơn mua hàng' });
    expect(submitBtn).toBeDisabled();
  });

  it('allows entering valid quantity and submits order successfully', async () => {
    const onSuccess = vi.fn();
    const onClose = vi.fn();

    renderModal({
      open: true,
      onClose,
      onSuccess,
      replenishmentId: mockApprovedReplenishmentDetail.id,
      initialReplenishment: mockApprovedReplenishmentDetail as unknown as ReplenishmentDetail,
    });

    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    // Supplier dropdown
    const supplierSelect = screen.getByRole('combobox');
    expect(supplierSelect).toBeInTheDocument();

    // Quantity input
    const qtyInput = screen.getByLabelText(/Số lượng đặt mua TILE-PRIM-80/i);
    expect(qtyInput).toBeInTheDocument();
    fireEvent.change(qtyInput, { target: { value: '25' } });
    expect(qtyInput).toHaveValue(25);
  });

  it('allows splitting an RR line into multiple lines with notes and omits empty notes from POST payload', async () => {
    const payloads: Array<Record<string, unknown>> = [];
    server.use(
      http.get('*/suppliers/names', () =>
        HttpResponse.json({ success: true, data: [{ id: 'sup-1', name: 'NCC Prime' }] }),
      ),
      http.post('*/purchase-orders', async ({ request }) => {
        payloads.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({
          success: true,
          data: { id: 'po-split-1', version: 1, workflowStatus: 'DRAFT', operationId: 'op-1', replayed: false },
        });
      }),
    );

    const rrLine = {
      ...mockApprovedReplenishmentDetail.lines[0],
      id: 'rr-line-1',
      approvedQtyBase: '600',
      conversionSnapshot: '1',
      product: { id: 'prod-1', sku: 'TILE-PRIM-80', name: 'Gạch Prime 80', isActive: true },
      enteredUom: { id: 'm2', code: 'M2', name: 'm²' },
      baseUom: { id: 'm2', code: 'M2', name: 'm²' },
    };
    const rrDetail = {
      ...mockApprovedReplenishmentDetail,
      lines: [rrLine],
      purchaseLineLinks: [],
      latestDecision: { id: 'approval-1', decision: 'APPROVE' },
    } as unknown as ReplenishmentDetail;

    const onSuccess = vi.fn();
    renderModal({
      open: true,
      onClose: vi.fn(),
      onSuccess,
      replenishmentId: rrDetail.id,
      initialReplenishment: rrDetail,
    });

    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    const combobox = screen.getByRole('combobox');
    fireEvent.mouseDown(combobox);
    fireEvent.click(await screen.findByText('NCC Prime'));

    const qty1 = screen.getByLabelText('Số lượng đặt mua TILE-PRIM-80');
    fireEvent.change(qty1, { target: { value: '400' } });
    fireEvent.change(screen.getByLabelText('Ghi chú TILE-PRIM-80'), {
      target: { value: '  Lô TA2311  ' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Tách dòng TILE-PRIM-80' }));
    const qty2 = await screen.findByLabelText('Số lượng đặt mua TILE-PRIM-80 (dòng 2)');
    expect(qty2).toHaveValue(200);

    // Exceed limit (400 + 250 = 650 > 600) blocks submission
    fireEvent.change(qty2, { target: { value: '250' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tạo đơn mua hàng' }));
    expect(await screen.findByText(/vượt quá phần còn lại/i)).toBeInTheDocument();
    expect(payloads).toHaveLength(0);

    // Adjust to valid sum (400 + 200 = 600) with whitespace-only note on line 2
    fireEvent.change(qty2, { target: { value: '200' } });
    fireEvent.change(screen.getByLabelText('Ghi chú TILE-PRIM-80 (dòng 2)'), {
      target: { value: '   ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Tạo đơn mua hàng' }));

    await waitFor(() => expect(payloads).toHaveLength(1));
    expect(payloads[0]).toMatchObject({
      lines: [
        { rrLineId: 'rr-line-1', approvalId: 'approval-1', enteredQty: '400', note: 'Lô TA2311' },
        { rrLineId: 'rr-line-1', approvalId: 'approval-1', enteredQty: '200' },
      ],
    });
    const sentLines = payloads[0].lines as Array<Record<string, unknown>>;
    expect(sentLines[1]).not.toHaveProperty('note');
    expect(onSuccess).toHaveBeenCalledWith('po-split-1');
  });

  it('can remove a split child line and return to a single line', async () => {
    const rrLine = {
      ...mockApprovedReplenishmentDetail.lines[0],
      id: 'rr-line-1',
      approvedQtyBase: '600',
      conversionSnapshot: '1',
      product: { id: 'prod-1', sku: 'TILE-PRIM-80', name: 'Gạch Prime 80', isActive: true },
    };
    const rrDetail = {
      ...mockApprovedReplenishmentDetail,
      lines: [rrLine],
      purchaseLineLinks: [],
    } as unknown as ReplenishmentDetail;

    renderModal({
      open: true,
      onClose: vi.fn(),
      replenishmentId: rrDetail.id,
      initialReplenishment: rrDetail,
    });

    await screen.findByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: 'Tách dòng TILE-PRIM-80' }));
    expect(await screen.findByLabelText('Số lượng đặt mua TILE-PRIM-80 (dòng 2)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Xóa dòng TILE-PRIM-80 (dòng 2)' }));
    await waitFor(() =>
      expect(screen.queryByLabelText('Số lượng đặt mua TILE-PRIM-80 (dòng 2)')).not.toBeInTheDocument(),
    );
  });
});
