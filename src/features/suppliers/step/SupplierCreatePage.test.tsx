import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from '@app/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

describe('SupplierCreatePage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('blocks non-accountant roles with 403 Result', () => {
    renderPage('owner');
    expect(screen.getByText(/Truy cập bị từ chối/i)).toBeInTheDocument();
    expect(screen.queryByText(/1. Thông tin pháp lý bắt buộc/i)).not.toBeInTheDocument();
  });

  it('renders form and sections for accountant role', () => {
    renderPage('accountant');
    expect(screen.getByRole('heading', { name: /Thêm nhà cung cấp/i })).toBeInTheDocument();
    expect(screen.getByText(/1. Thông tin pháp lý bắt buộc/i)).toBeInTheDocument();
    expect(screen.getByText(/2. Thông tin thuế & Liên hệ/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lưu nhà cung cấp/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Hủy bỏ/i })).toBeInTheDocument();
  });

  it('displays inline validation errors directly under required fields when empty on submit', async () => {
    renderPage('accountant');
    const saveBtn = screen.getByRole('button', { name: /Lưu nhà cung cấp/i });
    await userEvent.click(saveBtn);

    expect(await screen.findByText('Nhập mã nhà cung cấp.')).toBeInTheDocument();
    expect(screen.getByText('Nhập tên nhà cung cấp.')).toBeInTheDocument();
  });

  it('displays duplicate supplier code error directly under the code field', async () => {
    renderPage('accountant');

    const codeInput = screen.getByPlaceholderText('SUP-VIG01');
    const nameInput = screen.getByPlaceholderText(/Công ty Cổ phần Viglacera Hà Nội/i);

    await userEvent.type(codeInput, 'SUP-DUPLICATE');
    await userEvent.type(nameInput, 'Nhà Cung Cấp Trùng Mã');

    const saveBtn = screen.getByRole('button', { name: /Lưu nhà cung cấp/i });
    await userEvent.click(saveBtn);

    expect(
      await screen.findByText('Mã nhà cung cấp này đã tồn tại trong hệ thống. Vui lòng chọn mã khác.'),
    ).toBeInTheDocument();
  });

  it('successfully creates supplier and navigates to detail page', async () => {
    renderPage('accountant');

    const codeInput = screen.getByPlaceholderText('SUP-VIG01');
    const nameInput = screen.getByPlaceholderText(/Công ty Cổ phần Viglacera Hà Nội/i);

    await userEvent.type(codeInput, 'SUP-NEW01');
    await userEvent.type(nameInput, 'Công ty Viglacera Test');

    const saveBtn = screen.getByRole('button', { name: /Lưu nhà cung cấp/i });
    await userEvent.click(saveBtn);

    await waitFor(() => {
      expect(screen.getByTestId('detail-page')).toBeInTheDocument();
    });
  });
});
