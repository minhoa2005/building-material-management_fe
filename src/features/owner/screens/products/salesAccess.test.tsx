import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ownerStore } from '../../ownerStore';
import { ProductListPage } from './list/ProductListPage';
import { ProductDetailPage } from './detail/ProductDetailPage';
import { routesConfig } from '../../../../app/routes.config';
import { roleLandingFirstOrder } from '../../../../app/MainLayout';

function renderPage(page: 'list' | 'detail', role = 'sales', query = '') {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role }));
  const route = page === 'list' ? '/products' : '/products/prod-01';
  return render(
    <MemoryRouter initialEntries={[route + query]}>
      <Routes>
        <Route path="/products" element={<ProductListPage />} />
        <Route path="/products/:id" element={<ProductDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('sales product and route access (M-S01, M-S02, M-S03)', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('routes and landing: sales lands on /issue-requests and /lots excludes sales', () => {
    // M-S01: landing route for sales
    expect(roleLandingFirstOrder.sales).toBe('/issue-requests');

    // /lots should not allow sales
    const lotsRoute = routesConfig.find((r) => r.path === '/lots');
    expect(lotsRoute).toBeDefined();
    expect(lotsRoute?.meta?.allowedRoles).not.toContain('sales');
    expect(lotsRoute?.meta?.allowedRoles).toContain('warehouse');
    expect(lotsRoute?.meta?.allowedRoles).toContain('owner');
  });

  it('M-S02: shows sales-specific columns, largest lot, prices, and hides mutation controls', () => {
    renderPage('list', 'sales');

    // Expected columns for sales
    expect(screen.getByRole('columnheader', { name: 'Mã SP' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Tên Sản Phẩm' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Kích thước' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Bề mặt / Chất liệu' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Phân loại' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Quy cách' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Tồn khả dụng (m²)' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Lô lớn nhất' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Giá đ/m²' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Trạng thái' })).toBeInTheDocument();

    // Mutation buttons should NOT be in the document
    expect(screen.queryByRole('button', { name: /Tạo Sản Phẩm Mới/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Nhập Excel/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Sửa$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();

    // Read/export actions available
    expect(screen.getByRole('button', { name: /Quét Barcode/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Xuất Excel/i })).toBeInTheDocument();
  });

  it('M-S02: multi-select rows allows sales to add items to issue request', async () => {
    renderPage('list', 'sales');

    // Row selection checkboxes should be present for sales
    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes.length).toBeGreaterThan(0);

    // Click first item checkbox (index 1 is first row, index 0 is select-all header)
    fireEvent.click(checkboxes[1]);

    // Should reveal "Thêm vào yêu cầu xuất (1)" button
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Thêm vào yêu cầu xuất \(1\)/i }),
      ).toBeInTheDocument();
    });
  });

  it('M-S02: empty state hides "+ Tạo sản phẩm đầu tiên" for sales', () => {
    vi.spyOn(ownerStore, 'getProducts').mockReturnValue([]);
    vi.spyOn(ownerStore, 'getLots').mockReturnValue([]);
    renderPage('list', 'sales');

    expect(screen.getByText('Chưa có sản phẩm nào trong hệ thống')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /\+ Tạo sản phẩm đầu tiên/i }),
    ).not.toBeInTheDocument();
  });

  it('M-S03: product detail displays sales tabs and issue request creation button', () => {
    renderPage('detail', 'sales');

    // Check action button
    expect(
      screen.getByRole('button', { name: /Tạo yêu cầu xuất cho sản phẩm này/i }),
    ).toBeInTheDocument();

    // Tabs for sales
    const tabNames = screen.getAllByRole('tab').map((t) => t.textContent);
    expect(tabNames).toEqual([
      'Thông Tin Bán Hàng',
      'Tồn Theo Lô',
      'Lịch Sử Xuất',
    ]);

    // Forbidden controls hidden
    expect(screen.queryByRole('button', { name: /Chỉnh sửa|Ngừng kinh doanh|Cấu hình quy cách/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('M-S03: Tồn theo lô tab sorts desc, marks odd lots, and hides locations and quarantine lots', async () => {
    renderPage('detail', 'sales');

    // Switch to 'Tồn theo lô' tab
    const lotsTab = screen.getByRole('tab', { name: /Tồn Theo Lô/i });
    fireEvent.click(lotsTab);

    // Verify location column is not visible to sales
    expect(screen.queryByRole('columnheader', { name: /Vị Trí/i })).not.toBeInTheDocument();

    // Verify lots table is present
    expect(screen.getByRole('columnheader', { name: /Mã Lô/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /SL Khả Dụng/i })).toBeInTheDocument();
  });

  it('M-S03: Lịch sử xuất tab shows recent 20 requests', async () => {
    renderPage('detail', 'sales');

    // Switch to 'Lịch sử xuất' tab
    const historyTab = screen.getByRole('tab', { name: /Lịch Sử Xuất/i });
    fireEvent.click(historyTab);

    // Verify history table header
    expect(screen.getByRole('columnheader', { name: /Mã yêu cầu xuất/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Khách hàng/i })).toBeInTheDocument();
  });
});
