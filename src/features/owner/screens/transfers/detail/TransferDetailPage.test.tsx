import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TransferDetailPage } from './TransferDetailPage';
import { ownerStore } from '@features/owner/ownerStore';
import { movementStore } from '@features/owner/movementStore';

function renderDetailPage(transferId = 'tr-01', role = 'owner', warehouseId = 'wh-01') {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({
      role,
      name: role === 'warehouse' ? 'Trần Văn Mạnh' : 'Store Owner',
      warehouseId: role === 'warehouse' ? warehouseId : undefined,
    }),
  );
  window.dispatchEvent(new Event('storage'));

  return render(
    <MemoryRouter initialEntries={[`/transfers/${transferId}`]}>
      <Routes>
        <Route path="/transfers/:id" element={<TransferDetailPage />} />
        <Route path="/transfers" element={<div>Danh sách chuyển kho</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('TransferDetailPage (M-N22 · UC-62 · UC-69 · Chi Tiết Chuyển Kho)', () => {
  beforeEach(() => {
    localStorage.clear();
    ownerStore.resetTransfers();
    movementStore.resetMovements();
    vi.clearAllMocks();
  });

  afterEach(cleanup);

  it('renders not found empty state when transfer ID does not exist', () => {
    renderDetailPage('invalid-id', 'owner');
    expect(
      screen.getByText(/Không tìm thấy phiếu chuyển kho hoặc đã bị xoá khỏi hệ thống/i),
    ).toBeInTheDocument();
  });

  it('renders tr-01 discrepancy_pending for owner with UC-69 card, 6-step progress, items table', () => {
    renderDetailPage('tr-01', 'owner');

    // Code & Status
    expect(screen.getByText('CK-2026-0105')).toBeInTheDocument();
    expect(screen.getByText('Chênh lệch chờ duyệt')).toBeInTheDocument();

    // Route & transport
    expect(screen.getByText('Kho Hà Nội (Kho Tổng)')).toBeInTheDocument();
    expect(screen.getByText('Kho Đông Anh')).toBeInTheDocument();
    expect(screen.getByText(/29C-842.15/i)).toBeInTheDocument();

    // UC-69 Discrepancy Card
    expect(
      screen.getByText(/Biên Bản & Khối Thẩm Định Chênh Lệch Chuyển Kho \(UC-69\)/i),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Thiếu 4 hộp/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Đứt đai pallet thùng xe/i)).toBeInTheDocument();

    // 90-day history
    expect(screen.getByText(/Dữ liệu tham chiếu lịch sử tuyến xe 90 ngày gần nhất/i)).toBeInTheDocument();

    // Owner action buttons visible in header or card
    expect(screen.getAllByRole('button', { name: /duyệt xử lý/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: /yêu cầu đếm lại/i }).length).toBeGreaterThan(0);
  });

  it('owner can approve discrepancy (UC-69) and complete transfer with generated adjustment code', async () => {
    const user = userEvent.setup();
    renderDetailPage('tr-01', 'owner');

    const approveBtn = screen.getAllByRole('button', { name: /duyệt xử lý/i })[0];
    await user.click(approveBtn);

    // Dialog opens
    expect(
      screen.getByText(/Phê duyệt hướng xử lý chênh lệch chuyển kho \(UC-69\)/i),
    ).toBeInTheDocument();

    // Confirm button in dialog
    const confirmBtn = screen.getByRole('button', { name: /xác nhận phê duyệt/i });
    await user.click(confirmBtn);

    // Status updated to completed
    expect(screen.getAllByText(/đã hoàn tất/i).length).toBeGreaterThan(0);
    const updated = ownerStore.getTransferById('tr-01');
    expect(updated?.status).toBe('completed');
    expect(updated?.createdAdjustmentCode).toMatch(/^ĐCK-2026-/);
  });

  it('owner can reject discrepancy with reason, setting status to rejected', async () => {
    const user = userEvent.setup();
    renderDetailPage('tr-01', 'owner');

    const rejectBtn = screen.getAllByRole('button', { name: /yêu cầu đếm lại/i })[0];
    await user.click(rejectBtn);

    // Reject Dialog opens
    expect(screen.getByText(/Yêu cầu kiểm đếm lại chuyến chuyển kho/i)).toBeInTheDocument();

    // Click suggested reason tag
    const reasonTag = screen.getByText('Số lượng chênh lệch lớn bất thường');
    await user.click(reasonTag);

    // Confirm reject
    const confirmRejectBtn = screen.getByRole('button', { name: /xác nhận yêu cầu đếm lại/i });
    await user.click(confirmRejectBtn);

    // Status updated
    expect(screen.getAllByText('Yêu cầu đếm lại').length).toBeGreaterThan(0);
    const updated = ownerStore.getTransferById('tr-01');
    expect(updated?.status).toBe('rejected');
    expect(updated?.rejectionReason).toBe('Số lượng chênh lệch lớn bất thường');
  });

  it('source warehouse staff can confirm export on draft transfer tr-07', async () => {
    const user = userEvent.setup();
    // wh-01 is Kho Hà Nội (Kho Tổng), which is fromWarehouse for tr-07
    renderDetailPage('tr-07', 'warehouse', 'wh-01');

    expect(screen.getByText('CK-2026-0112')).toBeInTheDocument();
    expect(screen.getByText(/Nháp \(Chờ xuất\)/i)).toBeInTheDocument();

    const exportBtn = screen.getByRole('button', { name: /xác nhận xuất kho/i });
    expect(exportBtn).toBeInTheDocument();

    await user.click(exportBtn);

    // Export confirmation dialog
    expect(screen.getByText(/Xác nhận xuất kho chuyến chuyển hàng/i)).toBeInTheDocument();

    const confirmExportBtn = screen.getAllByRole('button', { name: /xác nhận xuất kho/i })[1];
    await user.click(confirmExportBtn);

    // Updated to in_transit
    expect(screen.getAllByText(/đang vận chuyển/i).length).toBeGreaterThan(0);
    const updated = ownerStore.getTransferById('tr-07');
    expect(updated?.status).toBe('in_transit');
  });

  it('destination warehouse staff can record receipt on in-transit transfer tr-08', async () => {
    const user = userEvent.setup();
    // wh-02 is Kho Đông Anh, which is toWarehouse for tr-08
    renderDetailPage('tr-08', 'warehouse', 'wh-02');

    expect(screen.getByText('CK-2026-0114')).toBeInTheDocument();
    expect(screen.getAllByText(/đang vận chuyển/i).length).toBeGreaterThan(0);

    const receiveBtn = screen.getByRole('button', { name: /ghi nhận nhận hàng/i });
    expect(receiveBtn).toBeInTheDocument();

    await user.click(receiveBtn);

    // Receive modal opens
    expect(screen.getByText(/Ghi nhận nhận hàng chuyển kho thực tế/i)).toBeInTheDocument();

    const confirmReceiveBtn = screen.getByRole('button', { name: /xác nhận nhận hàng/i });
    await user.click(confirmReceiveBtn);

    // Updated to completed
    expect(screen.getAllByText(/đã hoàn tất/i).length).toBeGreaterThan(0);
    const updated = ownerStore.getTransferById('tr-08');
    expect(updated?.status).toBe('completed');
  });

  it('blocks warehouse staff not assigned to source or destination warehouse', () => {
    // wh-04 is Kho Long Biên, but tr-07 is between Kho Hà Nội and Kho Đông Anh
    renderDetailPage('tr-07', 'warehouse', 'wh-04');

    expect(
      screen.getByText(/Không có quyền truy cập phiếu chuyển kho này/i),
    ).toBeInTheDocument();
  });

  it('can open evidence photo viewer modal', async () => {
    const user = userEvent.setup();
    renderDetailPage('tr-01', 'owner');

    const photoCard = screen.getByRole('button', { name: /Đổ thùng vỡ góc pallet tại sàn xe/i });
    await user.click(photoCard);

    expect(
      screen.getByText(/Biên Bản Đồng Kiểm & Hiện Trường Vỡ Gạch/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Ảnh 1 \/ 2/i)).toBeInTheDocument();
  });
});
