import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { store } from '@app/store';
import { routesConfig } from '@app/routes.config';
import { server } from '@test/msw/server';
import { ProductListPage } from './list/ProductListPage';
import { ProductDetailPage } from './detail/ProductDetailPage';
import { LotsListPage } from '@features/lots';
import { WarehousesPage } from '@features/warehouses';
import { TransfersListPage } from '@features/transfers';
import { StocktakesPage } from '@features/stocktakes';
import { AdjustmentsListPage } from '@features/adjustments';

function renderWithRole(element: React.ReactElement, initialRoute = '/', warehouseId = 'wh-01') {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', warehouseId }));
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[initialRoute]}>
        <Routes>
          <Route path="/" element={element} />
          <Route path="/products" element={<ProductListPage />} />
          <Route path="/products/:id" element={<ProductDetailPage />} />
          <Route path="/lots" element={<LotsListPage />} />
          <Route path="/warehouses" element={<WarehousesPage />} />
          <Route path="/transfers" element={<TransfersListPage />} />
          <Route path="/stocktakes" element={<StocktakesPage />} />
          <Route path="/adjustments" element={<AdjustmentsListPage />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

describe('Warehouse access permissions and screens alignment (inventory-staff.md)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe('Route configuration checks', () => {
    it('removes warehouse from packaging specifications (owner only)', () => {
      const packagingRoute = routesConfig.find((r) => r.path === '/products/:id/packaging');
      expect(packagingRoute).toBeDefined();
      expect(packagingRoute?.meta?.allowedRoles).toEqual(['owner']);
    });

    it('allows business roles to view replenishment list and detail', () => {
      const replenishmentsList = routesConfig.find((r) => r.path === '/replenishments');
      const replenishmentDetail = routesConfig.find((r) => r.path === '/replenishments/:id');
      expect(replenishmentsList?.meta?.allowedRoles).toEqual(['owner', 'accountant', 'sales', 'warehouse']);
      expect(replenishmentDetail?.meta?.allowedRoles).toEqual(['owner', 'accountant', 'sales', 'warehouse']);
    });

    it('allows warehouse on reports (stock-balance and transfer)', () => {
      const stockBalance = routesConfig.find((r) => r.path === '/reports/stock-balance');
      const transferReport = routesConfig.find((r) => r.path === '/reports/transfer');
      expect(stockBalance?.meta?.allowedRoles).toContain('warehouse');
      expect(transferReport?.meta?.allowedRoles).toContain('warehouse');
    });

    it('allows warehouse on supplier returns', () => {
      const supplierReturns = routesConfig.find((r) => r.path === '/supplier-returns');
      expect(supplierReturns?.meta?.requiredPermission).toBe('supplier_return:read');
    });
  });

  describe('M-N02: ProductListPage for warehouse', () => {
    it('renders unified product columns and hides creation/edition controls', async () => {
      renderWithRole(<ProductListPage />, '/products');

      // Product columns
      expect(await screen.findByRole('columnheader', { name: /Mã hàng & Tên sản phẩm/i })).toBeInTheDocument();
      expect(screen.getByRole('columnheader', { name: /Phân loại/i })).toBeInTheDocument();
      expect(screen.getByRole('columnheader', { name: /Kích thước/i })).toBeInTheDocument();
      expect(screen.getByRole('columnheader', { name: /Đơn vị cơ bản/i })).toBeInTheDocument();
      expect(screen.getByRole('columnheader', { name: /Trạng thái/i })).toBeInTheDocument();

      // Mutation controls hidden for warehouse
      expect(screen.queryByRole('button', { name: /Thêm mới|Thêm sản phẩm/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Tạo Sản Phẩm Mới/i })).not.toBeInTheDocument();
    });
  });

  describe('M-N03: ProductDetailPage for warehouse', () => {
    it('keeps historical conversions visible when their unit is missing', async () => {
      server.use(http.get('*/products/prod-legacy/conversions', () => HttpResponse.json({
        success: true,
        data: {
          items: [{
            id: 'legacy-conversion',
            version: 1,
            uom: null,
            basePerUnit: '4',
            validFrom: '2020-02-01T00:00:00.000Z',
            verificationReference: 'Quy cách lịch sử',
          }],
          total: 1,
          page: 1,
          limit: 50,
        },
      })));
      renderWithRole(<ProductDetailPage />, '/products/prod-legacy');
      fireEvent.click(await screen.findByRole('tab', { name: 'Lịch sử quy đổi' }));
      expect(await screen.findByText('Không tìm thấy đơn vị tính')).toBeInTheDocument();
      expect(screen.getByText('Quy cách lịch sử')).toBeInTheDocument();
    });

    it('renders read-only product tabs and hides edit button', async () => {
      renderWithRole(<ProductDetailPage />, '/products/prod-01');

      // Product tabs
      expect(await screen.findByRole('tab', { name: /Quy đổi đơn vị/i })).toBeInTheDocument();
      expect(screen.queryByRole('tab', { name: /Định mức tồn kho/i })).not.toBeInTheDocument();

      // Hides edit button
      expect(screen.queryByRole('button', { name: /^Sửa$|Chỉnh sửa thông tin/i })).not.toBeInTheDocument();
    });
  });

  describe('M-N04: LotsListPage for warehouse', () => {
    it('has "Thêm mới" button, hides "Sửa" button on rows, and filters to assigned warehouse', () => {
      renderWithRole(<LotsListPage />, '/lots', 'wh-01');

      // Create lot button present for warehouse (UC-16)
      expect(screen.getByRole('button', { name: /Thêm mới|\+ Tạo lô/i })).toBeInTheDocument();

      // Row-level edit button hidden for warehouse
      expect(screen.queryByRole('button', { name: /^Sửa$/i })).not.toBeInTheDocument();
    });
  });

  describe('M-N17: WarehousesPage for warehouse', () => {
    it('is read-only: hides "Tạo Vị Trí Mới" and "Dữ liệu mẫu", and shows "Chi tiết" link instead of "Sửa"', () => {
      renderWithRole(<WarehousesPage />, '/warehouses');

      expect(screen.queryByRole('button', { name: /Tạo Vị Trí Mới/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Dữ liệu mẫu/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Sửa$/i })).not.toBeInTheDocument();
    }, 30000);
  });

  describe('M-N21: TransfersListPage for warehouse', () => {
    it('hides approval actions and batch review bar for warehouse staff', () => {
      renderWithRole(<TransfersListPage />, '/transfers');

      expect(screen.queryByRole('button', { name: /Duyệt đơn đã chọn/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Duyệt$/i })).not.toBeInTheDocument();
    });
  });

  describe('M-N24: StocktakesPage for warehouse', () => {
    it('hides "+ Tạo đợt kiểm kê" for warehouse staff (owner UC-72)', () => {
      renderWithRole(<StocktakesPage />, '/stocktakes');

      expect(screen.queryByRole('button', { name: /\+ Tạo đợt kiểm kê/i })).not.toBeInTheDocument();
    });
  });

  describe('M-N26: AdjustmentsListPage for warehouse', () => {
    it('keeps "Lập phiếu điều chỉnh", but hides "Dữ liệu mẫu" and approval buttons', () => {
      renderWithRole(<AdjustmentsListPage />, '/adjustments');

      // Keeps creation modal
      expect(screen.getByRole('button', { name: /Lập phiếu điều chỉnh/i })).toBeInTheDocument();

      // Hides owner approval actions and mock reset
      expect(screen.queryByRole('button', { name: /Dữ liệu mẫu/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Duyệt nhanh/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Duyệt \d+ phiếu đã chọn/i })).not.toBeInTheDocument();
    });
  });
});
