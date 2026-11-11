import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LocationMoveDetailPage } from './LocationMoveDetailPage';
import { locationMoveStore } from '@features/location-moves/locationMoveStore';
import { inventoryStore } from '@features/inventory/inventoryStore';

function renderPage(initialPath: string) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path='/location-moves/:id' element={<LocationMoveDetailPage />} />
        <Route path='/location-moves' element={<div>Màn hình danh sách chuyển vị trí</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('LocationMoveDetailPage (M-N20 · UC-58 · Chi Tiết Phiếu Chuyển Vị Trí)', () => {
  beforeEach(() => {
    localStorage.clear();
    locationMoveStore.reset();
    inventoryStore.resetBalances();
    localStorage.setItem(
      'tile_erp_user',
      JSON.stringify({
        role: 'owner',
        name: 'Trần Văn Minh',
        roleTitle: 'Chủ cửa hàng',
        warehouseId: 'wh-01',
      }),
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders location move header, code, status tag, warehouse name, and reason', async () => {
    renderPage('/location-moves/lm-01');

    await waitFor(() => {
      expect(screen.getByText(/Phiếu Chuyển Vị Trí: LM-2026-0045/i)).toBeInTheDocument();
    });

    expect(screen.getByText('Đang chuyển')).toBeInTheDocument();
    expect(screen.getAllByText('Kho Hà Nội (Kho Tổng)')[0]).toBeInTheDocument();
    expect(screen.getAllByText(/Tối ưu lấy hàng/i)[0]).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Xác nhận hoàn tất/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Huỷ phiếu/i })).toBeInTheDocument();
  });

  it('renders overview KPI cards: lines, boxes, sqm, warehouse, and actor', async () => {
    renderPage('/location-moves/lm-01');

    await waitFor(() => {
      expect(screen.getByText('Số dòng hàng')).toBeInTheDocument();
    });

    expect(screen.getByText('Tổng số lượng chuyển')).toBeInTheDocument();
    expect(screen.getByText('Kho & Lý do chuyển')).toBeInTheDocument();
    expect(screen.getByText('Nhân sự & Thời gian')).toBeInTheDocument();

    // Check quantities
    expect(screen.getAllByText(/50/)[0]).toBeInTheDocument();
    expect(screen.getAllByText(/72/)[0]).toBeInTheDocument();
  });

  it('renders items table with product SKU, lot, tone, calibre, from and to location, and quantities', async () => {
    renderPage('/location-moves/lm-01');

    await waitFor(() => {
      expect(screen.getByText('Danh Sách Mặt Hàng Cần Chuyển Vị Trí (1 dòng)')).toBeInTheDocument();
    });

    expect(screen.getByText('GK-PRI-8080-A1')).toBeInTheDocument();
    expect(screen.getByText('Gạch Lát Nền Prime Khắc Kim Bóng Kiếng')).toBeInTheDocument();
    expect(screen.getByText('LOT-PR-202604-A01')).toBeInTheDocument();
    expect(screen.getByText('Tone: B08')).toBeInTheDocument();
    expect(screen.getByText('Calibre: C2')).toBeInTheDocument();
    expect(screen.getByText('K1-A-01-05')).toBeInTheDocument();
    expect(screen.getByText('K1-A-01-02')).toBeInTheDocument();
  });

  it('renders operation history timeline with action and actors', async () => {
    renderPage('/location-moves/lm-01');

    await waitFor(() => {
      expect(screen.getByText('Nhật Ký & Lịch Sử Thao Tác')).toBeInTheDocument();
    });

    expect(screen.getByText('Tạo phiếu chuyển vị trí')).toBeInTheDocument();
    expect(screen.getByText('Bắt đầu di chuyển hàng')).toBeInTheDocument();
  });

  it('opens summary Dialog when clicking "Xác nhận hoàn tất", and completes the move', async () => {
    const user = userEvent.setup();
    renderPage('/location-moves/lm-01');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Xác nhận hoàn tất/i })).toBeInTheDocument();
    });

    // Click button to open summary dialog
    const completeBtn = screen.getByRole('button', { name: /Xác nhận hoàn tất/i });
    await user.click(completeBtn);

    // Summary dialog should be open
    await waitFor(() => {
      expect(screen.getByText('Xác Nhận Hoàn Tất Chuyển Vị Trí')).toBeInTheDocument();
    });

    expect(screen.getByText(/Cập nhật số dư tồn kho tự động/i)).toBeInTheDocument();
    expect(screen.getByText('Chi tiết các tuyến di chuyển:')).toBeInTheDocument();

    // Fill notes in dialog
    const notesInput = screen.getByPlaceholderText(/Ghi nhận thêm thông tin nghiệm thu vị trí/i);
    await user.type(notesInput, 'Đã hoàn tất kiểm tra và xếp hàng ngay ngắn.');

    // Click confirm in dialog
    const dialogConfirmBtn = screen.getByRole('button', { name: /Đồng ý hoàn tất/i });
    await user.click(dialogConfirmBtn);

    // Should update to completed status
    await waitFor(() => {
      expect(screen.getByText('Hoàn tất')).toBeInTheDocument();
    });

    // Button "Xác nhận hoàn tất" must now be hidden
    expect(screen.queryByRole('button', { name: /Xác nhận hoàn tất/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Phiếu chuyển vị trí đã hoàn tất thành công/i)).toBeInTheDocument();
  });

  it('cancels move when clicking "Huỷ phiếu" with required reason', async () => {
    const user = userEvent.setup();
    renderPage('/location-moves/lm-01');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Huỷ phiếu/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Huỷ phiếu/i }));

    await waitFor(() => {
      expect(screen.getByText('Huỷ Phiếu Chuyển Vị Trí: LM-2026-0045')).toBeInTheDocument();
    });

    // Click confirm without reason should show validation error
    const confirmCancelBtn = screen.getByRole('button', { name: /Xác nhận huỷ/i });
    await user.click(confirmCancelBtn);
    expect(screen.getByText('Vui lòng nhập lý do huỷ phiếu chuyển vị trí.')).toBeInTheDocument();

    // Type reason
    const reasonInput = screen.getByPlaceholderText(/Ví dụ: Kệ đích đang bận/i);
    await user.type(reasonInput, 'Đổi kế hoạch phân bổ kho.');
    await user.click(confirmCancelBtn);

    await waitFor(() => {
      expect(screen.getByText('Đã huỷ')).toBeInTheDocument();
    });

    expect(screen.getByText(/Phiếu chuyển vị trí đã bị huỷ/i)).toBeInTheDocument();
  });

  it('displays warning alert when warehouse staff accesses location move of an outside warehouse', async () => {
    localStorage.setItem(
      'tile_erp_user',
      JSON.stringify({
        role: 'warehouse',
        name: 'Nguyễn Văn Kho',
        roleTitle: 'Thủ kho & Điều phối',
        warehouseId: 'wh-02', // Warehouse TP.HCM while move lm-01 is wh-01 Hà Nội
      }),
    );

    renderPage('/location-moves/lm-01');

    await waitFor(() => {
      expect(screen.getByText('Cảnh báo kho phân công')).toBeInTheDocument();
    });

    expect(
      screen.getByText(/Bạn đang xem phiếu chuyển vị trí thuộc "Kho Hà Nội/i),
    ).toBeInTheDocument();
  });

  it('renders not found state when location move ID does not exist', async () => {
    renderPage('/location-moves/non-existent-id');

    await waitFor(() => {
      expect(
        screen.getByText(/Không tìm thấy phiếu chuyển vị trí với mã "non-existent-id"/i),
      ).toBeInTheDocument();
    });

    expect(
      screen.getByRole('button', { name: /Quay lại danh sách chuyển vị trí/i }),
    ).toBeInTheDocument();
  });

  it('triggers window.print when clicking "In phiếu"', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    renderPage('/location-moves/lm-01');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /In phiếu/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /In phiếu/i }));
    expect(printSpy).toHaveBeenCalled();
    printSpy.mockRestore();
  });
});

