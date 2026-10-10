import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ownerStore } from '@features/owner/ownerStore';
import { SupplierDetailPage } from './SupplierDetailPage';

function renderPage(supplierId = 'sup-01', role = 'accountant') {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role, warehouseId: 'wh-01' }));
  return render(
    <MemoryRouter initialEntries={[`/suppliers/${supplierId}`]}>
      <Routes>
        <Route path="/suppliers/:id" element={<SupplierDetailPage />} />
        <Route path="/suppliers" element={<div data-testid="suppliers-list">Suppliers List Page</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('SupplierDetailPage (M-K06 · UC-19, 21, 22)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders 404 Result when supplier ID does not exist', () => {
    renderPage('sup-not-exist');
    expect(screen.getByText(/Không tìm thấy nhà cung cấp/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Về danh sách nhà cung cấp/i })).toBeInTheDocument();
  });

  it('renders header, status tag and all 4 tabs for accountant', () => {
    renderPage('sup-01', 'accountant');

    // Header info
    expect(screen.getByRole('heading', { name: /Công ty Cổ phần Prime Group/i })).toBeInTheDocument();
    expect(screen.getAllByText('NCC-PRI').length).toBeGreaterThan(0);
    expect(screen.getByText('Đang hợp tác')).toBeInTheDocument();

    // Action buttons
    expect(screen.getByRole('button', { name: /Sửa thông tin/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ngừng hợp tác/i })).toBeInTheDocument();

    // 4 Tabs
    expect(screen.getByRole('tab', { name: /Thông Tin Chi Tiết/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Đơn Mua Hàng/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Lịch Sử Nhập Hàng/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Trả Hàng NCC/i })).toBeInTheDocument();
  });

  it('renders read-only view for owner and hides Sửa button', () => {
    renderPage('sup-01', 'owner');

    expect(screen.getByRole('heading', { name: /Công ty Cổ phần Prime Group/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sửa thông tin/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ngừng hợp tác/i })).toBeInTheDocument();
  });

  it('switches to edit mode with locked code for accountant (UC-21)', async () => {
    renderPage('sup-01', 'accountant');

    const editBtn = screen.getByRole('button', { name: /Sửa thông tin/i });
    await userEvent.click(editBtn);

    // Code input is disabled in edit mode
    const codeInput = screen.getByDisplayValue('NCC-PRI');
    expect(codeInput).toBeDisabled();

    // Form action buttons visible
    expect(screen.getByRole('button', { name: /Cập nhật nhà cung cấp/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Huỷ/i })).toBeInTheDocument();
  });

  it('enforces UC-22 rule: blocks deactivation when active POs (sent / confirmed) exist', async () => {
    // sup-01 has PO-2026-0082 in 'sent' status in default store
    renderPage('sup-01', 'accountant');

    const deactivateBtn = screen.getByRole('button', { name: /Ngừng hợp tác/i });
    await userEvent.click(deactivateBtn);

    // Block dialog appears
    expect(screen.getByText(/Không thể ngừng hợp tác với nhà cung cấp/i)).toBeInTheDocument();
    expect(screen.getByText(/Chặn thao tác \(Quy tắc nghiệp vụ UC-22\)/i)).toBeInTheDocument();
    expect(screen.getByText('PO-2026-0082')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Đã hiểu/i })).toBeInTheDocument();
  });

  it('allows deactivation when no blocking POs exist and updates status to suspended (UC-22)', async () => {
    // sup-02 has only partially_received PO (not sent or confirmed), so no blocking orders
    const toggleSpy = vi.spyOn(ownerStore, 'toggleSupplierStatus');

    renderPage('sup-02', 'accountant');

    const deactivateBtn = screen.getByRole('button', { name: /Ngừng hợp tác/i });
    await userEvent.click(deactivateBtn);

    // Dialog prompting reason appears
    expect(screen.getAllByText(/Tạm dừng hợp tác với nhà cung cấp/i).length).toBeGreaterThan(0);
    expect(screen.getByPlaceholderText(/Tỉ lệ mẻ cạnh khi giao hàng cao/i)).toBeInTheDocument();

    // Type reason and confirm
    await userEvent.type(
      screen.getByPlaceholderText(/Tỉ lệ mẻ cạnh khi giao hàng cao/i),
      'Tạm dừng đánh giá chất lượng sản phẩm quý 4',
    );
    const confirmBtn = screen.getByRole('button', { name: /Xác nhận tạm dừng/i });
    await userEvent.click(confirmBtn);

    expect(toggleSpy).toHaveBeenCalledWith('sup-02', 'Tạm dừng đánh giá chất lượng sản phẩm quý 4');
  });

  it('navigates through tabs properly', async () => {
    renderPage('sup-01', 'accountant');

    // Click PO tab
    const poTab = screen.getByRole('tab', { name: /Đơn Mua Hàng/i });
    await userEvent.click(poTab);
    expect(screen.getByText(/Trạng thái đơn PO/i)).toBeInTheDocument();

    // Click Receipts tab
    const receiptTab = screen.getByRole('tab', { name: /Lịch Sử Nhập Hàng/i });
    await userEvent.click(receiptTab);
    expect(screen.getByText(/Lịch Sử Phiếu Nhập & Kiểm Hàng KCS/i)).toBeInTheDocument();

    // Click Returns tab
    const returnTab = screen.getByRole('tab', { name: /Trả Hàng NCC/i });
    await userEvent.click(returnTab);
    expect(screen.getByText(/Hồ Sơ Yêu Cầu Trả Hàng Về Nhà Cung Cấp/i)).toBeInTheDocument();
  });
});
