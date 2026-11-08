import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { movementStore } from '@features/inventory/movementStore';
import { InventoryMovementsPage } from './InventoryMovementsPage';

const LocationProbe: React.FC = () => {
  const location = useLocation();
  return (
    <div>
      <span data-testid="probe-pathname">{location.pathname}</span>
    </div>
  );
};

function renderComponent(role = 'owner') {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({
      role,
      name: role === 'warehouse' ? 'Nguyễn Văn Hùng (Thủ Kho)' : 'Chủ Cửa Hàng',
      warehouseId: 'wh-01',
    }),
  );

  return render(
    <MemoryRouter initialEntries={['/inventory/movements']}>
      <Routes>
        <Route path="/inventory/movements" element={<InventoryMovementsPage />} />
        <Route path="/inventory/movements/:id" element={<LocationProbe />} />
        <Route path="/receipts/:id" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('InventoryMovementsPage (M-N13 · UC-107)', () => {
  beforeEach(() => {
    localStorage.clear();
    movementStore.resetMovements();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders page header, KPI strip, filter bar and default movements list', () => {
    renderComponent('owner');

    // 1. Header
    expect(screen.getByText('Lịch Sử Biến Động Tồn')).toBeInTheDocument();
    expect(
      screen.getByText(/Nhật ký theo dõi biến động nhập, xuất, chuyển vị trí/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Xuất Excel/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Làm mới/i })).toBeInTheDocument();

    // 2. KPI cards
    expect(screen.getByText(/Tổng số biến động/i)).toBeInTheDocument();
    expect(screen.getByText(/Tổng lượng nhập vào/i)).toBeInTheDocument();
    expect(screen.getByText(/Tổng lượng xuất ra/i)).toBeInTheDocument();
    expect(screen.getByText(/Biến động tài chính ròng/i)).toBeInTheDocument();

    // 3. Table content (mov-01 to mov-08)
    expect(screen.getByText('MV-2026-0128')).toBeInTheDocument();
    expect(screen.getByText('PN-2026-0088')).toBeInTheDocument();
    expect(
      screen.getAllByText('Gạch Lát Nền Prime Khắc Kim Bóng Kiếng').length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('+100 hộp').length).toBeGreaterThanOrEqual(1);
  });

  it('filters to assigned warehouse for warehouse staff and shows warehouse badge', () => {
    renderComponent('warehouse');

    // Warehouse badge in header
    expect(screen.getByText(/Khu vực: Kho Hà Nội \(Kho Tổng\)/i)).toBeInTheDocument();

    // Should only see movements from Kho Hà Nội
    expect(screen.getByText('MV-2026-0128')).toBeInTheDocument();
    expect(screen.getByText('MV-2026-0125')).toBeInTheDocument();
  });

  it('filters movements by quick doc type tab (Nhập kho / Xuất kho)', () => {
    renderComponent('owner');

    // Click "Nhập kho" tab
    const receiptTab = screen.getByRole('button', { name: 'Nhập kho' });
    fireEvent.click(receiptTab);

    // Only receipts should appear
    expect(screen.getByText('MV-2026-0128')).toBeInTheDocument();
    expect(screen.queryByText('MV-2026-0125')).not.toBeInTheDocument();

    // Click "Xuất kho" tab
    const issueTab = screen.getByRole('button', { name: 'Xuất kho' });
    fireEvent.click(issueTab);

    // Only issues should appear
    expect(screen.getByText('MV-2026-0125')).toBeInTheDocument();
    expect(screen.queryByText('MV-2026-0128')).not.toBeInTheDocument();
  });

  it('filters movements using text search input', () => {
    renderComponent('owner');

    const searchInput = screen.getByPlaceholderText(
      /Tìm theo mã biến động, chứng từ, SKU, lô, kho.../i,
    );
    fireEvent.change(searchInput, { target: { value: 'Taicera' } });

    // Should show Taicera movements (mov-05, mov-06, mov-07) and not Prime (mov-01)
    expect(
      screen.getAllByText('Gạch Ốp Tường Taicera Men Matt Xám').length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.queryByText('Gạch Lát Nền Prime Khắc Kim Bóng Kiếng'),
    ).not.toBeInTheDocument();
  });

  it('navigates to movement detail screen when row is clicked', () => {
    renderComponent('owner');

    const movementCode = screen.getByText('MV-2026-0128');
    fireEvent.click(movementCode);

    expect(screen.getByTestId('probe-pathname')).toHaveTextContent(
      '/inventory/movements/mov-01',
    );
  });

  it('navigates to source document when clicking document code', () => {
    renderComponent('owner');

    const docLinkBtn = screen.getByRole('button', { name: /PN-2026-0088/i });
    fireEvent.click(docLinkBtn);

    expect(screen.getByTestId('probe-pathname')).toHaveTextContent('/receipts/rec-01');
  });

  it('opens advanced drawer, updates filter and applies', () => {
    renderComponent('owner');

    const openDrawerBtn = screen.getByRole('button', {
      name: /Tìm kiếm nâng cao/i,
    });
    fireEvent.click(openDrawerBtn);

    expect(screen.getByText('Bộ lọc biến động nâng cao')).toBeInTheDocument();

    const skuInput = screen.getByPlaceholderText(/Ví dụ: GK-PRI-8080-A1, Prime.../i);
    fireEvent.change(skuInput, { target: { value: 'GK-PRI' } });

    const applyBtn = screen.getByRole('button', { name: /Áp dụng/i });
    fireEvent.click(applyBtn);

    expect(screen.getByText('Sản phẩm: GK-PRI')).toBeInTheDocument();
  });

  it('exports CSV file when clicking "Xuất Excel"', () => {
    const createObjectURLMock = vi.fn().mockReturnValue('blob:mock-url');
    const revokeObjectURLMock = vi.fn();
    window.URL.createObjectURL = createObjectURLMock;
    window.URL.revokeObjectURL = revokeObjectURLMock;

    renderComponent('owner');

    const exportBtn = screen.getByRole('button', { name: /Xuất Excel/i });
    fireEvent.click(exportBtn);

    expect(createObjectURLMock).toHaveBeenCalledTimes(1);
  });

  it('displays empty state and allows resetting filters', () => {
    renderComponent('owner');

    const searchInput = screen.getByPlaceholderText(
      /Tìm theo mã biến động, chứng từ, SKU, lô, kho.../i,
    );
    fireEvent.change(searchInput, { target: { value: 'NON_EXISTENT_QUERY_123' } });

    expect(screen.getByText('Không có bản ghi biến động tồn kho')).toBeInTheDocument();

    const clearBtn = screen.getByRole('button', { name: /Xóa bộ lọc để xem tất cả/i });
    fireEvent.click(clearBtn);

    expect(screen.getByText('MV-2026-0128')).toBeInTheDocument();
  });
});

