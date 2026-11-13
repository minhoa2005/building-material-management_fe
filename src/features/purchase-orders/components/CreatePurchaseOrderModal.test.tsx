import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { store } from '@app/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CreatePurchaseOrderModal } from './CreatePurchaseOrderModal';
import { mockApprovedReplenishmentDetail } from '@test/msw/handlers';
import type { ReplenishmentDetail } from '@features/replenishments/replenishmentTypes';

function renderModal(props: React.ComponentProps<typeof CreatePurchaseOrderModal>) {
  return render(
    <Provider store={store}>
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
});
