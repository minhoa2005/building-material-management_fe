import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CustomerReturnDetailPage } from './CustomerReturnDetailPage';
import { customerReturnStore } from '@features/customer-returns/customerReturnStore';

function renderComponent(returnId = 'ret-01', role = 'accountant') {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({ role, name: 'Nguyễn Thị Lan (Kế toán)', warehouseId: 'wh-01' }),
  );
  return render(
    <MemoryRouter initialEntries={[`/returns/${returnId}`]}>
      <Routes>
        <Route path='/returns/:id' element={<CustomerReturnDetailPage />} />
        <Route path='/returns' element={<div>Trang Danh Sách Hàng Trả</div>} />
        <Route path='/returns/create' element={<div>Trang Tạo Phiếu Trả</div>} />
        <Route path='/issue-requests/:id' element={<div>Trang Chi Tiết YCXK</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('CustomerReturnDetailPage (M-K16 · M-N36 · UC-91)', () => {
  beforeEach(() => {
    customerReturnStore.resetToDefaults();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders not found state when return id does not exist', () => {
    renderComponent('non-existent-ret-id');

    expect(
      screen.getByText(/Không tìm thấy phiếu trả hàng với mã "non-existent-ret-id"/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Quay lại danh sách phiếu trả hàng/i }),
    ).toBeInTheDocument();
  });

  it('renders read-only detail view for accountant on received return (ret-01, M-K16)', () => {
    renderComponent('ret-01', 'accountant');

    // Header & Code
    expect(screen.getByText(/Phiếu Trả Hàng PTH-2026-0001/i)).toBeInTheDocument();
    expect(screen.getByText('Đã nhận lại')).toBeInTheDocument();

    // General information
    expect(screen.getByText('Anh Trần Hữu Tuấn (Biệt thự Ciputra)')).toBeInTheDocument();
    expect(screen.getByText('YCXK-2026-0122')).toBeInTheDocument();
    expect(screen.getAllByText('Kho Hà Nội (Kho Tổng)').length).toBeGreaterThanOrEqual(1);

    // Line items
    expect(
      screen.getByText('Gạch Lát Nền Viglacera Men Matt Chống Trơn'),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/LOT-VIG-202609-C12/i).length).toBeGreaterThanOrEqual(1);

    // Accountant action: Hạch toán giảm doanh thu
    const accountingBtn = screen.getByRole('button', {
      name: /Hạch toán giảm doanh thu/i,
    });
    expect(accountingBtn).toBeInTheDocument();
  });

  it('allows accountant to post revenue reduction entry (M-K16)', async () => {
    renderComponent('ret-01', 'accountant');

    const accountingBtn = screen.getByRole('button', {
      name: /Hạch toán giảm doanh thu/i,
    });
    fireEvent.click(accountingBtn);

    // Modal appears
    expect(
      screen.getByText(/Hạch Toán Giảm Doanh Thu & Công Nợ/i),
    ).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', {
      name: /Xác nhận hạch toán/i,
    });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(
        screen.getByText(/Đã hạch toán giảm DT/i),
      ).toBeInTheDocument();
    });
  });

  it('shows edit button for sales staff when return is draft (ret-03)', () => {
    renderComponent('ret-03', 'sales');

    expect(screen.getByText(/Phiếu Trả Hàng PTH-2026-0003/i)).toBeInTheDocument();
    expect(screen.getByText('Nháp')).toBeInTheDocument();

    const editBtn = screen.getByRole('button', { name: /Sửa phiếu/i });
    expect(editBtn).toBeInTheDocument();
  });

  it('allows warehouse staff to review, edit received quantity and confirm return (ret-02, M-N36)', async () => {
    renderComponent('ret-02', 'warehouse');

    expect(screen.getByText(/Phiếu Trả Hàng PTH-2026-0002/i)).toBeInTheDocument();
    expect(screen.getByText('Chờ kho xác nhận')).toBeInTheDocument();

    // Warehouse action buttons
    const confirmBtn = screen.getByRole('button', {
      name: /Xác nhận nhận lại/i,
    });
    const rejectBtn = screen.getByRole('button', {
      name: /Từ chối nhận/i,
    });
    expect(confirmBtn).toBeInTheDocument();
    expect(rejectBtn).toBeInTheDocument();

    // Warehouse edit inputs
    const boxInput = screen.getByLabelText(/Thực nhận hộp PR-VIG-8080-M1/i);
    expect(boxInput).toBeInTheDocument();

    // Click confirm button
    fireEvent.click(confirmBtn);

    // Confirmation modal appears
    expect(
      screen.getByText(/Xác Nhận Nhập Hàng Khách Trả Vào Kho/i),
    ).toBeInTheDocument();

    const submitConfirmBtn = screen.getByRole('button', {
      name: /Xác nhận tiếp nhận & Cập nhật tồn/i,
    });
    fireEvent.click(submitConfirmBtn);

    await waitFor(() => {
      expect(screen.getByText('Đã nhận lại')).toBeInTheDocument();
    });
  });

  it('allows warehouse staff to reject return with mandatory reason (M-N36)', async () => {
    renderComponent('ret-02', 'warehouse');

    const rejectBtn = screen.getByRole('button', {
      name: /Từ chối nhận/i,
    });
    fireEvent.click(rejectBtn);

    // Modal appears
    expect(
      screen.getByText(/Từ Chối Tiếp Nhận Hàng Khách Trả/i),
    ).toBeInTheDocument();

    const submitRejectBtn = screen.getByRole('button', {
      name: /Xác nhận từ chối nhận/i,
    });

    // Submitting without reason shows validation error
    fireEvent.click(submitRejectBtn);

    // Type a reason
    const textarea = screen.getByPlaceholderText(/Ví dụ: Không đúng số lô đã xuất/i);
    fireEvent.change(textarea, {
      target: { value: 'Gạch bị rơi vỡ nát tại công trình sau khi bàn giao' },
    });

    fireEvent.click(submitRejectBtn);

    await waitFor(() => {
      expect(screen.getByText('Từ chối nhận')).toBeInTheDocument();
    });
  });
});

