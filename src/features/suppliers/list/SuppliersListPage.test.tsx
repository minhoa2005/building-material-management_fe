import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from '@app/store';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SuppliersListPage } from './SuppliersListPage';

describe('supplier list access', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('offers creation to accountants and renders suppliers list', async () => {
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'accountant' }));
    render(<Provider store={store}><MemoryRouter><SuppliersListPage /></MemoryRouter></Provider>);

    expect(await screen.findByRole('button', { name: /Thêm nhà cung cấp/i })).toBeInTheDocument();
    expect(await screen.findByText('Công ty Cổ phần Prime Group')).toBeInTheDocument();
  });

  it('hides supplier creation from the owner', async () => {
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'owner' }));
    render(<Provider store={store}><MemoryRouter><SuppliersListPage /></MemoryRouter></Provider>);

    expect(await screen.findByText('Công ty Cổ phần Prime Group')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Thêm nhà cung cấp/i })).not.toBeInTheDocument();
  });
});

