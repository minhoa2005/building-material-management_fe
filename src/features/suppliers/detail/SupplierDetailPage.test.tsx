import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { HttpResponse, http } from 'msw';
import { store } from '@app/store';
import { server } from '../../../test/msw/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SupplierDetailPage } from './SupplierDetailPage';

function renderPage(supplierId = 'sup-01', role = 'accountant') {
  const permissions = ['owner', 'accountant'].includes(role)
    ? [
        'supplier:read',
        'purchase_order:read',
        'goods_receipt_inspection:read',
        'supplier_return:read',
        'warehouse_location:read',
        role === 'owner' ? 'supplier:activate' : 'supplier:update',
      ]
    : [];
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

  it('renders header, contactName, status tag and tabs for accountant', async () => {
    renderPage('sup-01', 'accountant');

    expect(await screen.findByRole('heading', { name: /Công ty Cổ phần Prime Group/i })).toBeInTheDocument();
    expect(screen.getByText(/Mã: SUP-PRIME/)).toBeInTheDocument();
    expect(screen.getByText(/Đang hợp tác/i)).toBeInTheDocument();
    expect(screen.getByText('Trần Đại Diện')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: /Sửa thông tin/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Khóa \/ Trạng thái/i })).not.toBeInTheDocument();

    expect(screen.getByRole('tab', { name: /Thông tin chung/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Phiếu liên quan/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Lịch sử thay đổi/i })).toBeInTheDocument();
  });

  it('renders read-only view for owner and allows locking/changing supplier status', async () => {
    renderPage('sup-01', 'owner');

    expect(await screen.findByRole('heading', { name: /Công ty Cổ phần Prime Group/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sửa thông tin/i })).not.toBeInTheDocument();

    const lockBtn = screen.getByRole('button', { name: /Khóa \/ Trạng thái/i });
    await userEvent.click(lockBtn);

    expect(await screen.findByText(/Khóa \/ thay đổi trạng thái nhà cung cấp/i)).toBeInTheDocument();
    expect(screen.queryByText(/\(Hiện tại\)/i)).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Đang hợp tác/i })).toBeDisabled();
    expect(screen.getByRole('radio', { name: /Tạm dừng/i })).toBeEnabled();

    const confirmBtn = screen.getByRole('button', { name: /Xác nhận tạm dừng/i });
    await userEvent.click(confirmBtn);
    expect(await screen.findByText(/Vui lòng nhập lý do thay đổi trạng thái hợp tác/i)).toBeInTheDocument();

    const reasonInput = screen.getByLabelText(/Lý do thay đổi/i);
    await userEvent.type(reasonInput, 'Tạm dừng rà soát chất lượng lô gạch');
    await userEvent.click(confirmBtn);

    await waitFor(() => {
      expect(screen.queryByText(/Khóa \/ thay đổi trạng thái nhà cung cấp/i)).not.toBeInTheDocument();
    });
  });

  it('blocks unauthorized roles with 403 Result', () => {
    renderPage('sup-01', 'sales');
    expect(screen.getByText(/Truy cập bị từ chối/i)).toBeInTheDocument();
  });

  it('opens edit modal with prefilled contactName and saves changes for accountant', async () => {
    renderPage('sup-01', 'accountant');

    const editBtn = await screen.findByRole('button', { name: /Sửa thông tin/i });
    await userEvent.click(editBtn);

    expect(await screen.findByText(/Cập nhật thông tin nhà cung cấp/i)).toBeInTheDocument();
    expect(screen.getByDisplayValue('Công ty Cổ phần Prime Group')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Trần Đại Diện')).toBeInTheDocument();

    const nameInput = screen.getByDisplayValue('Công ty Cổ phần Prime Group');
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, 'Prime Group Updated');

    await userEvent.click(screen.getByRole('button', { name: /Lưu thay đổi/i }));

    await waitFor(() => {
      expect(screen.queryByText(/Cập nhật thông tin nhà cung cấp/i)).not.toBeInTheDocument();
    });
  });

  it('navigates through documents and history tabs with real API shapes', async () => {
    renderPage('sup-01', 'accountant');

    expect(await screen.findByRole('heading', { name: /Công ty Cổ phần Prime Group/i })).toBeInTheDocument();

    const docsTab = screen.getByRole('tab', { name: /Phiếu liên quan/i });
    await userEvent.click(docsTab);
    expect(await screen.findByText('PO-202610-001')).toBeInTheDocument();
    expect(screen.getByText('Đã gửi duyệt')).toBeInTheDocument();

    const historyTab = screen.getByRole('tab', { name: /Lịch sử thay đổi/i });
    await userEvent.click(historyTab);
    expect(await screen.findByText('Tạo nhà cung cấp')).toBeInTheDocument();
    expect(screen.getByText(/Lý do: Tạm dừng kiểm tra chất lượng/i)).toBeInTheDocument();
    expect(screen.getByText(/Trạng thái: Đang hợp tác → Tạm dừng/i)).toBeInTheDocument();
  });

  it('navigates back to the previous page or falls back to /suppliers on direct entry', async () => {
    localStorage.setItem(
      'tile_erp_user',
      JSON.stringify({
        role: 'accountant',
        warehouseId: 'wh-01',
        permissions: ['supplier:read'],
      }),
    );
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

  it('shows 409 conflict guidance and locks submit on stale edit or status change', async () => {
    server.use(
      http.get('*/suppliers/:id', ({ params }) =>
        HttpResponse.json({
          success: true,
          data: {
            id: params.id || 'sup-stale',
            _id: params.id || 'sup-stale',
            code: 'SUP-STALE',
            name: 'NCC Stale Test',
            status: 'ACTIVE',
            contactName: 'Người A',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2020-01-01T00:00:00.000Z',
          },
        }),
      ),
    );

    renderPage('sup-stale', 'accountant');
    await userEvent.click(await screen.findByRole('button', { name: /Sửa thông tin/i }));

    const saveBtn = await screen.findByRole('button', { name: /Lưu thay đổi/i });
    await userEvent.click(saveBtn);

    expect(
      await screen.findByText(/Thông tin nhà cung cấp vừa được người khác cập nhật/i),
    ).toBeInTheDocument();
    expect(saveBtn).toBeDisabled();

    cleanup();
    renderPage('sup-stale', 'owner');
    await userEvent.click(await screen.findByRole('button', { name: /Khóa \/ Trạng thái/i }));

    await userEvent.type(await screen.findByLabelText(/Lý do thay đổi/i), 'Kiểm tra xung đột');
    const statusConfirmBtn = screen.getByRole('button', { name: /Xác nhận tạm dừng/i });
    await userEvent.click(statusConfirmBtn);

    expect(
      await screen.findByText(/Thông tin nhà cung cấp vừa được người khác cập nhật/i),
    ).toBeInTheDocument();
    expect(statusConfirmBtn).toBeDisabled();
  });
});
