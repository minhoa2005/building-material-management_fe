import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from '@app/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SupplierDetailPage } from './SupplierDetailPage';

function renderPage(supplierId = 'sup-01', role = 'accountant') {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role, warehouseId: 'wh-01' }));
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

describe('SupplierDetailPage (M-K06 · UC-19, 21, 22)', () => {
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
    expect(screen.getByRole('button', { name: /Về danh sách/i })).toBeInTheDocument();
  });

  it('renders header, status tag and tabs for accountant', async () => {
    renderPage('sup-01', 'accountant');

    expect(await screen.findByText('Công ty Cổ phần Prime Group')).toBeInTheDocument();
    expect(screen.getByText(/ACTIVE - Đang hợp tác/i)).toBeInTheDocument();

    expect(screen.getByRole('button', { name: /Chỉnh sửa hồ sơ/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Đổi trạng thái hợp tác/i })).not.toBeInTheDocument();

    expect(screen.getByRole('tab', { name: /Hồ sơ chi tiết & Ghi chú/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Chứng từ liên quan/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Lịch sử kiểm toán/i })).toBeInTheDocument();
  });

  it('renders view for owner with status change button and hides edit button', async () => {
    renderPage('sup-01', 'owner');

    expect(await screen.findByText('Công ty Cổ phần Prime Group')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Chỉnh sửa hồ sơ/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Đổi trạng thái hợp tác/i })).toBeInTheDocument();
  });

  it('opens edit modal for accountant (UC-21)', async () => {
    renderPage('sup-01', 'accountant');

    const editBtn = await screen.findByRole('button', { name: /Chỉnh sửa hồ sơ/i });
    await userEvent.click(editBtn);

    expect(await screen.findByText(/Chỉnh sửa hồ sơ nhà cung cấp/i)).toBeInTheDocument();
    expect(screen.getByDisplayValue('Công ty Cổ phần Prime Group')).toBeInTheDocument();
  });

  it('navigates through tabs properly', async () => {
    renderPage('sup-01', 'accountant');

    const docsTab = await screen.findByRole('tab', { name: /Chứng từ liên quan/i });
    await userEvent.click(docsTab);
    expect(docsTab).toHaveAttribute('aria-selected', 'true');

    const historyTab = screen.getByRole('tab', { name: /Lịch sử kiểm toán/i });
    await userEvent.click(historyTab);
    expect(historyTab).toHaveAttribute('aria-selected', 'true');
  });
});
