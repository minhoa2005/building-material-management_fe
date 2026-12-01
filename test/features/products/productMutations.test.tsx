import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { ProductDetailPage } from '@features/products/detail/ProductDetailPage';
import { ProductListPage } from '@features/products/list/ProductListPage';

const product = {
  id: 'edit-tile',
  sku: 'TILE-80',
  name: 'Gạch lát',
  manufacturerCode: 'PRIME',
  color: 'Trắng',
  categoryId: 'tile',
  baseUnit: 'PIECE',
  wholeBaseUnits: false,
  lengthMm: '812.125',
  widthMm: '812.0000',
  heightMm: '11',
  material: 'Porcelain',
  surface: 'Nhám',
  origin: 'Việt Nam',
  description: 'Thông tin gạch',
  isActive: true,
  updatedAt: '2026-11-16T09:00:00.000Z',
  currentConversions: [],
};

function renderProducts(path: string, permissions: string[]) {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'catalog_editor', permissions }));
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/products" element={<ProductListPage />} />
          <Route path="/products/:id" element={<ProductDetailPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

describe('product mutations', () => {
  beforeEach(() => {
    server.use(
      http.get('*/products', () => HttpResponse.json({
        success: true,
        data: { items: [product], total: 1, page: 1, limit: 10 },
      })),
      http.get('*/products/options', () => HttpResponse.json({
        success: true,
        data: { categories: [{ id: 'tile', code: 'TILE', name: 'Gạch lát nền' }] },
      })),
      http.get('*/products/edit-tile', () => HttpResponse.json({ success: true, data: product })),
      http.get('*/products/edit-tile/conversions', () => HttpResponse.json({
        success: true,
        data: { items: [] },
      })),
    );
  });

  afterEach(() => {
    cleanup();
    store.dispatch(baseApi.util.resetApiState());
    localStorage.clear();
  });

  it.each([
    ['/products', /Ngừng bán/i],
    ['/products/edit-tile', /Ngừng bán/i],
  ])('passes the record timestamp when locking from %s', async (path, action) => {
    const user = userEvent.setup();
    let payload: unknown;
    server.use(http.patch('*/products/edit-tile/status', async ({ request }) => {
      payload = await request.json();
      return HttpResponse.json({ success: true, data: { ...product, isActive: false } });
    }));
    renderProducts(path, ['product:read', 'product:update']);
    await user.click(await screen.findByRole('button', { name: action }));
    const dialog = within(await screen.findByRole('dialog'));
    await user.type(dialog.getByRole('textbox', { name: /lý do thay đổi/i }), 'Ngừng bán mẫu này');
    await user.click(dialog.getByRole('button', { name: /Ngừng bán/i }));
    await waitFor(() => expect(payload).toEqual({
      expectedUpdatedAt: product.updatedAt,
      isActive: false,
      reason: 'Ngừng bán mẫu này',
    }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('uses the real product fields and keeps the edit after a version conflict', async () => {
    const user = userEvent.setup();
    let payload: unknown;
    server.use(http.put('*/products/edit-tile', async ({ request }) => {
      payload = await request.json();
      return HttpResponse.json({ message: 'Dữ liệu đã thay đổi' }, { status: 409 });
    }));
    renderProducts('/products/edit-tile', ['product:read', 'product:update']);
    await user.click(await screen.findByRole('button', { name: /Sửa/i }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText('PRIME')).toBeInTheDocument();
    expect(dialog.getByText('TILE-80')).toBeInTheDocument();
    expect(dialog.getByText('Trắng')).toBeInTheDocument();
    const name = dialog.getByRole('textbox', { name: 'Tên sản phẩm' });
    await user.clear(name);
    await user.type(name, 'Tên chưa lưu');
    await user.click(dialog.getByRole('button', { name: /Lưu/i }));
    expect(await dialog.findByText(/tải lại trước khi thử lại/i)).toBeInTheDocument();
    expect(name).toHaveValue('Tên chưa lưu');
    expect(payload).toEqual({
      expectedUpdatedAt: product.updatedAt,
      name: 'Tên chưa lưu',
      categoryId: product.categoryId,
      manufacturerCode: product.manufacturerCode,
      color: product.color,
      baseUnit: product.baseUnit,
      wholeBaseUnits: false,
      lengthMm: product.lengthMm,
      widthMm: '812', // shown as 0,812 m, saved back without trailing zeros
      heightMm: product.heightMm,
      material: product.material,
      surface: product.surface,
      origin: product.origin,
      description: product.description,
    });
  });

  it.each(['/products', '/products/edit-tile'])('hides product mutations with read-only access at %s', async (path) => {
    renderProducts(path, ['product:read']);
    expect(await screen.findAllByText(product.name)).not.toHaveLength(0);
    expect(screen.queryByRole('button', { name: /Sửa|Chỉnh sửa thông tin/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /ngừng bán|ngừng kd|ngừng kinh doanh/i })).not.toBeInTheDocument();
  });

  it('displays category name in the product table from category field or categoryId fallback', async () => {
    server.use(
      http.get('*/products', () => HttpResponse.json({
        success: true,
        data: {
          items: [
            product,
            { ...product, id: 'direct-cat', sku: 'TILE-90', categoryId: 'wall', category: 'Gạch ốp tường' },
          ],
          total: 2,
          page: 1,
          limit: 10,
        },
      })),
    );
    renderProducts('/products', ['product:read']);
    expect(await screen.findByText('Gạch lát nền')).toBeInTheDocument();
    expect(screen.getByText('Gạch ốp tường')).toBeInTheDocument();
  });
});
