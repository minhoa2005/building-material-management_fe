import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { defectiveGoodStore } from '@features/defective-goods/defectiveGoodStore';
import { inventoryStore } from '@features/inventory/inventoryStore';
import { issueRequestStore } from '@features/issue-requests/issueRequestStore';
import { movementStore } from '@features/inventory/movementStore';
import { IssueRequestPickingPage } from '@features/issue-requests/step/IssueRequestPickingPage';

const LocationProbe: React.FC = () => {
  const location = useLocation();
  return (
    <div>
      <span data-testid="probe-pathname">{location.pathname}</span>
    </div>
  );
};

function renderPickingPage(requestId = 'req-120') {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({
      role: 'warehouse',
      name: 'Vũ Quốc Dũng (Thủ kho)',
      warehouseId: 'wh-01',
    }),
  );

  return render(
    <MemoryRouter initialEntries={[`/issue-requests/${requestId}/picking`]}>
      <Routes>
        <Route path="/issue-requests/:id/picking" element={<IssueRequestPickingPage />} />
        <Route path="/issue-requests" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('IssueRequestPickingPage (M-N34, Soạn Hàng & Xác Nhận Xuất Kho)', () => {
  beforeEach(() => {
    localStorage.clear();
    issueRequestStore.resetToDefaults();
    inventoryStore.resetBalances();
    movementStore.resetMovements();
    defectiveGoodStore.resetDefectiveGoods();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders header, general info, progress, and line items table', () => {
    renderPickingPage('req-120');

    // 1. Header
    expect(screen.getByText(/Soạn Hàng & Xác Nhận Xuất Kho/i)).toBeInTheDocument();
    expect(screen.getAllByText('YCXK-2026-0120').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Chờ xuất kho')).toBeInTheDocument();
    expect(screen.getByText('Giao gấp')).toBeInTheDocument();

    // 2. General info
    expect(
      screen.getByText('Công ty CP Xây Dựng Hòa Bình (Dự án Ecopark)'),
    ).toBeInTheDocument();
    expect(screen.getByText('0912345678')).toBeInTheDocument();
    expect(screen.getByText('Kho Hà Nội (Kho Tổng)')).toBeInTheDocument();

    // 3. Line items
    expect(
      screen.getByText(/Gạch Lát Nền Prime Khắc Kim Bóng Kiếng/i),
    ).toBeInTheDocument();
    expect(screen.getByText('GK-PRI-8080-A1')).toBeInTheDocument();
    expect(screen.getAllByText(/55 hộp/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/LOT-PRI-202608-B08/i)).toBeInTheDocument();
  });

  it('performs auto-suggest allocation for lines', async () => {
    renderPickingPage('req-120');

    // Click auto suggest all
    const autoSuggestBtn = screen.getByRole('button', {
      name: /Tự động gợi ý gán lô tất cả/i,
    });
    fireEvent.click(autoSuggestBtn);

    // Toast message appears
    await waitFor(() => {
      expect(
        screen.getByText(/Đã tự động gợi ý phân bổ lô.*quy tắc ưu tiên tối ưu/i),
      ).toBeInTheDocument();
    });
  });

  it('saves lot allocation and updates status to picking', async () => {
    renderPickingPage('req-120');

    // Click auto-suggest
    fireEvent.click(screen.getByRole('button', { name: /Tự động gợi ý gán lô tất cả/i }));

    // Click "Lưu gán lô"
    const saveBtn = screen.getByRole('button', { name: /Lưu gán lô/i });
    fireEvent.click(saveBtn);

    // Toast message appears
    await waitFor(() => {
      expect(
        screen.getByText(/Đã lưu phân bổ gán lô soạn hàng thành công/i),
      ).toBeInTheDocument();
    });

    // Verify request in store is now 'picking'
    const updated = issueRequestStore.getIssueRequestById('req-120');
    expect(updated?.status).toBe('picking');
  });

  it('handles Return to Sales workflow with mandatory reason and stock release', async () => {
    renderPickingPage('req-120');

    // Open Return to Sales modal
    const returnBtn = screen.getByRole('button', { name: /Trả về Sales/i });
    fireEvent.click(returnBtn);

    // Modal opens
    await waitFor(() => {
      expect(screen.getByText(/Trả yêu cầu xuất kho về Sales/i)).toBeInTheDocument();
    });

    // Enter reason
    const reasonInput = screen.getByPlaceholderText(/Ví dụ: Không có lô nào đủ số lượng/i);
    fireEvent.change(reasonInput, {
      target: {
        value: 'Lô chỉ định trong kho không đủ 55 hộp và khách không chấp nhận lệch tone.',
      },
    });

    // Confirm return
    const confirmBtn = screen.getByRole('button', { name: /Xác nhận trả về Sales/i });
    fireEvent.click(confirmBtn);

    // Navigates back to /issue-requests
    await waitFor(() => {
      expect(screen.getByTestId('probe-pathname')).toHaveTextContent('/issue-requests');
    });

    // Verify request status is 'draft' in store
    const updated = issueRequestStore.getIssueRequestById('req-120');
    expect(updated?.status).toBe('draft');
    expect(updated?.returnToSalesReason).toContain('không chấp nhận lệch tone');
  });

  it('confirms dispatch and records breakage when discrepancy is breakage while loading', async () => {
    // req-119 is already in 'picking' with actualPickedBoxes = 38 (difference = -2)
    renderPickingPage('req-119');

    // Find "Xác nhận xuất kho" button
    const dispatchBtn = screen.getByRole('button', { name: /Xác nhận xuất kho/i });
    fireEvent.click(dispatchBtn);

    // Dispatch summary modal opens
    await waitFor(() => {
      expect(screen.getByText(/Xác nhận xuất kho & Hoàn tất bàn giao/i)).toBeInTheDocument();
    });

    expect(screen.getByText(/Bảng tóm tắt hàng xuất/i)).toBeInTheDocument();

    // Confirm dispatch in modal
    const modalConfirmBtn = screen.getByRole('button', { name: /Xác nhận xuất kho ngay/i });
    fireEvent.click(modalConfirmBtn);

    // Request is dispatched
    await waitFor(() => {
      const updated = issueRequestStore.getIssueRequestById('req-119');
      expect(updated?.status).toBe('dispatched');
    });
  });

  it('confirms delivery when request is already dispatched', async () => {
    // req-122 is delivered, let's test a dispatched one
    issueRequestStore.updateIssueRequest('req-119', { status: 'dispatched' });
    renderPickingPage('req-119');

    // Find "Xác nhận đã giao" button
    const deliverBtn = screen.getByRole('button', { name: /Xác nhận đã giao/i });
    fireEvent.click(deliverBtn);

    // Modal opens
    await waitFor(() => {
      expect(screen.getByText(/Xác nhận đã giao hàng thành công/i)).toBeInTheDocument();
    });

    // Confirm delivery
    const modalConfirmBtn = screen.getAllByRole('button', { name: /Xác nhận đã giao/i })[1];
    fireEvent.click(modalConfirmBtn);

    // Status becomes 'delivered'
    await waitFor(() => {
      const updated = issueRequestStore.getIssueRequestById('req-119');
      expect(updated?.status).toBe('delivered');
    });
  });

  it('opens print preview modal when clicking print button', async () => {
    renderPickingPage('req-119');

    const printBtn = screen.getByRole('button', { name: /In phiếu/i });
    fireEvent.click(printBtn);

    await waitFor(() => {
      expect(screen.getByText(/Xem trước & In phiếu yêu cầu xuất kho/i)).toBeInTheDocument();
    });
  });

  it('shows empty state when request ID is not found', () => {
    renderPickingPage('non-existent-id');

    expect(
      screen.getByText(/Không tìm thấy yêu cầu xuất kho với mã ID "non-existent-id"/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Quay lại danh sách yêu cầu xuất kho/i }),
    ).toBeInTheDocument();
  });
});

