import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LotTracePage } from './LotTracePage';

describe('LotTracePage (M-N23 · UC-109)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const renderTracePage = (initialEntries = ['/lots/lot-01/trace']) => {
    return render(
      <MemoryRouter initialEntries={initialEntries}>
        <Routes>
          <Route path='/lots/:id/trace' element={<LotTracePage />} />
          <Route path='/lots/:id' element={<div>Màn hình chi tiết lô</div>} />
          <Route path='/lots' element={<div>Màn hình danh sách lô</div>} />
          <Route path='/defective-goods/:id' element={<div>Màn hình chi tiết hàng lỗi</div>} />
          <Route path='/receipts' element={<div>Màn hình phiếu nhập</div>} />
        </Routes>
      </MemoryRouter>,
    );
  };

  it('renders not found state when lot ID does not exist', () => {
    renderTracePage(['/lots/non-existent-lot/trace']);

    expect(screen.getByText('Không tìm thấy hồ sơ lô hàng')).toBeInTheDocument();
    expect(
      screen.getByText(/Lô hàng với mã định danh hoặc ID "non-existent-lot" không tồn tại/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Quay lại danh sách lô/i })).toBeInTheDocument();
  });

  it('renders lot header with correct lot code, tone, calibre and tags', () => {
    renderTracePage(['/lots/lot-01/trace']);

    expect(screen.getByText('Truy Xuất Nguồn Gốc Lô Gạch')).toBeInTheDocument();
    expect(screen.getByText('LOT-PRI-202608-B08')).toBeInTheDocument();
    expect(screen.getAllByText(/Tone A2 \(Vàng Kem\)/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Cỡ 01 \(799x799 mm\)/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Hạng A1/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Chi tiết lô \(M-N05\)/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Xuất PDF hồ sơ truy xuất/i })).toBeInTheDocument();
  });

  it('renders all 5 summary KPI cards correctly', () => {
    renderTracePage(['/lots/lot-01/trace']);

    expect(screen.getByText('SL Nhập Ban Đầu')).toBeInTheDocument();
    expect(screen.getByText('SL Đã Xuất Giao')).toBeInTheDocument();
    expect(screen.getByText('SL Hư Hỏng / Cách Ly')).toBeInTheDocument();
    expect(screen.getByText('SL Tồn Còn Lại')).toBeInTheDocument();
    expect(screen.getByText('Số Ngày Lưu Kho TB')).toBeInTheDocument();
  });

  it('renders source document timeline milestones (UC-109)', () => {
    renderTracePage(['/lots/lot-01/trace']);

    expect(
      screen.getByText('Dòng Thời Gian Truy Xuất Chứng Từ Nguồn (UC-109)'),
    ).toBeInTheDocument();

    // Milestone 1: Origin & Intake
    expect(
      screen.getByText(/1\. Nhập kho từ Nhà Cung Cấp & Kiểm định KCS/i),
    ).toBeInTheDocument();

    // Milestone 2: Put-away
    expect(
      screen.getByText(/2\. Hoàn tất cất hàng vào vị trí Kệ lưu trữ/i),
    ).toBeInTheDocument();

    // Milestone 4: Stock status change / defects (may appear multiple times for defect records)
    const defectMilestones = screen.getAllByText(/Phát hiện lỗi & Chuyển sang trạng thái/i);
    expect(defectMilestones.length).toBeGreaterThanOrEqual(1);

    // Milestone 5: Stocktake
    expect(
      screen.getByText(/Đợt kiểm kê định kỳ quý/i),
    ).toBeInTheDocument();
  });

  it('filters milestones when clicking category filter buttons', () => {
    renderTracePage(['/lots/lot-01/trace']);

    const originFilterBtn = screen.getByRole('radio', { name: /Nguồn gốc/i });
    fireEvent.click(originFilterBtn);

    expect(
      screen.getByText(/1\. Nhập kho từ Nhà Cung Cấp & Kiểm định KCS/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/2\. Hoàn tất cất hàng vào vị trí Kệ lưu trữ/i),
    ).not.toBeInTheDocument();
  });

  it('renders customer trace table for matching color tone customers (M-N34)', () => {
    renderTracePage(['/lots/lot-01/trace']);

    expect(
      screen.getByText(/Danh Sách Khách Hàng Đã Nhận Tone/i),
    ).toBeInTheDocument();

    expect(screen.getByText('Mã Lệnh Xuất')).toBeInTheDocument();
    expect(screen.getByText('Khách Hàng / Dự Án')).toBeInTheDocument();
    expect(screen.getByText('Địa Chỉ Công Trình')).toBeInTheDocument();
    expect(screen.getByText('SL Xuất Giao')).toBeInTheDocument();
  });

  it('handles defective good opener with dynamic breadcrumb and back button', () => {
    renderTracePage(['/lots/lot-01/trace?from=defective-goods&defectiveId=dg-01']);

    expect(screen.getByText('Hàng Lỗi Hỏng')).toBeInTheDocument();
    expect(screen.getByText(/Phiếu lỗi: HL-2026-0042/i)).toBeInTheDocument();

    const backButton = screen.getByRole('button', { name: /Quay lại/i });
    fireEvent.click(backButton);

    expect(screen.getByText('Màn hình chi tiết hàng lỗi')).toBeInTheDocument();
  });

  it('triggers PDF export when clicking "Xuất PDF hồ sơ truy xuất"', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    vi.useFakeTimers();

    renderTracePage(['/lots/lot-01/trace']);

    const exportPdfBtn = screen.getByRole('button', { name: /Xuất PDF hồ sơ truy xuất/i });
    fireEvent.click(exportPdfBtn);

    vi.advanceTimersByTime(400);
    expect(printSpy).toHaveBeenCalled();

    vi.useRealTimers();
    printSpy.mockRestore();
  });
});
