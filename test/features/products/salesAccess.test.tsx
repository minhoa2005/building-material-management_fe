import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { store } from '@app/store';
import { ProductListPage } from '@features/products/list/ProductListPage';
import { ProductDetailPage } from '@features/products/detail/ProductDetailPage';
import { routesConfig } from '@app/routes.config';
import { roleLandingFirstOrder } from '@app/MainLayout';

function renderPage(page: 'list' | 'detail', role = 'sales', query = '') {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role }));
  const route = page === 'list' ? '/products' : '/products/prod-01';
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[route + query]}>
        <Routes>
          <Route path="/products" element={<ProductListPage />} />
          <Route path="/products/:id" element={<ProductDetailPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

describe('sales product and route access (M-S01, M-S02, M-S03)', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('routes and landing: sales lands on /orders and /lots excludes sales', () => {
    expect(roleLandingFirstOrder.sales).toBe('/orders');

    const lotsRoute = routesConfig.find((r) => r.path === '/lots');
    expect(lotsRoute).toBeDefined();
    expect(lotsRoute?.meta?.allowedRoles).not.toContain('sales');
    expect(lotsRoute?.meta?.allowedRoles).toContain('warehouse');
    expect(lotsRoute?.meta?.allowedRoles).toContain('owner');
  });

  it('shows read-only product list for sales and hides mutation controls', async () => {
    renderPage('list', 'sales');

    expect(await screen.findByRole('columnheader', { name: /Mã hàng & Tên sản phẩm/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Phân loại/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Kích thước/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Đơn vị cơ bản/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Trạng thái/i })).toBeInTheDocument();

    expect(screen.queryByRole('button', { name: /Thêm mới|Thêm sản phẩm/i })).not.toBeInTheDocument();
  });

  it('shows read-only product detail for sales without owner configuration tabs', async () => {
    renderPage('detail', 'sales');

    expect(await screen.findByRole('tab', { name: /Quy đổi đơn vị/i })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Định mức tồn kho/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Sửa$|Chỉnh sửa thông tin/i })).not.toBeInTheDocument();
    expect(screen.getByText('Gạch Prime Khắc Kim 80x80')).toBeInTheDocument();
  });
});
