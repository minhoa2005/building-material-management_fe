import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReceiptsListPage } from './ReceiptsListPage';
import { goodsReceiptStore } from '@features/receipts/goodsReceiptStore';

const LocationProbe = () => {
  const location = useLocation();
  return <div data-testid="probe-location">{location.pathname}</div>;
};

function renderPage(role = 'warehouse', warehouseId = 'wh-01') {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({
      role,
      name: role === 'warehouse' ? 'Nguyễn Văn Hùng' : role === 'accountant' ? 'Trần Kế Toán' : 'Chủ Cửa Hàng',
      warehouseId: role === 'warehouse' ? warehouseId : undefined,
    }),
  );
  window.dispatchEvent(new Event('storage'));

  return render(
    <MemoryRouter initialEntries={['/receipts']}>
      <Routes>
        <Route path="/receipts" element={<ReceiptsListPage />} />
        <Route path="/receipts/:id" element={<LocationProbe />} />
        <Route path="/purchase-orders/:id" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ReceiptsListPage (M-N09 & M-K12 · Danh Sách Phiếu Nhập Kho)', () => {
  beforeEach(() => {
    localStorage.clear();
    goodsReceiptStore.resetReceipts();
    vi.clearAllMocks();
  });

  afterEach(cleanup);

  it('renders header, role tag, 4 KPI cards, and table for warehouse role', async () => {
    renderPage('warehouse', 'wh-01');

    // Title and warehouse tag
    expect(screen.getByText('Danh Sách Phiếu Nhập Kho')).toBeInTheDocument();
    expect(screen.getByText(/Kho phụ trách: Kho Hà Nội/i)).toBeInTheDocument();

    // 4 KPI cards
    expect(screen.getByText('Tổng phiếu nhập')).toBeInTheDocument();
    expect(screen.getAllByText('Đang kiểm hàng').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Chờ xử lý chênh lệch').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Đã hoàn tất').length).toBeGreaterThan(0);

    // Receipts table
    expect(await screen.findByText('PN-2026-0088')).toBeInTheDocument();
    expect(screen.getAllByText('PO-2026-0082').length).toBeGreaterThan(0);

    // Warehouse has action column with "Chi tiết"
    const detailButtons = screen.getAllByRole('button', { name: /chi tiết/i });
    expect(detailButtons.length).toBeGreaterThan(0);
  });

  it('provides read-only view without action column for accountant role (M-K12)', async () => {
    renderPage('accountant');

    // Title and accountant tag
    expect(screen.getByText('Danh Sách Phiếu Nhập Kho')).toBeInTheDocument();
    expect(screen.getByText('Chế độ đối soát Kế toán (M-K12)')).toBeInTheDocument();

    // Table is present
    expect(await screen.findByText('PN-2026-0088')).toBeInTheDocument();

    // Action column buttons are hidden for accountant
    expect(screen.queryByRole('button', { name: /kiểm hàng/i })).not.toBeInTheDocument();
  });

  it('filters receipts by quick status tab', async () => {
    const user = userEvent.setup();
    renderPage('warehouse', 'wh-01');

    await screen.findByText('PN-2026-0088');

    // Click on "Nháp" tab
    const draftTab = screen.getByRole('tab', { name: /nháp/i });
    await user.click(draftTab);

    // Draft receipt should be present
    expect(await screen.findByText('PN-2026-0090')).toBeInTheDocument();
    // Inspecting receipt should be filtered out
    expect(screen.queryByText('PN-2026-0088')).not.toBeInTheDocument();
  });

  it('navigates to receipt detail page on row click', async () => {
    const user = userEvent.setup();
    renderPage('warehouse', 'wh-01');

    const receiptCode = await screen.findByText('PN-2026-0088');
    await user.click(receiptCode);

    expect(screen.getByTestId('probe-location')).toHaveTextContent('/receipts/rec-01');
  });

  it('exports CSV file when clicking "Xuất Excel"', async () => {
    const user = userEvent.setup();
    renderPage('warehouse', 'wh-01');

    await screen.findByText('PN-2026-0088');

    const exportBtn = screen.getByRole('button', { name: /xuất excel/i });
    expect(exportBtn).toBeInTheDocument();

    // Mock createObjectURL & revokeObjectURL
    const createObjectURLMock = vi.fn().mockReturnValue('blob:mock-url');
    const revokeObjectURLMock = vi.fn();
    window.URL.createObjectURL = createObjectURLMock;
    window.URL.revokeObjectURL = revokeObjectURLMock;

    await user.click(exportBtn);

    expect(createObjectURLMock).toHaveBeenCalled();
  });
});

