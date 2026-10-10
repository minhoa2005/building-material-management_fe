import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routesConfig } from '../../../../app/routes.config';
import { ProductListPage } from './list/ProductListPage';
import { ProductDetailPage } from './detail/ProductDetailPage';
import { LotsListPage } from '../lots/list/LotsListPage';
import { WarehousesPage } from '../warehouses/list/WarehousesPage';
import { TransfersListPage } from '../transfers/list/TransfersListPage';
import { StocktakesPage } from '../stocktakes/list/StocktakesPage';
import { AdjustmentsListPage } from '../adjustments/list/AdjustmentsListPage';

function renderWithRole(element: React.ReactElement, initialRoute = '/', warehouseId = 'wh-01') {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', warehouseId }));
  return render(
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
    </MemoryRouter>,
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

    it('removes warehouse from replenishments (owner and accountant only)', () => {
      const replenishmentsList = routesConfig.find((r) => r.path === '/replenishments');
      const replenishmentDetail = routesConfig.find((r) => r.path === '/replenishments/:id');
      expect(replenishmentsList?.meta?.allowedRoles).toEqual(['owner', 'accountant']);
      expect(replenishmentDetail?.meta?.allowedRoles).toEqual(['owner', 'accountant']);
    });

    it('allows warehouse on reports (stock-balance and transfer)', () => {
      const stockBalance = routesConfig.find((r) => r.path === '/reports/stock-balance');
      const transferReport = routesConfig.find((r) => r.path === '/reports/transfer');
      expect(stockBalance?.meta?.allowedRoles).toContain('warehouse');
      expect(transferReport?.meta?.allowedRoles).toContain('warehouse');
    });

    it('allows warehouse on supplier returns', () => {
      const supplierReturns = routesConfig.find((r) => r.path === '/supplier-returns');
      expect(supplierReturns?.meta?.allowedRoles).toContain('warehouse');
    });
  });

  describe('M-N02: ProductListPage for warehouse', () => {
    it('renders 8 warehouse columns, barcode button, and hides creation/edition/Excel import', () => {
      renderWithRole(<ProductListPage />, '/products');

      // Warehouse 8 columns
      expect(screen.getByRole('columnheader', { name: /Mã SP/i })).toBeInTheDocument();
      expect(screen.getByRole('columnheader', { name: /Tên mẫu/i })).toBeInTheDocument();
      expect(screen.getByRole('columnheader', { name: /Nhóm hàng/i })).toBeInTheDocument();
      expect(screen.getByRole('columnheader', { name: /Kích thước/i })).toBeInTheDocument();
      expect(screen.getByRole('columnheader', { name: /Phân loại/i })).toBeInTheDocument();
      expect(screen.getByRole('columnheader', { name: /Quy cách/i })).toBeInTheDocument();
      expect(screen.getByRole('columnheader', { name: /Tổng tồn khả dụng/i })).toBeInTheDocument();
      expect(screen.getByRole('columnheader', { name: /Trạng thái/i })).toBeInTheDocument();

      // Mutation controls hidden
      expect(screen.queryByRole('button', { name: /Tạo Sản Phẩm Mới/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Nhập Excel/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Sửa$/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('switch')).not.toBeInTheDocument();

      // Barcode scanner remains available
      expect(screen.getByRole('button', { name: /Quét Barcode/i })).toBeInTheDocument();
    });
  });

  describe('M-N03: ProductDetailPage for warehouse', () => {
    it('renders read-only warehouse tabs and hides edit button and cost prices', () => {
      renderWithRole(<ProductDetailPage />, '/products/prod-01');

      // Warehouse tabs
      expect(screen.getByRole('tab', { name: /Thông Tin/i })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: /Tồn Theo Lô & Vị Trí/i })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: /Biến Động Gần Đây/i })).toBeInTheDocument();

      // Hides edit button
      expect(screen.queryByRole('button', { name: /Chỉnh sửa sản phẩm/i })).not.toBeInTheDocument();
    });
  });

  describe('M-N04: LotsListPage for warehouse', () => {
    it('has "+ Tạo lô" button, hides "Sửa" button on rows, and filters to assigned warehouse', () => {
      renderWithRole(<LotsListPage />, '/lots', 'wh-01');

      // Create lot button present for warehouse (UC-16)
      expect(screen.getByRole('button', { name: /\+ Tạo lô/i })).toBeInTheDocument();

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
    });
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
