import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ownerStore } from '@features/owner/ownerStore';
import { purchaseOrderStore } from '@features/owner/purchaseOrderStore';
import { SuppliersListPage } from './SuppliersListPage';

describe('supplier list access', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('offers creation to accountants and links a count that excludes closed orders', () => {
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'accountant' }));
    const supplier = ownerStore.getSuppliers()[0];
    const order = purchaseOrderStore.getOrders()[0];
    vi.spyOn(purchaseOrderStore, 'getOrders').mockReturnValue([
      { ...order, supplierId: supplier.id, status: 'sent' },
      { ...order, id: 'completed', supplierId: supplier.id, status: 'completed' },
      { ...order, id: 'cancelled', supplierId: supplier.id, status: 'cancelled' },
      { ...order, id: 'other-supplier', supplierId: 'other', status: 'draft' },
    ]);

    render(<MemoryRouter><SuppliersListPage /></MemoryRouter>);

    expect(screen.getByRole('link', { name: /Tạo nhà cung cấp/ })).toHaveAttribute('href', '/suppliers/create');
    const badge = screen.getByRole('button', { name: `Đơn mua hàng đang mở của ${supplier.name}` });
    expect(badge).toHaveTextContent('1');
    expect(badge.closest('a')).toHaveAttribute('href', `/purchase-orders?supplier=${supplier.id}`);
  });

  it('hides supplier creation from the owner', () => {
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'owner' }));
    render(<MemoryRouter><SuppliersListPage /></MemoryRouter>);

    expect(screen.queryByRole('link', { name: /Tạo nhà cung cấp/ })).not.toBeInTheDocument();
  });
});
