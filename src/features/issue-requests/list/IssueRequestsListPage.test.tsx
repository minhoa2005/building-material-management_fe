import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IssueRequestsListPage } from './IssueRequestsListPage';
import { issueRequestStore } from '@features/issue-requests/issueRequestStore';

function renderComponent(role = 'sales', warehouseName = 'Kho Hà Nội (Kho Tổng)') {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({
      role,
      name: 'Trần Thị Thu Trang',
      warehouseName,
    }),
  );
  return render(
    <MemoryRouter initialEntries={['/issue-requests']}>
      <Routes>
        <Route path="/issue-requests" element={<IssueRequestsListPage />} />
        <Route path="/issue-requests/:id" element={<div>Trang Chi Tiết YCXK</div>} />
        <Route path="/issue-requests/create" element={<div>Trang Tạo YCXK</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('IssueRequestsListPage (M-S05 · M-N33 · UC-82)', () => {
  beforeEach(() => {
    localStorage.clear();
    issueRequestStore.resetToDefaults();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders sales view with correct header, buttons, and filters', () => {
    renderComponent('sales');

    // Title and code
    expect(screen.getByRole('heading', { name: 'Yêu Cầu Xuất Kho' })).toBeInTheDocument();
    expect(screen.getByText('M-S05')).toBeInTheDocument();

    // Action buttons
    expect(screen.getByRole('button', { name: /Tạo yêu cầu xuất/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Xuất Excel/i })).toBeInTheDocument();

    // "Chỉ yêu cầu của tôi" checkbox
    expect(screen.getByLabelText(/Chỉ yêu cầu của tôi/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Chỉ yêu cầu của tôi/i)).toBeChecked();

    // Table columns
    expect(screen.getByText('Mã yêu cầu')).toBeInTheDocument();
    expect(screen.getByText('Ngày yêu cầu')).toBeInTheDocument();
    expect(screen.getByText('Khách hàng')).toBeInTheDocument();
    expect(screen.getByText('Kho xuất')).toBeInTheDocument();
    expect(screen.getByText('Quy mô hàng')).toBeInTheDocument();
    expect(screen.getByText('Hẹn giao')).toBeInTheDocument();
    expect(screen.getByText('Trạng thái & Thao tác')).toBeInTheDocument();
  });

  it('searches and filters requests by search input', async () => {
    renderComponent('sales');

    // Initially unchecked "Chỉ yêu cầu của tôi" to see all requests
    const myRequestsCheckbox = screen.getByLabelText(/Chỉ yêu cầu của tôi/i);
    fireEvent.click(myRequestsCheckbox);

    // Search input
    const searchInput = screen.getByPlaceholderText(/Tìm mã yêu cầu, khách hàng, SĐT/i);
    fireEvent.change(searchInput, { target: { value: 'YCXK-2026-0120' } });

    await waitFor(() => {
      expect(screen.getByText('YCXK-2026-0120')).toBeInTheDocument();
    });
  });

  it('opens cancel dialog and cancels a request', async () => {
    renderComponent('sales');

    // Uncheck only my requests so req-120 is visible
    const myRequestsCheckbox = screen.getByLabelText(/Chỉ yêu cầu của tôi/i);
    fireEvent.click(myRequestsCheckbox);

    // Find "Huỷ" button specifically using aria-label
    const cancelButtons = screen.getAllByRole('button', { name: /Huỷ yêu cầu/i });
    expect(cancelButtons.length).toBeGreaterThan(0);

    fireEvent.click(cancelButtons[0]);

    // Modal should appear
    expect(screen.getAllByText(/Huỷ Yêu Cầu Xuất Kho/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Lý do huỷ/i)).toBeInTheDocument();

    // Enter reason and confirm
    const reasonInput = screen.getByPlaceholderText(/Ví dụ: Khách hàng đổi thiết kế/i);
    fireEvent.change(reasonInput, { target: { value: 'Khách hàng thay đổi kế hoạch thi công' } });

    const confirmCancelBtn = screen.getByRole('button', { name: /Xác nhận huỷ/i });
    fireEvent.click(confirmCancelBtn);

    await waitFor(() => {
      expect(screen.queryByText(/Xác nhận huỷ/i)).not.toBeInTheDocument();
    });
  });

  it('renders warehouse queue view (M-N33) for warehouse staff', () => {
    renderComponent('warehouse', 'Kho Hà Nội (Kho Tổng)');

    // Header title and tags
    expect(screen.getByRole('heading', { name: 'Hàng Đợi Soạn Hàng & Xuất Kho' })).toBeInTheDocument();
    expect(screen.getByText('M-N33')).toBeInTheDocument();
    expect(screen.getAllByText('Kho Hà Nội (Kho Tổng)').length).toBeGreaterThanOrEqual(1);

    // No "Tạo yêu cầu xuất" button for warehouse
    expect(screen.queryByRole('button', { name: /Tạo yêu cầu xuất/i })).not.toBeInTheDocument();

    // Table columns for warehouse
    expect(screen.getByText('Mã yêu cầu')).toBeInTheDocument();
    expect(screen.getByText('Hẹn giao hàng')).toBeInTheDocument();
    expect(screen.getByText('Khách & Địa chỉ nhận')).toBeInTheDocument();
    expect(screen.getByText('Quy mô hàng xuất')).toBeInTheDocument();
    expect(screen.getByText('Chỉ định lô gạch')).toBeInTheDocument();
    expect(screen.getByText('Trạng thái & Người soạn')).toBeInTheDocument();
    expect(screen.getByText('Thao tác kho')).toBeInTheDocument();

    // Action "Nhận soạn hàng" is present for pending requests
    const claimButtons = screen.getAllByRole('button', { name: /Nhận soạn hàng/i });
    expect(claimButtons.length).toBeGreaterThanOrEqual(1);
  });

  it('claims picking for a pending request in warehouse queue', async () => {
    renderComponent('warehouse', 'Kho Hà Nội (Kho Tổng)');

    const claimButtons = screen.getAllByRole('button', { name: /Nhận soạn hàng/i });
    fireEvent.click(claimButtons[0]);

    await waitFor(() => {
      expect(screen.getAllByText(/Đang soạn hàng/i).length).toBeGreaterThanOrEqual(1);
    });
  });
});

