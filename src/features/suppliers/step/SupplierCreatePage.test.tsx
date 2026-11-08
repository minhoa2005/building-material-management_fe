import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from '@app/store';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SupplierCreatePage } from './SupplierCreatePage';

function renderPage(role = 'accountant', initialEntry = '/suppliers/create') {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role, warehouseId: 'wh-01' }));
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/suppliers/create" element={<SupplierCreatePage />} />
          <Route path="/suppliers/:id" element={<div data-testid="detail-page">Supplier Detail Page</div>} />
          <Route path="/suppliers" element={<div data-testid="list-page">Suppliers List Page</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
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
    expect(screen.getByRole('heading', { name: /Tạo Nhà Cung Cấp Mới/i })).toBeInTheDocument();
    expect(screen.getByText(/1. Thông tin pháp lý bắt buộc/i)).toBeInTheDocument();
    expect(screen.getByText(/2. Thông tin thuế & Liên hệ/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lưu nhà cung cấp/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Hủy bỏ/i })).toBeInTheDocument();
  });

  it('displays validation errors when submitting empty required fields', async () => {
    renderPage('accountant');
    const saveBtn = screen.getByRole('button', { name: /Lưu nhà cung cấp/i });
    await userEvent.click(saveBtn);

    expect(await screen.findByText(/Nhập mã nhà cung cấp/i)).toBeInTheDocument();
    expect(screen.getByText(/Nhập tên nhà cung cấp/i)).toBeInTheDocument();
  });

  it('rejects duplicate supplier code with validation message', async () => {
    renderPage('accountant');
    const codeInput = screen.getByPlaceholderText(/SUP-VIG01/i);
    const nameInput = screen.getByPlaceholderText(/Công ty Cổ phần Viglacera/i);
    await userEvent.type(codeInput, 'SUP-EXIST');
    await userEvent.type(nameInput, 'Trùng mã NCC');

    const saveBtn = screen.getByRole('button', { name: /Lưu nhà cung cấp/i });
    await userEvent.click(saveBtn);

    expect(await screen.findByText(/Mã nhà cung cấp đã tồn tại/i)).toBeInTheDocument();
  });

  it('successfully creates supplier and navigates to detail page', async () => {
    renderPage('accountant');

    // Fill valid form
    await userEvent.type(screen.getByPlaceholderText(/SUP-VIG01/i), 'SUP-NEW-01');
    await userEvent.type(screen.getByPlaceholderText(/Công ty Cổ phần Viglacera/i), 'Công ty Gạch Men Quốc Tế');
    await userEvent.type(screen.getByPlaceholderText(/0101234567/i), '0109988776');
    await userEvent.type(screen.getByPlaceholderText(/Họ tên người đại diện/i), 'Phạm Quốc Bảo');
    await userEvent.type(screen.getByPlaceholderText(/0912 345 678/i), '0912345678');
    await userEvent.type(screen.getByPlaceholderText(/contact@supplier.vn/i), 'contact@quocte.vn');

    const saveBtn = screen.getByRole('button', { name: /Lưu nhà cung cấp/i });
    await userEvent.click(saveBtn);

    await waitFor(() => {
      expect(screen.getByTestId('detail-page')).toBeInTheDocument();
    });
  });

  it('navigates back to list when clicking Hủy bỏ', async () => {
    renderPage('accountant');
    const cancelBtn = screen.getByRole('button', { name: /Hủy bỏ/i });
    await userEvent.click(cancelBtn);

    expect(screen.getByTestId('list-page')).toBeInTheDocument();
  });
});

