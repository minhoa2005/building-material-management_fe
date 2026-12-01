import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { ProductImportPage } from '@features/products/import/ProductImportPage';

afterEach(() => {
  cleanup();
  store.dispatch(baseApi.util.resetApiState());
  localStorage.clear();
});

function renderPage() {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({ id: 'owner-1', role: 'owner', permissions: ['product:read', 'product:create', 'product_lot:create'] }),
  );
  server.use(
    http.get('*/products/options', () =>
      HttpResponse.json({
        data: {
          categories: [{ id: 'c1', code: 'GACH', name: 'Gạch ốp lát' }],
          uoms: [{ id: 'u1', code: 'PIECE', name: 'Viên' }],
        },
      }),
    ),
  );
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/products/import']}>
        <Routes>
          <Route path="/products/import" element={<ProductImportPage />} />
          <Route path="/products" element={<div>Danh sách sản phẩm</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

describe('ProductImportPage', () => {
  it('Save previews first, blocks import on errors, then imports after the user fixes the row', async () => {
    let previewCalls = 0;
    let importCalls = 0;
    server.use(
      http.post('*/products/import/preview', async () => {
        previewCalls += 1;
        if (previewCalls === 1) {
          return HttpResponse.json({
            data: {
              valid: false,
              summary: { newProducts: 0, existingProducts: 0, newLots: 0, existingLots: 0, errors: 1 },
              products: [{ index: 0, rowNo: 2, status: 'ERROR', errors: [{ field: 'sku', message: 'Bắt buộc nhập' }] }],
              lots: [],
            },
          });
        }
        return HttpResponse.json({
          data: {
            valid: true,
            summary: { newProducts: 1, existingProducts: 0, newLots: 0, existingLots: 0, errors: 0 },
            products: [{ index: 0, rowNo: 2, status: 'NEW', errors: [] }],
            lots: [],
          },
        });
      }),
      http.post('*/products/import', async () => {
        importCalls += 1;
        return HttpResponse.json({
          data: {
            valid: true,
            summary: { newProducts: 1, existingProducts: 0, newLots: 0, existingLots: 0, errors: 0 },
            products: [{ index: 0, rowNo: 2, status: 'NEW', errors: [] }],
            lots: [],
          },
        });
      }),
    );

    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Thêm dòng sản phẩm' }));
    expect(screen.queryByRole('button', { name: 'Kiểm tra dữ liệu' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Lưu vào hệ thống' }));

    expect(await screen.findByText('Giá trị không hợp lệ')).toBeInTheDocument();
    expect(importCalls).toBe(0);

    const skuInput = screen.getByRole('textbox', { name: 'Dòng 2, SKU' });
    fireEvent.change(skuInput, { target: { value: 'SKU-01' } });
    expect(screen.queryByText('Giá trị không hợp lệ')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Lưu vào hệ thống' }));
    expect(await screen.findByText('Import danh mục thành công')).toBeInTheDocument();
    expect(previewCalls).toBe(2);
    expect(importCalls).toBe(1);
  });
});
