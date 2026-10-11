import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StocktakeAdjustmentReportPage } from './StocktakeAdjustmentReportPage';
import { ownerStore } from '@features/owner/ownerStore';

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
    <MemoryRouter initialEntries={['/reports/stocktake-adjustment']}>
      <Routes>
        <Route
          path="/reports/stocktake-adjustment"
          element={<StocktakeAdjustmentReportPage />}
        />
        <Route path="/stocktakes/:id" element={<div>Trang chi tiết đợt kiểm kê</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('StocktakeAdjustmentReportPage (M-N32 · UC-106 · Báo Cáo Kiểm Kê & Điều Chỉnh)', () => {
  beforeEach(() => {
    localStorage.clear();
    ownerStore.resetStocktakes();
    vi.clearAllMocks();
  });

  afterEach(cleanup);

  it('renders report header, action buttons, 4 KPI cards and stocktake rows for owner', async () => {
    renderPage('owner');

    // Title
    expect(screen.getByText('Báo Cáo Kiểm Kê & Điều Chỉnh')).toBeInTheDocument();
    expect(screen.getByText(/M-N32 • UC-106/i)).toBeInTheDocument();

    // Action buttons
    expect(screen.getByRole('button', { name: /xuất excel/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /xuất pdf/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /in báo cáo/i })).toBeInTheDocument();

    // 4 KPI cards
    expect(screen.getByText('Tổng đợt kiểm kê')).toBeInTheDocument();
    expect(screen.getByText('Tỉ lệ chính xác bình quân')).toBeInTheDocument();
    expect(screen.getByText('Số dòng phát hiện lệch')).toBeInTheDocument();
    expect(screen.getByText('Chênh lệch giá trị ròng')).toBeInTheDocument();

    // Stocktake row KK-2026-Q3-HN
    expect(await screen.findByText('KK-2026-Q3-HN')).toBeInTheDocument();
  });

  it('applies warehouse scoping for warehouse role', async () => {
    renderPage('warehouse', 'wh-01');

    // Role tag shows assigned warehouse
    expect(screen.getByText(/Kho: Kho Hà Nội/i)).toBeInTheDocument();

    // Warehouse selector shows assigned warehouse
    expect(screen.getAllByText(/Kho Hà Nội/i).length).toBeGreaterThan(0);
  });

  it('renders accuracy rate tags correctly', async () => {
    renderPage('owner');

    // KK-2026-Q3-HN has 98.4% accuracy
    expect(await screen.findByText('98.4%')).toBeInTheDocument();
  });

  it('expands row to reveal discrepancy item details and reasons', async () => {
    const { container } = renderPage('owner');

    await screen.findByText('KK-2026-Q3-HN');

    const expandButtons = container.querySelectorAll<HTMLButtonElement>('.ant-table-row-expand-icon');
    expect(expandButtons.length).toBeGreaterThan(0);

    // Click first expand button (KK-2026-Q3-HN)
    await act(async () => {
      expandButtons[0].click();
    });

    // Verify sub-table discrepancy items are displayed
    expect(await screen.findByText(/Chi tiết 5 mặt hàng chênh lệch/i)).toBeInTheDocument();
    expect(
      screen.getAllByText(/Vỡ 2 hộp góc pallet khi xe nâng xếp chồng kệ cao/i).length,
    ).toBeGreaterThanOrEqual(2);
  });

  it('triggers CSV download when clicking "Xuất Excel"', async () => {
    const user = userEvent.setup();
    renderPage('owner');

    await screen.findByText('KK-2026-Q3-HN');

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
