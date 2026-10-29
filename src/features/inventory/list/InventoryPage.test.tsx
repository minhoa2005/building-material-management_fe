import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { defectiveGoodStore } from '@features/defective-goods/defectiveGoodStore';
import { inventoryStore } from '@features/inventory/inventoryStore';
import { movementStore } from '@features/inventory/movementStore';
import { InventoryPage } from './InventoryPage';

const LocationProbe: React.FC = () => {
  const location = useLocation();
  return (
    <div>
      <span data-testid="probe-pathname">{location.pathname}</span>
    </div>
  );
};

function renderInventoryPage(role = 'owner', warehouseId = 'wh-01') {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({
      role,
      name:
        role === 'warehouse'
          ? 'Nguyễn Văn Hùng (Thủ Kho)'
          : role === 'accountant'
            ? 'Trần Thị Thu (Kế Toán Kho)'
            : role === 'sales'
              ? 'Lê Hoàng Nam (Nhân Viên Bán Hàng)'
              : 'Chủ Cửa Hàng',
      warehouseId,
    }),
  );

  return render(
    <MemoryRouter initialEntries={['/inventory']}>
      <Routes>
        <Route path="/inventory" element={<InventoryPage />} />
        <Route path="/location-moves" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('InventoryPage (M-N15 · M-N16 · UC-49 · M-K14 · M-S04)', () => {
  beforeEach(() => {
    localStorage.clear();
    inventoryStore.resetBalances();
    movementStore.resetMovements();
    defectiveGoodStore.resetDefectiveGoods();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders page header, KPI strip, filter bar and default balances list for owner', () => {
    renderInventoryPage('owner');

    // 1. Header
    expect(screen.getByText('Tồn Kho Theo Lô / Vị Trí')).toBeInTheDocument();
    expect(
      screen.getByText(/Quản trị toàn diện tồn kho theo lô, vị trí/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Xuất Excel/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Làm mới/i })).toBeInTheDocument();

    // 2. KPI cards
    expect(screen.getByText(/Tổng số lượng tồn/i)).toBeInTheDocument();
    expect(screen.getByText(/Tồn kho khả dụng/i)).toBeInTheDocument();
    expect(screen.getByText(/Đang giữ chỗ/i)).toBeInTheDocument();
    expect(screen.getByText(/Tổng giá trị tồn kho/i)).toBeInTheDocument();

    // 3. Table content: check products & lots exist
    expect(screen.getAllByText(/GK-PRI-8080-A1/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/LOT-PR-202604-A01/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/K1-A-01-05/i).length).toBeGreaterThanOrEqual(1);
  });

  it('filters to assigned warehouse for warehouse staff and shows warehouse badge', () => {
    renderInventoryPage('warehouse', 'wh-01');

    // Header badge
    expect(screen.getByText(/Khu vực: Kho Hà Nội \(Kho Tổng\)/i)).toBeInTheDocument();

    // Warehouse user sees 4th KPI card as Pending & Damaged
    expect(screen.getByText(/Chờ xử lý & Hư hỏng/i)).toBeInTheDocument();

    // Actions exist for warehouse: Chuyển trạng thái, Chuyển vị trí
    expect(screen.getAllByText('Chuyển trạng thái').length).toBeGreaterThanOrEqual(1);
  });

  it('displays accountant financial columns and total stock value in footer', () => {
    renderInventoryPage('accountant');

    // Subtitle indicates accountant role (M-K14)
    expect(
      screen.getByText(/Theo dõi số lượng, tuổi kho, giá vốn và tổng giá trị/i),
    ).toBeInTheDocument();

    // Table header should contain Giá vốn & Giá trị tồn
    expect(screen.getAllByText(/Giá vốn/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Giá trị tồn/i).length).toBeGreaterThanOrEqual(1);

    // Footer has total stock value summary
    expect(screen.getByText(/Tổng giá trị tài sản tồn kho:/i)).toBeInTheDocument();
  });

  it('restricts sales staff to available and reserved only, hiding pending/damaged and costs', () => {
    renderInventoryPage('sales');

    // Subtitle indicates sales role (M-S04)
    expect(
      screen.getByText(/Tra cứu khả dụng tồn kho theo lô, tone màu, cỡ gạch/i),
    ).toBeInTheDocument();

    // Status tabs for sales do NOT contain "Chờ xử lý" or "Hư hỏng"
    expect(screen.queryByRole('button', { name: 'Chờ xử lý' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hư hỏng' })).not.toBeInTheDocument();

    // Location code column should not be rendered for sales
    expect(screen.queryByText(/Vị trí lưu kho/i)).not.toBeInTheDocument();

    // Cost and total value headers should NOT be rendered for sales
    expect(screen.queryByText(/Giá vốn/i)).not.toBeInTheDocument();

    // Quarantined lots (bal-04 LOT-VC-202603-Q01) must NOT appear for sales
    expect(screen.queryByText('LOT-VC-202603-Q01')).not.toBeInTheDocument();
  });

  it('filters balances by quick status tabs (Khả dụng / Giữ chỗ / Chờ xử lý / Hư hỏng)', () => {
    renderInventoryPage('owner');

    // Click "Giữ chỗ" tab
    const reservedTab = screen.getByRole('button', { name: 'Giữ chỗ' });
    fireEvent.click(reservedTab);

    // Reserved lot bal-02 LOT-PR-202604-A01 should appear
    expect(screen.getAllByText('LOT-PR-202604-A01').length).toBeGreaterThanOrEqual(1);

    // Click "Hư hỏng" tab
    const damagedTab = screen.getByRole('button', { name: 'Hư hỏng' });
    fireEvent.click(damagedTab);

    // Damaged lot bal-03 LOT-PR-202604-A01 should appear
    expect(screen.getAllByText('Hư hỏng').length).toBeGreaterThanOrEqual(1);
  });

  it('opens M-N16 balance detail drawer and displays 20 latest movements', async () => {
    renderInventoryPage('owner');

    // Click "Chi tiết" button on first row
    const detailButtons = screen.getAllByRole('button', { name: /Chi tiết/i });
    fireEvent.click(detailButtons[0]);

    // Drawer should open with title
    await waitFor(() => {
      expect(screen.getByText(/Chi tiết tồn kho: GK-PRI-8080-A1/i)).toBeInTheDocument();
    });

    expect(screen.getByText(/Thông tin sản phẩm & Quy cách/i)).toBeInTheDocument();
    expect(screen.getByText(/Kho lưu trữ & Số dư tồn kho/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Lịch sử 20 giao dịch biến động gần nhất/i),
    ).toBeInTheDocument();
  });

  it('performs UC-49 change stock status to damaged and writes defective good record', async () => {
    renderInventoryPage('warehouse');

    // Find "Chuyển trạng thái" button
    const changeStatusBtns = screen.getAllByRole('button', { name: 'Chuyển trạng thái' });
    fireEvent.click(changeStatusBtns[0]);

    // UC-49 Modal opens
    await waitFor(() => {
      expect(screen.getByText(/Chuyển trạng thái tồn kho \(UC-49\)/i)).toBeInTheDocument();
    });

    // Select target status: "Hư hỏng"
    const targetStatusSelect = screen.getByRole('combobox', { name: /Chọn trạng thái đích/i });
    fireEvent.mouseDown(targetStatusSelect);

    const damagedOption = await screen.findByText('Hư hỏng (Bể vỡ / Lỗi ngoại quan)');
    fireEvent.click(damagedOption);

    // Enter note
    const noteInput = screen.getByPlaceholderText(/Nhập chi tiết biên bản kiểm tra/i);
    fireEvent.change(noteInput, {
      target: { value: 'Bị rơi vỡ 2 hộp trong quá trình sắp xếp pallet kệ cao.' },
    });

    // Submit confirm
    const confirmBtn = screen.getByRole('button', { name: /Xác nhận chuyển/i });
    fireEvent.click(confirmBtn);

    // Modal closes
    await waitFor(() => {
      expect(
        screen.queryByText(/Chuyển trạng thái tồn kho \(UC-49\)/i),
      ).not.toBeInTheDocument();
    });

    // Verify defectiveGoodStore has a new defective item
    const defectives = defectiveGoodStore.getDefectiveGoods();
    expect(defectives.length).toBeGreaterThan(0);
    const lastDefective = defectives[0];
    expect(lastDefective.description).toContain('Bị rơi vỡ 2 hộp');
  });

  it('navigates to /location-moves when clicking Chuyển vị trí', async () => {
    renderInventoryPage('warehouse');

    // Find "Chuyển vị trí" button on an available row
    const moveButtons = screen.getAllByRole('button', { name: 'Chuyển vị trí' });
    fireEvent.click(moveButtons[0]);

    await waitFor(() => {
      expect(screen.getByTestId('probe-pathname')).toHaveTextContent('/location-moves');
    });
  });
});

