import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from '@app/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SupplierDetailPage } from './SupplierDetailPage';

function renderPage(supplierId = 'sup-01', role = 'accountant') {
  const permissions = ['owner', 'accountant'].includes(role)
    ? ['supplier:read', 'purchase_order:read', 'goods_receipt_inspection:read', 'supplier_return:read',
      role === 'owner' ? 'supplier:activate' : 'supplier:update'] : [];
  localStorage.setItem('tile_erp_user', JSON.stringify({ role, warehouseId: 'wh-01', permissions }));
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[`/suppliers/${supplierId}`]}>
        <Routes>
          <Route path="/suppliers/:id" element={<SupplierDetailPage />} />
          <Route path="/suppliers" element={<div data-testid="suppliers-list">Suppliers List Page</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

describe('SupplierDetailPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders 404 Result when supplier ID does not exist', async () => {
    renderPage('sup-not-exist');
    expect(await screen.findByText(/Không tìm thấy nhà cung cấp/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Quay lại/i })).toBeInTheDocument();
  });

  it('renders header, status tag and tabs for accountant', async () => {
    renderPage('sup-01', 'accountant');

    // Header info
    expect(await screen.findByRole('heading', { name: /Công ty Cổ phần Prime Group/i })).toBeInTheDocument();
    expect(screen.getByText(/Mã: SUP-PRIME/)).toBeInTheDocument();
    expect(screen.getByText(/ACTIVE - Đang hợp tác/i)).toBeInTheDocument();

    // Action buttons
    expect(screen.getByRole('button', { name: /Chỉnh sửa hồ sơ/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Đổi trạng thái hợp tác/i })).not.toBeInTheDocument();

    // Tabs
    expect(screen.getByRole('tab', { name: /Hồ sơ chi tiết & Ghi chú/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Chứng từ liên quan/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Lịch sử kiểm toán/i })).toBeInTheDocument();
  });

  it('renders read-only view for owner and allows status change', async () => {
    renderPage('sup-01', 'owner');

    expect(await screen.findByRole('heading', { name: /Công ty Cổ phần Prime Group/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Chỉnh sửa hồ sơ/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Đổi trạng thái hợp tác/i })).toBeInTheDocument();
  });

  it('blocks unauthorized roles with 403 Result', () => {
    renderPage('sup-01', 'sales');
    expect(screen.getByText(/Truy cập bị từ chối/i)).toBeInTheDocument();
  });

  it('opens edit modal when accountant clicks Chỉnh sửa hồ sơ', async () => {
    renderPage('sup-01', 'accountant');

    const editBtn = await screen.findByRole('button', { name: /Chỉnh sửa hồ sơ/i });
    await userEvent.click(editBtn);

    expect(screen.getByText(/Chỉnh sửa hồ sơ nhà cung cấp: Công ty Cổ phần Prime Group/i)).toBeInTheDocument();
    expect(screen.getByDisplayValue('Công ty Cổ phần Prime Group')).toBeInTheDocument();
  });

  it('navigates through tabs properly', async () => {
    renderPage('sup-01', 'accountant');

    expect(await screen.findByRole('heading', { name: /Công ty Cổ phần Prime Group/i })).toBeInTheDocument();

    // Click Documents tab
    const docsTab = screen.getByRole('tab', { name: /Chứng từ liên quan/i });
    await userEvent.click(docsTab);
    expect(await screen.findByText('PO-202610-001')).toBeInTheDocument();

    // Click History tab
    const historyTab = screen.getByRole('tab', { name: /Lịch sử kiểm toán/i });
    await userEvent.click(historyTab);
    expect(await screen.findByText('CREATE_SUPPLIER')).toBeInTheDocument();
  });

  it('navigates back to the previous page or falls back to /suppliers on direct entry', async () => {
    localStorage.setItem('tile_erp_user', JSON.stringify({
      role: 'accountant',
      warehouseId: 'wh-01',
      permissions: ['supplier:read'],
    }));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/purchase-orders/po-1', '/suppliers/sup-01']}>
          <Routes>
            <Route path="/purchase-orders/:id" element={<div data-testid="prev-po">Prev PO</div>} />
            <Route path="/suppliers/:id" element={<SupplierDetailPage />} />
            <Route path="/suppliers" element={<div data-testid="suppliers-list">Suppliers List Page</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await userEvent.click(await screen.findByRole('button', { name: /Quay lại/i }));
    expect(await screen.findByTestId('prev-po')).toBeInTheDocument();

    cleanup();
    renderPage('sup-01', 'accountant');
    await userEvent.click(await screen.findByRole('button', { name: /Quay lại/i }));
    expect(await screen.findByTestId('suppliers-list')).toBeInTheDocument();
  });
});
