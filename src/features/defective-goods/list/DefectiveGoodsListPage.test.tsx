import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DefectiveGoodsListPage } from './DefectiveGoodsListPage';
import { defectiveGoodStore } from '@features/defective-goods/defectiveGoodStore';

const LocationProbe: React.FC = () => {
  const location = useLocation();
  return <div data-testid="probe-pathname">{location.pathname}</div>;
};

function renderComponent(role = 'owner', warehouseId = 'wh-01') {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({
      role,
      name: role === 'warehouse' ? 'Nguyễn Văn Hùng (Thủ Kho)' : 'Chủ Cửa Hàng (Admin)',
      warehouseId,
    }),
  );
  return render(
    <MemoryRouter initialEntries={['/defective-goods']}>
      <Routes>
        <Route path="/defective-goods" element={<DefectiveGoodsListPage />} />
        <Route path="/defective-goods/:id" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('DefectiveGoodsListPage (M-N11 · UC-51)', () => {
  beforeEach(() => {
    localStorage.clear();
    defectiveGoodStore.resetDefectiveGoods();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders header, badges, KPI summary cards and table for owner', () => {
    renderComponent('owner');

    // 1. Header & Badge
    expect(
      screen.getByText('Danh Sách Hàng Lỗi & Khuyết Tật Gạch'),
    ).toBeInTheDocument();
    expect(screen.getByText(/M-N11 • UC-51/i)).toBeInTheDocument();

    // 2. Action buttons
    expect(screen.getByRole('button', { name: /Xuất Excel \/ CSV/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Làm mới/i })).toBeInTheDocument();

    // 3. KPI Summary cards
    expect(screen.getByText(/Tổng Số Lượng Lỗi/i)).toBeInTheDocument();
    expect(screen.getByText(/Tổn Thất Ước Tính/i)).toBeInTheDocument();
    expect(screen.getByText(/Số Vụ Chưa Xử Lý/i)).toBeInTheDocument();
    expect(screen.getByText(/Đã Xử Lý Xong/i)).toBeInTheDocument();

    // 4. Table headers
    expect(screen.getAllByText('Hồ Sơ & Thời Gian').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Sản Phẩm & Lô').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Kho / Vị Trí Lưu').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Số Lượng Lỗi').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Dạng Lỗi & Mức Độ').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Nguồn & Chứng Từ').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Xử Lý & Trạng Thái').length).toBeGreaterThanOrEqual(1);

    // 5. Default rows presence
    expect(screen.getAllByText('HL-2026-0042').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('HL-2026-0038')).toBeInTheDocument();
  });

  it('scopes data to assigned warehouse for warehouse staff', () => {
    // wh-01 is Kho Hà Nội (Kho Tổng)
    renderComponent('warehouse', 'wh-01');

    // Header displays assigned warehouse tag
    expect(screen.getByText(/Khu vực: Kho Hà Nội/i)).toBeInTheDocument();

    // Items from Kho Hà Nội should exist
    expect(screen.getAllByText('HL-2026-0042').length).toBeGreaterThanOrEqual(1);

    // Items from Kho Đông Anh (wh-02) should NOT be in the table
    expect(screen.queryByText('HL-2026-0038')).not.toBeInTheDocument();
  });

  it('filters by status when clicking status tabs', () => {
    renderComponent('owner');

    // Default shows all items
    expect(screen.getAllByText('HL-2026-0042').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('HL-2026-0029')).toBeInTheDocument(); // resolved item

    // Click "Đã giải quyết" tab
    const resolvedTab = screen.getByRole('button', { name: /Đã giải quyết/i });
    fireEvent.click(resolvedTab);

    // Resolved item should still be shown
    expect(screen.getByText('HL-2026-0029')).toBeInTheDocument();

    // Pending item should NOT be shown
    expect(screen.queryByText('HL-2026-0042')).not.toBeInTheDocument();
  });

  it('filters items when typing in the search filter input', () => {
    renderComponent('owner');

    const searchInput = screen.getByPlaceholderText(
      /Tìm mã biên bản, SKU, lô, vị trí, chứng từ.../i,
    );

    // Search for Taicera product SKU
    fireEvent.change(searchInput, { target: { value: 'GK-TAI-3060' } });

    // Taicera records should be displayed
    expect(screen.getByText('HL-2026-0029')).toBeInTheDocument();
    expect(screen.getAllByText('GK-TAI-3060-A1').length).toBeGreaterThanOrEqual(1);

    // Prime record should not be displayed
    expect(screen.queryByText('HL-2026-0042')).not.toBeInTheDocument();
  });

  it('opens advanced search drawer and resets filters', () => {
    renderComponent('owner');

    // Click filter slider icon in SearchFilterInput
    const filterBtn = screen.getByLabelText('Tìm kiếm nâng cao');
    fireEvent.click(filterBtn);

    // Drawer should open
    expect(screen.getByText('Bộ Lọc Nâng Cao Hàng Lỗi')).toBeInTheDocument();

    // Click "Đặt lại"
    const resetBtn = screen.getByRole('button', { name: /Đặt lại/i });
    fireEvent.click(resetBtn);

    // Apply button
    const applyBtn = screen.getByRole('button', { name: /Áp dụng/i });
    fireEvent.click(applyBtn);

    // Verify page content remains stable and table is shown
    expect(screen.getByText(/M-N11 • UC-51/i)).toBeInTheDocument();
  });

  it('navigates to detail page when clicking on a table row', () => {
    renderComponent('owner');

    // Click row with HL-2026-0042
    const codeElements = screen.getAllByText('HL-2026-0042');
    fireEvent.click(codeElements[0]);

    // Should navigate to /defective-goods/:id
    expect(screen.getByTestId('probe-pathname')).toHaveTextContent(
      /^\/defective-goods\/(dg-01|dg-042)$/,
    );
  });

  it('shows empty state when no items match search and allows clearing filters', () => {
    renderComponent('owner');

    const searchInput = screen.getByPlaceholderText(
      /Tìm mã biên bản, SKU, lô, vị trí, chứng từ.../i,
    );

    // Type non-existent query
    fireEvent.change(searchInput, { target: { value: 'NOT_FOUND_QUERY_XYZ' } });

    // Empty state should appear
    expect(
      screen.getByText('Không tìm thấy hồ sơ hàng lỗi nào'),
    ).toBeInTheDocument();

    // Click "Xoá bộ lọc và xem tất cả"
    const clearBtn = screen.getByRole('button', {
      name: /Xoá bộ lọc và xem tất cả/i,
    });
    fireEvent.click(clearBtn);

    // Search input should be cleared and items reappeared
    expect(screen.getAllByText('HL-2026-0042').length).toBeGreaterThanOrEqual(1);
  });
});

