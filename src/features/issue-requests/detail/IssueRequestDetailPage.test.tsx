import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IssueRequestDetailPage } from './IssueRequestDetailPage';
import { issueRequestStore } from '@features/issue-requests/issueRequestStore';

function renderComponent(requestId = 'req-120', role = 'sales') {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({ role, name: 'Trần Thị Thu Trang' }),
  );
  return render(
    <MemoryRouter initialEntries={[`/issue-requests/${requestId}`]}>
      <Routes>
        <Route path="/issue-requests/:id" element={<IssueRequestDetailPage />} />
        <Route path="/issue-requests" element={<div>Trang Danh Sách YCXK</div>} />
        <Route path="/issue-requests/create" element={<div>Trang Tạo YCXK</div>} />
        <Route path="/returns/create" element={<div>Trang Tạo Phiếu Trả Hàng</div>} />
        <Route path="/issue-requests/:id/picking" element={<div>Trang Soạn Hàng Kho</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('IssueRequestDetailPage (M-S06 · UC-83)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders not found state when request id does not exist', () => {
    renderComponent('non-existent-id');

    expect(
      screen.getByText(/Không tìm thấy thông tin yêu cầu xuất kho/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Quay lại danh sách/i }),
    ).toBeInTheDocument();
  });

  it('renders header, badges, customer info and general block for pending request', () => {
    renderComponent('req-120');

    // Header & badge
    expect(screen.getByText('YCXK-2026-0120')).toBeInTheDocument();
    expect(screen.getByText(/M-S06 • UC-83/i)).toBeInTheDocument();
    expect(screen.getByText('Chờ Xuất Kho')).toBeInTheDocument();
    expect(screen.getByText('Gấp / Khẩn Cấp')).toBeInTheDocument();

    // General Block
    expect(screen.getAllByText('Công ty CP Xây Dựng Hòa Bình (Dự án Ecopark)').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('0912345678')).toBeInTheDocument();
    expect(
      screen.getByText('Khu đô thị Ecopark, Xã Xuân Quan, Huyện Văn Giang, Tỉnh Hưng Yên'),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Kho Hà Nội/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('2026-10-12')).toBeInTheDocument();
  });

  it('renders line items table with product details, boxes, sqm and expandable rows', () => {
    renderComponent('req-120');

    // SKU and Product Name
    expect(screen.getByText('GK-PRI-8080-A1')).toBeInTheDocument();
    expect(screen.getByText('Gạch Lát Nền Prime Khắc Kim Bóng Kiếng')).toBeInTheDocument();

    // Boxes and actual sqm
    expect(screen.getAllByText(/55/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/105.6/).length).toBeGreaterThanOrEqual(1);

    // Assigned lot
    expect(screen.getAllByText(/LOT-PRI-202608-B08/i).length).toBeGreaterThanOrEqual(1);

    // Footer summary KPI
    expect(screen.getAllByText(/1 dòng/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/55 hộp/i)).toBeInTheDocument();
    expect(screen.getByText(/105.6 m²/i)).toBeInTheDocument();
    expect(screen.getByText(/1,375 kg/i)).toBeInTheDocument();
    expect(screen.getByText(/30.096.000 VNĐ/i)).toBeInTheDocument();
  });

  it('shows processing block with warehouse info and links', () => {
    renderComponent('req-119');

    expect(screen.getByText(/Trạng Thái Xử Lý Kho & Điều Phối/i)).toBeInTheDocument();
    expect(screen.getByText(/Vũ Quốc Dũng \(Thủ kho\)/i)).toBeInTheDocument();
    expect(screen.getByText('2026-10-09 10:30')).toBeInTheDocument();
    expect(screen.getByText(/Xem tiến trình soạn hàng/i)).toBeInTheDocument();
  });

  it('displays returnToSales alert banner when warehouse returned request to sales', () => {
    renderComponent('req-121');

    expect(screen.getByText('Bản Nháp')).toBeInTheDocument();
    expect(
      screen.getByText(/Kho vận đã trả yêu cầu về Bán hàng để điều chỉnh/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Kho Tổng kiểm đếm phát hiện lô yêu cầu đang tạm giữ/i),
    ).toBeInTheDocument();
  });

  it('allows sales to send draft request to pending status', () => {
    const sendSpy = vi.spyOn(issueRequestStore, 'sendIssueRequest');
    renderComponent('req-121');

    const sendBtn = screen.getByRole('button', { name: /Gửi yêu cầu xuất kho/i });
    fireEvent.click(sendBtn);

    expect(sendSpy).toHaveBeenCalledWith('req-121');
  });

  it('opens cancel modal, requires reason, and cancels request', async () => {
    const cancelSpy = vi.spyOn(issueRequestStore, 'cancelIssueRequest');
    renderComponent('req-120');

    // Click cancel button in header
    const cancelBtn = screen.getByRole('button', { name: /Huỷ yêu cầu/i });
    fireEvent.click(cancelBtn);

    expect(screen.getByText(/Xác nhận huỷ yêu cầu xuất kho: YCXK-2026-0120/i)).toBeInTheDocument();

    // Try submitting without reason
    const confirmCancelBtn = screen.getByRole('button', { name: /Xác nhận huỷ yêu cầu/i });
    fireEvent.click(confirmCancelBtn);

    expect(screen.getByText(/Vui lòng nhập lý do huỷ yêu cầu/i)).toBeInTheDocument();

    // Fill reason
    const reasonInput = screen.getByPlaceholderText(/Khách hàng đổi mẫu gạch/i);
    fireEvent.change(reasonInput, {
      target: { value: 'Khách hàng tạm dừng thi công dự án' },
    });

    fireEvent.click(confirmCancelBtn);

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith(
        'req-120',
        'Khách hàng tạm dừng thi công dự án',
      );
    });
  });

  it('renders dispatched/delivered specific actions: replicate, buy additional, return', () => {
    renderComponent('req-118');

    // Status is dispatched
    expect(screen.getByText('Đã Xuất Kho')).toBeInTheDocument();

    // Action buttons
    expect(screen.getByRole('button', { name: /Mua bổ sung cùng lô/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ghi nhận hàng trả/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tạo lại yêu cầu/i })).toBeInTheDocument();

    // Multiple allocated lots tag: "Khác tone"
    expect(screen.getByText(/Khác tone/i)).toBeInTheDocument();

    // Current warehouse available stock column should be hidden after dispatched
    expect(screen.queryByText('Tồn Khả Dụng')).not.toBeInTheDocument();
  });

  it('switches between Lines and History tabs', () => {
    renderComponent('req-120');

    // Initially on lines tab
    expect(screen.getByText(/Danh Sách Gạch Ốp Lát Yêu Cầu Xuất/i)).toBeInTheDocument();

    // Click History tab
    const historyTabBtn = screen.getByRole('button', {
      name: /Lịch Sử Chuyển Trạng Thái/i,
    });
    fireEvent.click(historyTabBtn);

    expect(screen.getByText(/Nhật Ký Lịch Sử Chuyển Trạng Thái/i)).toBeInTheDocument();
    expect(screen.getByText(/Tạo và gửi yêu cầu xuất kho/i)).toBeInTheDocument();
  });

  it('opens print preview modal when clicking In phiếu', () => {
    renderComponent('req-120');

    const printBtn = screen.getByRole('button', { name: /In phiếu/i });
    fireEvent.click(printBtn);

    expect(
      screen.getByText(/Xem trước & In phiếu yêu cầu xuất kho/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Phiếu Yêu Cầu Xuất Kho Gạch Ốp Lát/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /In phiếu ngay/i })).toBeInTheDocument();
  });

  it('ensures sales never sees lot-assignment or warehouse issue-confirmation controls', () => {
    renderComponent('req-120', 'sales');

    // Sales should NOT have picking or lot-assignment action buttons
    expect(screen.queryByRole('button', { name: /Soạn hàng tại kho/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Gán lô/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Xác nhận xuất kho/i })).not.toBeInTheDocument();
  });
});

