import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ReceiptDetailPage } from './ReceiptDetailPage';

function renderPage(role: string, receiptId = 'rec-01') {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({
      role,
      name: role === 'warehouse' ? 'Nguyễn Văn Hùng' : 'Trần Kế Toán',
      warehouseId: role === 'warehouse' ? 'wh-01' : undefined,
    }),
  );
  window.dispatchEvent(new Event('storage'));

  return render(
    <MemoryRouter initialEntries={[`/receipts/${receiptId}`]}>
      <Routes>
        <Route path='/receipts/:id' element={<ReceiptDetailPage />} />
        <Route path='/receipts' element={<p>Danh sách phiếu nhập kho</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ReceiptDetailPage (M-N10 & M-K13)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(cleanup);

  it('renders receipt detail header, overview cards, and item list for warehouse role', async () => {
    renderPage('warehouse', 'rec-01');

    // Header info
    const codes = await screen.findAllByText('PN-2026-0088');
    expect(codes.length).toBeGreaterThan(0);
    expect(screen.getByText('Kho Hà Nội (Kho Tổng)')).toBeInTheDocument();
    expect(screen.getByText('Công ty Cổ phần Prime Group')).toBeInTheDocument();
    expect(screen.getByText('PO-2026-0082')).toBeInTheDocument();

    // Overview cards
    expect(screen.getByText('Đặt theo PO')).toBeInTheDocument();
    expect(screen.getByText('Thực nhận tại kho')).toBeInTheDocument();
    expect(screen.getByText('Đạt chuẩn nhập kho')).toBeInTheDocument();
    expect(screen.getByText('Lỗi & Chênh lệch')).toBeInTheDocument();

    // Items table
    expect(screen.getByText('Gạch Lát Nền Prime Khắc Kim Bóng Kiếng')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /In phiếu \/ PDF/i })).toBeInTheDocument();
  });

  it('provides read-only view with unit price and total value for accountant role (M-K13)', async () => {
    renderPage('accountant', 'rec-01');

    // Accountant notice banner
    expect(screen.getByText(/Chế độ xem đối soát Kế toán/i)).toBeInTheDocument();

    // Accountant column header
    expect(screen.getByText('Giá & Thành tiền')).toBeInTheDocument();

    // Unit price and total value shown
    expect(screen.getAllByText(/30.960.000 đ/).length).toBeGreaterThan(0);
    expect(screen.getByText(/215.000 đ\/m²/)).toBeInTheDocument();

    // Mutation buttons should NOT be visible
    expect(screen.queryByText('Hoàn tất phiếu nhập')).not.toBeInTheDocument();
    expect(screen.queryByText('Huỷ phiếu')).not.toBeInTheDocument();
    expect(screen.queryByText('Lưu nháp')).not.toBeInTheDocument();

    // Print button is available
    expect(screen.getByText('In phiếu / PDF')).toBeInTheDocument();
  });

  it('allows warehouse user to start inspection on a draft receipt', async () => {
    renderPage('warehouse', 'rec-03');

    const codes = await screen.findAllByText('PN-2026-0090');
    expect(codes.length).toBeGreaterThan(0);
    const startBtn = screen.getByRole('button', { name: /Bắt đầu kiểm hàng/i });
    expect(startBtn).toBeInTheDocument();

    await userEvent.click(startBtn);
    // After start inspection, status changes to inspecting
    expect(screen.getByText('Đang kiểm hàng')).toBeInTheDocument();
  });

  it('shows not found state when receipt ID is invalid', async () => {
    renderPage('warehouse', 'non-existing-id');

    expect(
      await screen.findByText(
        'Phiếu nhập kho yêu cầu không tồn tại hoặc đã bị xoá khỏi hệ thống.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Quay lại danh sách phiếu nhập' }),
    ).toBeInTheDocument();
  });

  it('opens and closes print modal correctly', async () => {
    renderPage('warehouse', 'rec-01');

    const printBtn = await screen.findByRole('button', { name: /In phiếu \/ PDF/i });
    await userEvent.click(printBtn);

    expect(await screen.findByText('CÔNG TY CỔ PHẦN GẠCH MEN CERATILE')).toBeInTheDocument();

    const closeBtn = screen.getByRole('button', { name: 'Đóng' });
    await userEvent.click(closeBtn);
    expect(screen.queryByText('CÔNG TY CỔ PHẦN GẠCH MEN CERATILE')).not.toBeInTheDocument();
  });
});
