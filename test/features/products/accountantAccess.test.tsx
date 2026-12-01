import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { store } from '@app/store';
import { ProductListPage } from '@features/products/list/ProductListPage';
import { ProductDetailPage } from '@features/products/detail/ProductDetailPage';

function renderPage(page: 'list' | 'detail', role = 'accountant', query = '') {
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

describe('accountant product access', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders read-only product list for accountant without creation controls', async () => {
    renderPage('list', 'accountant');

    expect(await screen.findByRole('columnheader', { name: /Mã hàng & Tên sản phẩm/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Phân loại/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Kích thước/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Đơn vị cơ bản/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Trạng thái/i })).toBeInTheDocument();

    // Creation buttons hidden for accountant
    expect(screen.queryByRole('button', { name: /Thêm mới|Thêm sản phẩm/i })).not.toBeInTheDocument();
  });

  it('renders read-only product detail for accountant without edit controls', async () => {
    renderPage('detail', 'accountant');

    expect(await screen.findByRole('tab', { name: /Quy đổi đơn vị/i })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /Định mức tồn kho/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Sửa$|Chỉnh sửa thông tin/i })).not.toBeInTheDocument();
  });
});
