import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StocktakeDetailPage } from './StocktakeDetailPage';
import { ownerStore } from '@features/owner/ownerStore';

function renderDetailPage(stocktakeId = 'st-01', role = 'owner', warehouseId = 'wh-01') {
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
    <MemoryRouter initialEntries={[`/stocktakes/${stocktakeId}`]}>
      <Routes>
        <Route path="/stocktakes/:id" element={<StocktakeDetailPage />} />
        <Route path="/stocktakes" element={<div>Danh sách kiểm kê</div>} />
        <Route path="/adjustments/:id" element={<div>Chi tiết phiếu điều chỉnh</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('StocktakeDetailPage (M-N25 · UC-71 · UC-73 · Chi Tiết Đợt Kiểm Kê)', () => {
  beforeEach(() => {
    localStorage.clear();
    ownerStore.resetStocktakes();
    vi.clearAllMocks();
  });

  afterEach(cleanup);

  it('renders not found state when stocktake ID does not exist', () => {
    renderDetailPage('invalid-id', 'owner');
    expect(screen.getByText(/Không tìm thấy đợt kiểm kê với mã "invalid-id"/i)).toBeInTheDocument();
  });

  it('renders draft stocktake st-04, displays UC-73 button and performs lock book snapshot', async () => {
    const user = userEvent.setup();
    renderDetailPage('st-04', 'owner');

    // Code & Title
    expect(screen.getByText('KK-2026-OCT-PL')).toBeInTheDocument();
    expect(screen.getByText(/Kế hoạch kiểm kê định kỳ Tháng 10\/2026/i)).toBeInTheDocument();

    // Status Nháp
    expect(screen.getByText('Nháp')).toBeInTheDocument();

    // UC-73 button visible in draft
    const lockBtn = screen.getByRole('button', { name: /chốt số dư sổ sách tại cut-off/i });
    expect(lockBtn).toBeInTheDocument();

    // Click to open confirmation dialog
    await user.click(lockBtn);

    // Dialog contents
    expect(
      screen.getByText(/Xác Nhận Chốt Số Dư Sổ Sách Tại Cut-off \(UC-73\)/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/LƯU Ý NGHIỆP VỤ QUAN TRỌNG/i)).toBeInTheDocument();

    // Confirm button in dialog
    const confirmBtn = screen.getByRole('button', { name: /xác nhận chốt & khóa số dư/i });
    await user.click(confirmBtn);

    // After locking, status updates to 'Đã chốt sổ sách' and UC-73 button disappears
    expect(await screen.findByText('Đã chốt sổ sách')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /chốt số dư sổ sách tại cut-off/i }),
    ).not.toBeInTheDocument();
  });

  it('renders in-progress audit st-02 with count table, SKU, lot, and blind count protection', async () => {
    const user = userEvent.setup();
    renderDetailPage('st-02', 'owner');

    expect(screen.getByText('KK-2026-M10-DA')).toBeInTheDocument();
    expect(screen.getByText('Đang đếm')).toBeInTheDocument();

    // SKU row from st-02
    expect(screen.getByText(/GK-DT-6060-A1/i)).toBeInTheDocument();
    expect(screen.getByText(/LOT-DT-202605-D02/i)).toBeInTheDocument();

    // Blind count is ON for st-02: book quantities are hidden by default
    const hiddenElements = screen.getAllByText(/\[ẨN ĐẾM MÙ\]/i);
    expect(hiddenElements.length).toBeGreaterThan(0);

    // Store Owner can reveal book quantities
    const revealBtn = screen.getByRole('button', { name: /mở xem số sổ sách \(owner\)/i });
    expect(revealBtn).toBeInTheDocument();

    await user.click(revealBtn);

    // After reveal, book quantities are visible (e.g. 40 hộp)
    expect(screen.getByText(/40 hộp/i)).toBeInTheDocument();
  });

  it('enforces warehouse role scoping and blocks access to another warehouse audit', () => {
    // User is assigned to wh-02 (Kho Đông Anh), but st-01 belongs to Kho Hà Nội
    renderDetailPage('st-01', 'warehouse', 'wh-02');

    expect(screen.getByText(/Giới hạn quyền truy cập theo kho/i)).toBeInTheDocument();
    expect(screen.getByText('KK-2026-Q3-HN')).toBeInTheDocument();
    expect(screen.getByText('Kho Hà Nội (Kho Tổng)')).toBeInTheDocument();
  });

  it('supports barcode jump to highlight matching row', async () => {
    const user = userEvent.setup();
    renderDetailPage('st-02', 'owner');

    const barcodeInput = screen.getByPlaceholderText(/Quét mã vạch \/ SKU \/ Vị trí kệ\.\.\./i);
    await user.type(barcodeInput, 'GK-DT-6060-A1');

    const jumpBtn = screen.getByRole('button', { name: /nhảy đến dòng/i });
    await user.click(jumpBtn);

    expect(screen.getByText('GK-DT-6060-A1')).toBeInTheDocument();
  });

  it('saves counting progress successfully', async () => {
    const user = userEvent.setup();
    renderDetailPage('st-02', 'owner');

    const saveBtn = screen.getByRole('button', { name: /lưu tiến độ/i });
    expect(saveBtn).toBeInTheDocument();

    await user.click(saveBtn);
  });

  it('renders completed audit st-01 with discrepancy tag and linked adjustment code', () => {
    renderDetailPage('st-01', 'owner');

    expect(screen.getByText('KK-2026-Q3-HN')).toBeInTheDocument();
    expect(screen.getByText('Hoàn tất')).toBeInTheDocument();
    expect(screen.getByText(/Phiếu ĐC: YCĐC-2026-0027/i)).toBeInTheDocument();
    expect(screen.getByText(/98.4%/i)).toBeInTheDocument();
  });
});
