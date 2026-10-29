import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CustomerReturnsListPage } from './CustomerReturnsListPage';
import { customerReturnStore } from '@features/customer-returns/customerReturnStore';

function renderComponent(role = 'sales') {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({
      role,
      name: 'Trần Thị Thu Trang (Sales)',
      warehouseId: 'wh-01',
    }),
  );
  return render(
    <MemoryRouter initialEntries={['/returns']}>
      <Routes>
        <Route path='/returns' element={<CustomerReturnsListPage />} />
        <Route path='/returns/create' element={<div>Trang Tạo Phiếu Trả</div>} />
        <Route path='/returns/:id' element={<div>Trang Chi Tiết Phiếu Trả</div>} />
        <Route path='/issue-requests/:id' element={<div>Trang Chi Tiết YCXK</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('CustomerReturnsListPage (M-S09 · M-K15 · M-N35 · UC-90)', () => {
  beforeEach(() => {
    customerReturnStore.resetToDefaults();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders header, breadcrumbs, and KPI cards', () => {
    renderComponent('sales');

    // Header Title & Breadcrumb
    expect(screen.getAllByText('Hàng Khách Trả').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('M-S09')).toBeInTheDocument();

    // KPI cards
    expect(screen.getByText('Tổng số phiếu')).toBeInTheDocument();
    expect(screen.getAllByText('Chờ kho xác nhận').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Đã nhận lại').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Từ chối nhận').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Tổng giá trị hàng trả')).toBeInTheDocument();
  });

  it('shows "+ Ghi nhận hàng trả" button for sales staff', () => {
    renderComponent('sales');

    const createBtn = screen.getByRole('button', {
      name: /\+ Ghi nhận hàng trả/i,
    });
    expect(createBtn).toBeInTheDocument();
  });

  it('does not show "+ Ghi nhận hàng trả" button for accountant or warehouse staff', () => {
    renderComponent('accountant');

    expect(
      screen.queryByRole('button', { name: /\+ Ghi nhận hàng trả/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('M-K15')).toBeInTheDocument();
  });

  it('displays return rows and source issue request links', () => {
    renderComponent('owner');

    // Return codes
    expect(screen.getByText('PTH-2026-0001')).toBeInTheDocument();
    expect(screen.getByText('PTH-2026-0002')).toBeInTheDocument();

    // Customer name
    expect(
      screen.getByText('Anh Trần Hữu Tuấn (Biệt thự Ciputra)'),
    ).toBeInTheDocument();

    // Source issue request link
    expect(screen.getByText('YCXK-2026-0122')).toBeInTheDocument();
  });

  it('filters returns when searching via SearchFilterInput', () => {
    renderComponent('owner');

    const searchInput = screen.getByPlaceholderText(
      /Tìm theo mã phiếu, khách hàng, SĐT, mã YCXK.../i,
    );

    fireEvent.change(searchInput, { target: { value: 'Mai Hoa' } });

    // Mai Hoa (ret-02) is shown, Tuấn (ret-01) is filtered out
    expect(screen.getByText('PTH-2026-0002')).toBeInTheDocument();
    expect(screen.queryByText('PTH-2026-0001')).not.toBeInTheDocument();
  });

  it('switches tabs and filters by status', () => {
    renderComponent('owner');

    // Click "Chờ kho xác nhận" tab
    const pendingTabs = screen.getAllByText('Chờ kho xác nhận');
    // First is KPI, second is filter tab
    fireEvent.click(pendingTabs[1]);

    expect(screen.getByText('PTH-2026-0002')).toBeInTheDocument();
    expect(screen.queryByText('PTH-2026-0001')).not.toBeInTheDocument();
  });

  it('opens advanced search drawer and resets filters', () => {
    renderComponent('sales');

    const filterButton = screen.getByLabelText('Tìm kiếm nâng cao');
    fireEvent.click(filterButton);

    expect(screen.getByText('Bộ Lọc Nâng Cao Hàng Khách Trả')).toBeInTheDocument();

    // Click "Đặt lại"
    const resetBtn = screen.getByRole('button', { name: /Đặt lại/i });
    fireEvent.click(resetBtn);

    // Click "Áp dụng"
    const applyBtn = screen.getByRole('button', { name: /Áp dụng/i });
    fireEvent.click(applyBtn);

    // Verify page content remains stable and table is shown
    expect(screen.getByText('M-S09')).toBeInTheDocument();
  });

  it('exports CSV file without errors', () => {
    renderComponent('owner');

    const exportBtn = screen.getByRole('button', { name: /Xuất CSV/i });
    expect(exportBtn).toBeInTheDocument();

    const createObjectURLMock = vi.fn().mockReturnValue('blob:mock-url');
    globalThis.URL.createObjectURL = createObjectURLMock;
    globalThis.URL.revokeObjectURL = vi.fn();

    fireEvent.click(exportBtn);

    expect(createObjectURLMock).toHaveBeenCalled();
  });
});

