import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ownerStore } from '@features/owner/ownerStore';
import { SupplierCreatePage } from './SupplierCreatePage';

function renderPage(role = 'accountant', initialEntry = '/suppliers/create') {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role, warehouseId: 'wh-01' }));
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/suppliers/create" element={<SupplierCreatePage />} />
        <Route path="/suppliers/:id" element={<div data-testid="detail-page">Supplier Detail Page</div>} />
        <Route path="/suppliers" element={<div data-testid="list-page">Suppliers List Page</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('SupplierCreatePage (M-K05 · UC-20)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('blocks non-accountant roles with 403 Forbidden', () => {
    renderPage('owner');
    expect(screen.getByText(/Truy cập bị từ chối/i)).toBeInTheDocument();
    expect(screen.queryByText(/Thông Tin Doanh Nghiệp & Định Danh/i)).not.toBeInTheDocument();
  });

  it('renders form and sections for accountant role', () => {
    renderPage('accountant');
    expect(screen.getByRole('heading', { name: /Tạo Nhà Cung Cấp/i })).toBeInTheDocument();
    expect(screen.getByText(/1. Thông Tin Doanh Nghiệp & Định Danh/i)).toBeInTheDocument();
    expect(screen.getByText(/2. Thông Tin Liên Hệ & Trụ Sở Giao Dịch/i)).toBeInTheDocument();
    expect(screen.getByText(/3. Điều Khoản Thương Mại & Giao Nhận/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tự sinh/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lưu nhà cung cấp/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lưu và tạo tiếp/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Huỷ/i })).toBeInTheDocument();
  });

  it('generates an automatic supplier code when clicking Tự sinh', async () => {
    renderPage('accountant');
    const autoGenBtn = screen.getByRole('button', { name: /Tự sinh/i });
    await userEvent.click(autoGenBtn);

    const codeInput = screen.getByPlaceholderText(/NCC-PRIME/i) as HTMLInputElement;
    expect(codeInput.value).toMatch(/^NCC-/);
  });

  it('displays validation errors when submitting empty required fields', async () => {
    renderPage('accountant');
    const saveBtn = screen.getByRole('button', { name: /Lưu nhà cung cấp/i });
    await userEvent.click(saveBtn);

    expect(screen.getByText(/Mã nhà cung cấp là bắt buộc/i)).toBeInTheDocument();
    expect(screen.getByText(/Tên nhà cung cấp là bắt buộc/i)).toBeInTheDocument();
    expect(screen.getByText(/Địa chỉ nhà cung cấp là bắt buộc/i)).toBeInTheDocument();
    expect(screen.getByText(/Họ tên người liên hệ là bắt buộc/i)).toBeInTheDocument();
    expect(screen.getByText(/Số điện thoại liên hệ là bắt buộc/i)).toBeInTheDocument();
  });

  it('rejects duplicate supplier code with validation message', async () => {
    renderPage('accountant');
    const codeInput = screen.getByPlaceholderText(/NCC-PRIME/i);
    await userEvent.type(codeInput, 'NCC-PRI'); // Exists in DEFAULT_SUPPLIERS

    const saveBtn = screen.getByRole('button', { name: /Lưu nhà cung cấp/i });
    await userEvent.click(saveBtn);

    expect(screen.getByText(/Mã nhà cung cấp đã tồn tại trên hệ thống/i)).toBeInTheDocument();
  });

  it('successfully creates supplier and navigates to detail page', async () => {
    const createSpy = vi.spyOn(ownerStore, 'createSupplier');
    renderPage('accountant');

    // Fill valid form
    await userEvent.type(screen.getByPlaceholderText(/NCC-PRIME/i), 'NCC-TEST-NEW');
    await userEvent.type(screen.getByPlaceholderText(/Công ty Cổ phần Prime Group/i), 'Công ty Gạch Men Quốc Tế');
    await userEvent.type(screen.getByPlaceholderText(/0101567890/i), '0109988776');
    await userEvent.type(screen.getByPlaceholderText(/KCN Bình Xuyên/i), 'Số 123 Đường Công Nghiệp, Hà Nội');
    await userEvent.type(screen.getByPlaceholderText(/Nguyễn Văn Hùng/i), 'Phạm Quốc Bảo');
    await userEvent.type(screen.getByPlaceholderText(/02438558899/i), '0912345678');
    await userEvent.type(screen.getByPlaceholderText(/contact@prime.vn/i), 'contact@quocte.vn');

    const saveBtn = screen.getByRole('button', { name: /Lưu nhà cung cấp/i });
    await userEvent.click(saveBtn);

    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'NCC-TEST-NEW',
        name: 'Công ty Gạch Men Quốc Tế',
        taxCode: '0109988776',
        contactPerson: 'Phạm Quốc Bảo',
        phone: '0912345678',
        email: 'contact@quocte.vn',
      }),
    );

    await waitFor(() => {
      expect(screen.getByTestId('detail-page')).toBeInTheDocument();
    });
  });

  it('prompts confirmation dialog when clicking Huỷ after modifying fields', async () => {
    renderPage('accountant');
    const nameInput = screen.getByPlaceholderText(/Công ty Cổ phần Prime Group/i);
    await userEvent.type(nameInput, 'Tên đang nhập dở');

    const cancelBtn = screen.getByRole('button', { name: /Huỷ/i });
    await userEvent.click(cancelBtn);

    // Confirmation dialog appears
    expect(screen.getByText(/Xác nhận huỷ thao tác/i)).toBeInTheDocument();
    expect(screen.getByText(/Các thông tin bạn vừa nhập chưa được lưu lại/i)).toBeInTheDocument();

    // Confirm cancel
    const confirmCancelBtn = screen.getByRole('button', { name: /Xác nhận huỷ/i });
    await userEvent.click(confirmCancelBtn);

    await waitFor(() => {
      expect(screen.getByTestId('list-page')).toBeInTheDocument();
    });
  });
});
