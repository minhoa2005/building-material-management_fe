import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ownerStore } from '@features/owner/ownerStore';
import { SupplierReturnDetailPage } from './SupplierReturnDetailPage';

function renderDetailPage(returnId = 'ret-01', role = 'owner') {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role, warehouseId: 'wh-01' }));
  return render(
    <MemoryRouter initialEntries={[`/supplier-returns/${returnId}`]}>
      <Routes>
        <Route path="/supplier-returns/:id" element={<SupplierReturnDetailPage />} />
        <Route path="/supplier-returns" element={<div>Danh Sách Trả Hàng NCC</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('SupplierReturnDetailPage (M-K19 · UC-97 · UC-100 · M-N28)', () => {
  beforeEach(() => {
    localStorage.clear();
    ownerStore.resetSupplierReturns();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders not found state when return ID does not exist', () => {
    renderDetailPage('ret-non-existent', 'owner');
    expect(screen.getByText(/Không tìm thấy yêu cầu trả hàng/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Về danh sách trả hàng NCC/i })).toBeInTheDocument();
  });

  it('renders full detail view for pending return (ret-01) with lines and partner context', () => {
    renderDetailPage('ret-01', 'owner');

    // Header info & code
    expect(screen.getAllByText('YCTH-2026-0018').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Chờ duyệt/i).length).toBeGreaterThan(0);

    // General cards
    expect(screen.getAllByText('Công ty Cổ phần Đồng Tâm').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Kho Đông Anh').length).toBeGreaterThan(0);
    expect(screen.getByText('BBKĐ-2026-0042')).toBeInTheDocument();

    // Line items table
    expect(screen.getByText(/Gạch Ngoại Thất Đồng Tâm Chống Trơn Cotto 60x60/i)).toBeInTheDocument();
    expect(screen.getByText('LOT-DT-202605-D02')).toBeInTheDocument();

    // Approval Result block showing pending status
    expect(screen.getByText(/Kết Quả Thẩm Định & Phê Duyệt/i)).toBeInTheDocument();
    expect(screen.getByText(/Đang chờ Chủ cửa hàng thẩm định và phê duyệt/i)).toBeInTheDocument();
  });

  it('owner role: displays UC-100 approve & reject actions for pending order and executes approval', async () => {
    renderDetailPage('ret-01', 'owner');

    const approveBtn = screen.getByRole('button', { name: /Phê duyệt \(UC-100\)/i });
    const rejectBtn = screen.getByRole('button', { name: /Từ chối/i });

    expect(approveBtn).toBeInTheDocument();
    expect(rejectBtn).toBeInTheDocument();

    // Open UC-100 modal
    await userEvent.click(approveBtn);
    expect(screen.getByText(/Phê duyệt yêu cầu trả hàng NCC/i)).toBeInTheDocument();
    expect(screen.getByText(/Hình thức bồi thường đối tác/i)).toBeInTheDocument();

    // Submit approval
    const confirmApproveBtn = screen.getByRole('button', { name: /Xác nhận phê duyệt/i });
    await userEvent.click(confirmApproveBtn);

    // Verify order is now approved in store
    const updated = ownerStore.getSupplierReturnById('ret-01');
    expect(updated?.status).toBe('approved');
    expect(updated?.approvedBy).toContain('Chủ cửa hàng');
  });

  it('owner role: rejects pending return with mandatory reason', async () => {
    renderDetailPage('ret-01', 'owner');

    const rejectBtn = screen.getByRole('button', { name: /Từ chối/i });
    await userEvent.click(rejectBtn);

    expect(screen.getByText(/Từ chối yêu cầu trả hàng NCC/i)).toBeInTheDocument();

    // Clicking confirm without reason shows validation error
    const confirmRejectBtn = screen.getByRole('button', { name: /Xác nhận từ chối/i });
    await userEvent.click(confirmRejectBtn);
    expect(screen.getByText('Vui lòng nhập lý do từ chối yêu cầu trả hàng.')).toBeInTheDocument();

    // Type reason
    const textarea = screen.getByPlaceholderText(/VD: Không đủ căn cứ biên bản KCS/i);
    await userEvent.type(textarea, 'Lỗi do va chạm vận chuyển nội bộ kho.');
    await userEvent.click(confirmRejectBtn);

    const updated = ownerStore.getSupplierReturnById('ret-01');
    expect(updated?.status).toBe('rejected');
    expect(updated?.rejectionReason).toContain('Lỗi do va chạm');
  });

  it('warehouse role: executes shipment for approved return (ret-04) via summary confirmation (M-N28)', async () => {
    renderDetailPage('ret-04', 'warehouse');

    // Header should have 'Xuất hàng trả NCC' button
    const shipBtn = screen.getByRole('button', { name: /Xuất hàng trả NCC/i });
    expect(shipBtn).toBeInTheDocument();

    // Click to open shipment dialog
    await userEvent.click(shipBtn);
    expect(screen.getByText(/Xuất hàng trả nhà cung cấp \(M-N28\)/i)).toBeInTheDocument();

    // Click 'Tiếp tục xác nhận'
    const proceedBtn = screen.getByRole('button', { name: /Tiếp tục xác nhận/i });
    await userEvent.click(proceedBtn);

    // Summary confirmation step is shown
    expect(screen.getByText(/Xác nhận tóm tắt xuất hàng trả NCC/i)).toBeInTheDocument();
    expect(screen.getByText(/Thao tác này sẽ cập nhật số lượng tồn kho/i)).toBeInTheDocument();

    // Click final confirm
    const finalConfirmBtn = screen.getByRole('button', { name: /Xác nhận xuất kho & trừ tồn/i });
    await userEvent.click(finalConfirmBtn);

    // Verify order is completed in store
    const updated = ownerStore.getSupplierReturnById('ret-04');
    expect(updated?.status).toBe('completed');
    expect(updated?.shippedBy).toBeDefined();
  });

  it('accountant role: sees print button for approved order and cannot see owner-only approval actions', () => {
    renderDetailPage('ret-04', 'accountant');

    // Accountant sees print button
    expect(screen.getByRole('button', { name: /In phiếu/i })).toBeInTheDocument();

    // Accountant does NOT see owner approve/reject or warehouse ship buttons
    expect(screen.queryByRole('button', { name: /Phê duyệt \(UC-100\)/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Từ chối/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Xuất hàng trả NCC/i })).not.toBeInTheDocument();
  });
});
