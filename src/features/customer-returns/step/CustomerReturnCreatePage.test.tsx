import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CustomerReturnCreatePage } from './CustomerReturnCreatePage';
import { customerReturnStore } from '@features/customer-returns/customerReturnStore';
import { issueRequestStore } from '@features/issue-requests/issueRequestStore';

function renderComponent(initialState?: Record<string, unknown>, search = '') {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({
      role: 'sales',
      name: 'Trần Thị Thu Trang',
    }),
  );

  return render(
    <MemoryRouter
      initialEntries={[
        {
          pathname: `/returns/create${search}`,
          state: initialState,
        },
      ]}
    >
      <Routes>
        <Route path="/returns/create" element={<CustomerReturnCreatePage />} />
        <Route path="/returns" element={<div>Trang Danh Sách Hàng Khách Trả</div>} />
        <Route path="/issue-requests/:id" element={<div>Trang Chi Tiết YCXK</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('CustomerReturnCreatePage (M-S08 · UC-92)', () => {
  beforeEach(() => {
    localStorage.clear();
    customerReturnStore.resetToDefaults();
    issueRequestStore.resetToDefaults();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders header, group 1 fields, empty table guide when no request is selected, and summary strip', () => {
    renderComponent();

    // Header & Badge
    expect(screen.getByRole('heading', { name: 'Ghi Nhận Hàng Khách Trả' })).toBeInTheDocument();
    expect(screen.getByText('UC-70')).toBeInTheDocument();
    expect(screen.getByText(/Thời hạn đổi trả sẽ được xác minh theo chứng từ/i)).toBeInTheDocument();

    // Group 1 Fields
    expect(screen.getByText(/Nhóm 1 — Thông Tin Phiếu Trả Hàng/i)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /Chọn khách hàng/i })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /Chọn yêu cầu xuất gốc/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Ngày khách trả hàng/i)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /Chọn kho nhận lại/i })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /Lý do trả chính/i })).toBeInTheDocument();

    // Empty table guide
    expect(
      screen.getByText(/Vui lòng chọn Yêu cầu xuất kho gốc ở Nhóm 1 để nạp danh sách sản phẩm/i),
    ).toBeInTheDocument();

    // Summary strip buttons
    expect(screen.getByRole('button', { name: /Lưu nháp/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gửi cho kho xác nhận/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Huỷ/i })).toBeInTheDocument();
  });

  it('prefills customer, warehouse, and line items when sourceIssueRequest is passed in navigation state', async () => {
    const deliveredRequest = issueRequestStore.getIssueRequestById('req-122');
    expect(deliveredRequest).toBeDefined();

    renderComponent({ sourceIssueRequest: deliveredRequest });

    // Customer and Request info loaded
    await waitFor(() => {
      expect(
        screen.getByText(/Xuất ngày 2026-10-06 tại Kho Hà Nội \(Kho Tổng\)/i),
      ).toBeInTheDocument();
    });

    // Group 2 Table populated with line items
    expect(screen.getByText('GK-VIG-6060-A1')).toBeInTheDocument();
    expect(
      screen.getByText('Gạch Lát Nền Viglacera Calacatta Marble'),
    ).toBeInTheDocument();
    expect(screen.getByText('LOT-VIG-202607-V12')).toBeInTheDocument();

    // Issued quantity
    expect(screen.getByText('40 hộp')).toBeInTheDocument();
  });

  it('automatically locks proposedHandling to scrap when condition is set to damaged', async () => {
    const deliveredRequest = issueRequestStore.getIssueRequestById('req-122');
    renderComponent({ sourceIssueRequest: deliveredRequest });

    await waitFor(() => {
      expect(screen.getByText('GK-VIG-6060-A1')).toBeInTheDocument();
    });

    // Condition select
    const conditionSelect = screen.getByRole('combobox', {
      name: /Tình trạng hàng GK-VIG-6060-A1/i,
    });
    fireEvent.mouseDown(conditionSelect);

    // Choose "Hư hỏng (vỡ, mẻ, lỗi)"
    const damagedOption = await screen.findByText('Hư hỏng (vỡ, mẻ, lỗi)');
    fireEvent.click(damagedOption);

    // Verify lock notice appears
    await waitFor(() => {
      expect(screen.getByText(/Khoá do hàng bị hư hỏng/i)).toBeInTheDocument();
    });
  });

  it('requires at least 1 photo when mainReason is broken and submitting to warehouse', async () => {
    const deliveredRequest = issueRequestStore.getIssueRequestById('req-122');
    renderComponent({ sourceIssueRequest: deliveredRequest });

    await waitFor(() => {
      expect(screen.getByText('GK-VIG-6060-A1')).toBeInTheDocument();
    });

    // Change mainReason to "Vỡ / mẻ khi giao"
    const reasonSelect = screen.getByRole('combobox', { name: /Lý do trả chính/i });
    fireEvent.mouseDown(reasonSelect);

    const brokenOption = await screen.findByText('Vỡ / mẻ khi giao');
    fireEvent.click(brokenOption);

    // Notice that photo is required
    expect(
      screen.getByText(
        /Lý do này bắt buộc phải có ít nhất 1 hình ảnh hiện trạng đính kèm/i,
      ),
    ).toBeInTheDocument();

    // Click "Gửi cho kho xác nhận" without photos
    const submitBtn = screen.getByRole('button', { name: /Gửi cho kho xác nhận/i });
    fireEvent.click(submitBtn);

    // Error message appears
    await waitFor(() => {
      expect(
        screen.getByText(
          /Bắt buộc tải lên ít nhất 1 hình ảnh hiện trạng đối với lý do Vỡ \/ Lỗi sản xuất \/ Lệch tone/i,
        ),
      ).toBeInTheDocument();
    });

    // Click quick sample photo button
    const samplePhotoBtn = screen.getByRole('button', { name: /\+ Ảnh gạch nứt vỡ/i });
    fireEvent.click(samplePhotoBtn);

    // Image preview should be present
    expect(screen.getByAltText(/Hiện trạng 1/i)).toBeInTheDocument();

    // Now submit to warehouse succeeds
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /In phiếu trả hàng/i }),
      ).toBeInTheDocument();
    });
  });

  it('saves draft successfully without requiring photos', async () => {
    const deliveredRequest = issueRequestStore.getIssueRequestById('req-122');
    renderComponent({ sourceIssueRequest: deliveredRequest });

    await waitFor(() => {
      expect(screen.getByText('GK-VIG-6060-A1')).toBeInTheDocument();
    });

    const saveDraftBtn = screen.getByRole('button', { name: /Lưu nháp/i });
    fireEvent.click(saveDraftBtn);

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /In phiếu trả hàng/i }),
      ).toBeInTheDocument();
    });

    // Open print preview modal
    const printBtn = screen.getByRole('button', { name: /In phiếu trả hàng/i });
    fireEvent.click(printBtn);

    expect(
      screen.getByText(/BIÊN BẢN GHI NHẬN HÀNG KHÁCH TRẢ/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /In biên bản/i }),
    ).toBeInTheDocument();
  });
});

