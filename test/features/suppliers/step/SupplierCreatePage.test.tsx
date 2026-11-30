import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from '@app/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SupplierCreatePage } from '@features/suppliers/step/SupplierCreatePage';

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
    expect(screen.queryByRole('heading', { name: /Thông tin chung/i })).not.toBeInTheDocument();
  });

  it('renders form and sections for accountant role', () => {
    renderPage('accountant');
    expect(screen.getByRole('heading', { name: /Thêm nhà cung cấp/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Thông tin chung/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Thông tin thuế & liên hệ/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lưu/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Hủy/i })).toBeInTheDocument();
  });

  it('displays inline validation errors directly under required fields when empty on submit', async () => {
    renderPage('accountant');
    const saveBtn = screen.getByRole('button', { name: /Lưu/i });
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

    const saveBtn = screen.getByRole('button', { name: /Lưu/i });
    await userEvent.click(saveBtn);

    expect(
      await screen.findByText('Mã nhà cung cấp này đã tồn tại trong hệ thống. Vui lòng chọn mã khác.'),
    ).toBeInTheDocument();
  });

  it('successfully creates supplier and navigates to detail page', async () => {
    renderPage('accountant');

    const codeInput = screen.getByPlaceholderText('SUP-VIG01');
    const nameInput = screen.getByPlaceholderText(/Công ty Cổ phần Viglacera Hà Nội/i);
    const contactInput = screen.getByPlaceholderText(/Họ tên người đại diện kinh doanh/i);

    await userEvent.type(codeInput, 'SUP-NEW01');
    await userEvent.type(nameInput, 'Công ty Viglacera Test');
    await userEvent.type(contactInput, 'Nguyễn Văn A');

    const saveBtn = screen.getByRole('button', { name: /Lưu/i });
    await userEvent.click(saveBtn);

    await waitFor(() => {
      expect(screen.getByTestId('detail-page')).toBeInTheDocument();
    });
  });

  it('navigates back to the previous page or falls back to /suppliers when opened directly', async () => {
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'accountant', warehouseId: 'wh-01' }));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/purchase-orders/create', '/suppliers/create']}>
          <Routes>
            <Route path="/purchase-orders/create" element={<div data-testid="prev-po-create">Prev PO Create</div>} />
            <Route path="/suppliers/create" element={<SupplierCreatePage />} />
            <Route path="/suppliers" element={<div data-testid="list-page">Suppliers List Page</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    await userEvent.click(screen.getByRole('button', { name: /Quay lại/i }));
    expect(await screen.findByTestId('prev-po-create')).toBeInTheDocument();

    cleanup();
    renderPage('accountant');
    await userEvent.click(screen.getByRole('button', { name: /Hủy/i }));
    expect(await screen.findByTestId('list-page')).toBeInTheDocument();
  });
});
