import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from '@app/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SuppliersListPage } from '@features/suppliers/list/SuppliersListPage';

describe('SuppliersListPage', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('offers creation and edit to accountants and renders supplier statuses from API', async () => {
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'accountant' }));

    render(
      <Provider store={store}>
        <MemoryRouter>
          <SuppliersListPage />
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByRole('button', { name: /Thêm mới/i })).toBeInTheDocument();
    expect(await screen.findByText('Công ty Cổ phần Prime Group')).toBeInTheDocument();
    expect(screen.getByText('SUP-PRIME')).toBeInTheDocument();
    expect(screen.getByText('Trần Đại Diện')).toBeInTheDocument();
    expect(screen.getByText('Đang hợp tác')).toBeInTheDocument();
    expect(screen.getByText('Tạm dừng')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Sửa/i }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /^Khóa$/i })).not.toBeInTheDocument();
  });

  it('hides supplier creation/edit from the owner and exposes lock/unlock actions', async () => {
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'owner' }));
    render(
      <Provider store={store}>
        <MemoryRouter>
          <SuppliersListPage />
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.queryByRole('button', { name: /Thêm mới|Thêm nhà cung cấp/i })).not.toBeInTheDocument();
    expect(await screen.findByText('Công ty Cổ phần Prime Group')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sửa/i })).not.toBeInTheDocument();

    const lockButton = screen.getByRole('button', { name: /^(?:lock\s+)?Khóa$/i });
    await userEvent.click(lockButton);

    expect(await screen.findByText(/Khóa \/ thay đổi trạng thái nhà cung cấp/i)).toBeInTheDocument();
  });

  it('allows accountant to open edit modal from list row', async () => {
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'accountant' }));
    render(
      <Provider store={store}>
        <MemoryRouter>
          <SuppliersListPage />
        </MemoryRouter>
      </Provider>,
    );

    const editButtons = await screen.findAllByRole('button', { name: /Sửa/i });
    await userEvent.click(editButtons[0]);

    expect(await screen.findByText(/Cập nhật thông tin nhà cung cấp/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByDisplayValue('Công ty Cổ phần Prime Group')).toBeInTheDocument();
    });
  });

  it('blocks unauthorized roles', () => {
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'sales' }));
    render(
      <Provider store={store}>
        <MemoryRouter>
          <SuppliersListPage />
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByText(/Truy cập bị từ chối/i)).toBeInTheDocument();
  });
});
