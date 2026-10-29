import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ownerStore } from '@shared/lib';
import { purchaseOrderStore } from '@features/purchase-orders/purchaseOrderStore';
import { ProductListPage } from './list/ProductListPage';
import { ProductDetailPage } from './detail/ProductDetailPage';

function renderPage(page: 'list' | 'detail', role = 'accountant', query = '') {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role }));
  const route = page === 'list' ? '/products' : '/products/prod-01';
  return render(<MemoryRouter initialEntries={[route + query]}><Routes>
    <Route path="/products" element={<ProductListPage />} />
    <Route path="/products/:id" element={<ProductDetailPage />} />
  </Routes></MemoryRouter>);
}

describe('accountant product access', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it('shows the read-only purchase columns and uses the latest non-draft, non-cancelled PO', () => {
    const product = ownerStore.getProducts()[0];
    const order = purchaseOrderStore.getOrders()[0];
    vi.spyOn(ownerStore, 'getProducts').mockReturnValue([product]);
    vi.spyOn(purchaseOrderStore, 'getOrders').mockReturnValue([
      { ...order, id: 'old', orderedAt: '2026-09-01', supplierName: 'NCC cũ', items: [{ ...order.items[0], unitPrice: 100000 }] },
      { ...order, id: 'latest', orderedAt: '2026-10-02', supplierName: 'NCC gần nhất', items: [{ ...order.items[0], unitPrice: 215000 }] },
      { ...order, id: 'draft', orderedAt: '2026-10-03', supplierName: 'NCC nháp', status: 'draft', items: [{ ...order.items[0], unitPrice: 999000 }] },
      { ...order, id: 'cancelled', orderedAt: '2026-10-04', supplierName: 'NCC huỷ', status: 'cancelled', items: [{ ...order.items[0], unitPrice: 888000 }] },
    ]);
    renderPage('list');

    expect(screen.getByRole('columnheader', { name: 'Giá mua gần nhất (đ/m²)' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'NCC gần nhất' })).toBeInTheDocument();
    expect(screen.getByText('215.000 đ')).toBeInTheDocument();
    expect(screen.getByText('NCC gần nhất', { selector: 'td' })).toBeInTheDocument();
    expect(screen.queryByText('999.000 đ')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tạo|Import|Nhập Excel|Sửa|Ngừng kinh doanh/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Xuất Excel/ })).toBeInTheDocument();
  });

  it('keeps the empty state read-only', () => {
    vi.spyOn(ownerStore, 'getProducts').mockReturnValue([]);
    vi.spyOn(ownerStore, 'getLots').mockReturnValue([]);
    renderPage('list');
    expect(screen.getByText('Chưa có sản phẩm nào trong hệ thống')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tạo|Import|Nhập Excel|Sửa/i })).not.toBeInTheDocument();
  });

  it.each(['?mode=edit', '?edit=true'])('ignores direct edit requests for accountant (%s)', async (query) => {
    renderPage('detail', 'accountant', query);
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Thông Tin Chung', 'Lịch Sử Mua Hàng', 'Tồn Kho (Chỉ Đọc)',
    ]);
    expect(screen.getAllByRole('button').some((button) => /Sửa|Lưu thay đổi|Ngừng kinh doanh|Tạo|Cấu hình|quy cách ngay/i.test(button.textContent ?? ''))).toBe(false);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Lịch Sử Mua Hàng' }));
    expect(await screen.findByText('PO-2026-0082')).toBeInTheDocument();
    expect(screen.getByText('200 hộp (384 m²)')).toBeInTheDocument();
    expect(screen.getByText('0 hộp (0 m²)')).toBeInTheDocument();
  });

  it('removes product mutation controls after a role changes to accountant', async () => {
    renderPage('list', 'owner');
    expect(screen.getByRole('button', { name: /Tạo Sản Phẩm Mới/ })).toBeInTheDocument();
    expect(screen.getAllByRole('switch').length).toBeGreaterThan(0);
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'accountant' }));
    fireEvent(window, new StorageEvent('storage', { key: 'tile_erp_user' }));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /Tạo Sản Phẩm Mới/ })).not.toBeInTheDocument();
      expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    });
  });

  it('removes an already-open product status confirmation after switching to accountant', async () => {
    const toggle = vi.spyOn(ownerStore, 'toggleProductStatus');
    renderPage('list', 'owner');
    fireEvent.click(screen.getAllByRole('switch')[0]);
    expect(await screen.findByText('Xác nhận ngừng')).toBeInTheDocument();
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'accountant' }));
    fireEvent(window, new StorageEvent('storage', { key: 'tile_erp_user' }));
    await waitFor(() => expect(screen.queryByText('Xác nhận ngừng')).not.toBeInTheDocument());
    expect(toggle).not.toHaveBeenCalled();
  });
});

