import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from '@app/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SuppliersListPage } from './SuppliersListPage';

describe('supplier list access', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('offers creation to accountants and renders supplier table', async () => {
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
  });

  it('hides supplier creation from the owner', () => {
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'owner' }));
    render(
      <Provider store={store}>
        <MemoryRouter>
          <SuppliersListPage />
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.queryByRole('button', { name: /Thêm mới|Thêm nhà cung cấp/i })).not.toBeInTheDocument();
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
