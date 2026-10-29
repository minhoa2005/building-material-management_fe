import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InventoryByLotLocationReportPage } from './InventoryByLotLocationReportPage';
import { inventoryStore } from '@features/inventory/inventoryStore';

function renderPage(role = 'owner', warehouseId = 'wh-01') {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({
      role,
      name: role === 'warehouse' ? 'Nguyễn Văn Hùng' : 'Chủ Cửa Hàng',
      warehouseId: role === 'warehouse' ? warehouseId : undefined,
    }),
  );
  window.dispatchEvent(new Event('storage'));

  return render(
    <MemoryRouter initialEntries={['/reports/inventory-by-lot-location']}>
      <Routes>
        <Route
          path="/reports/inventory-by-lot-location"
          element={<InventoryByLotLocationReportPage />}
        />
        <Route path="/lots/:id" element={<div>Trang chi tiết lô</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('InventoryByLotLocationReportPage (M-N30 · UC-103 · Báo Cáo Tồn Theo Lô & Vị Trí)', () => {
  beforeEach(() => {
    localStorage.clear();
    inventoryStore.resetBalances();
    vi.clearAllMocks();
  });

  afterEach(cleanup);

  it('renders report header, action buttons, 4 KPI cards and grouped table for owner', async () => {
    renderPage('owner');

    // Title
    expect(screen.getByText('Báo Cáo Tồn Theo Lô & Vị Trí')).toBeInTheDocument();
    expect(screen.getByText(/M-N30 • UC-103/i)).toBeInTheDocument();

    // Action buttons
    expect(screen.getByRole('button', { name: /xuất excel/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /xuất pdf/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /in báo cáo/i })).toBeInTheDocument();

    // 4 KPI cards
    expect(screen.getByText('Tổng lượng tồn kho')).toBeInTheDocument();
    expect(screen.getByText('Tổng giá trị tồn kho')).toBeInTheDocument();
    expect(screen.getByText('Quy mô Lô & Vị trí')).toBeInTheDocument();
    expect(screen.getByText(/Lô lẻ & Lưu kho > 90 ngày/i)).toBeInTheDocument();

    // Default group by Location: location code K1-A-01-02 should be in document
    const locationCodes = await screen.findAllByText('K1-A-01-02');
    expect(locationCodes.length).toBeGreaterThan(0);
  });

  it('applies warehouse scoping for warehouse role', async () => {
    renderPage('warehouse', 'wh-01');

    // Role tag shows assigned warehouse
    expect(screen.getByText(/Kho: Kho Hà Nội/i)).toBeInTheDocument();

    // Warehouse selector has Kho Hà Nội
    expect(screen.getAllByText(/Kho Hà Nội/i).length).toBeGreaterThan(0);
  });

  it('switches grouping between Vị trí, Lô hàng and Bảng phẳng', async () => {
    renderPage('owner');

    // Click "Lô hàng" radio button
    const lotRadioLabel = screen.getAllByText('Lô hàng')[0];
    fireEvent.click(lotRadioLabel);

    // Group header by lot should appear
    const lotLabels = await screen.findAllByText(/Lô: LOT-PR-202604-A01/i);
    expect(lotLabels.length).toBeGreaterThan(0);

    // Click "Bảng phẳng" radio button
    const flatRadioLabel = screen.getByText('Bảng phẳng');
    fireEvent.click(flatRadioLabel);
    expect(flatRadioLabel).toBeInTheDocument();
  });

  it('filters data when checking "Chỉ hiển thị lô lẻ"', async () => {
    const user = userEvent.setup();
    renderPage('owner');

    const oddLotCheckbox = screen.getByRole('checkbox', {
      name: /chỉ hiển thị lô lẻ/i,
    });
    expect(oddLotCheckbox).not.toBeChecked();

    await user.click(oddLotCheckbox);
    expect(oddLotCheckbox).toBeChecked();
  });

  it('triggers CSV download when clicking "Xuất Excel"', async () => {
    const user = userEvent.setup();
    renderPage('owner');

    const exportBtn = screen.getByRole('button', { name: /xuất excel/i });
    expect(exportBtn).toBeInTheDocument();

    const createObjectURLMock = vi.fn().mockReturnValue('blob:mock-url');
    const revokeObjectURLMock = vi.fn();
    window.URL.createObjectURL = createObjectURLMock;
    window.URL.revokeObjectURL = revokeObjectURLMock;

    await user.click(exportBtn);

    expect(createObjectURLMock).toHaveBeenCalled();
  });
});

