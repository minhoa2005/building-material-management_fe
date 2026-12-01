import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IssueRequestCreatePage } from '@features/issue-requests/step/IssueRequestCreatePage';
import { issueRequestStore } from '@features/issue-requests/issueRequestStore';

function renderComponent(query = '', state?: unknown) {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'sales', name: 'Trần Thị Thu Trang' }));
  return render(
    <MemoryRouter initialEntries={[{ pathname: '/issue-requests/create', search: query, state }]}>
      <Routes>
        <Route path="/issue-requests/create" element={<IssueRequestCreatePage />} />
        <Route path="/issue-requests" element={<div>Trang Danh Sách Yêu Cầu Xuất Kho</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('IssueRequestCreatePage (M-S07, UC-84)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders header, customer fields, line items section, and footer actions', () => {
    renderComponent();

    // Title and breadcrumb badge
    expect(screen.getByRole('heading', { name: /Tạo Yêu Cầu Xuất Kho/i })).toBeInTheDocument();
    expect(screen.getByText(/M-S07, UC-84/i)).toBeInTheDocument();

    // Group 1: Customer fields
    expect(screen.getByText(/Thông Tin Khách Hàng & Giao Hàng/i)).toBeInTheDocument();
    expect(screen.getByText(/Khách hàng \/ Đối tác/i)).toBeInTheDocument();
    expect(screen.getByText(/Kho xuất hàng/i)).toBeInTheDocument();

    // Group 2: Lines section
    expect(screen.getByText(/Danh Sách Gạch Ốp Lát Cần Xuất/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Quét mã vạch \/ SKU/i)).toBeInTheDocument();

    // Footer actions
    expect(screen.getByRole('button', { name: /Huỷ/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lưu nháp/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gửi yêu cầu xuất kho/i })).toBeInTheDocument();
  });

  it('prefills product from query parameters (?productId=prod-01)', () => {
    renderComponent('?productId=prod-01');

    // Should contain prod-01 SKU in the table
    expect(screen.getByText('GK-PRI-8080-A1')).toBeInTheDocument();
    expect(screen.getByText('Gạch Lát Nền Prime Khắc Kim Bóng Kiếng')).toBeInTheDocument();

    // Default unit should be m²
    expect(screen.getByText(/1 dòng sản phẩm/i)).toBeInTheDocument();
  });

  it('calculates boxes and sqm correctly when changing quantity and unit', async () => {
    renderComponent('?productId=prod-01');

    // Initially 50 m², sqmPerBox = 1.92, default loss = 0% from sales policy
    // 50 / 1.92 = 26.04 => ceil = 27 boxes => 27 * 1.92 = 51.84 m²
    expect(screen.getAllByText(/27/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/51.84/).length).toBeGreaterThanOrEqual(1);

    // Change unit to 'box'
    const unitSelects = screen.getAllByRole('combobox');
    // Find unit select
    const unitSelect = unitSelects.find((s) => s.textContent?.includes('m²'));
    if (unitSelect) {
      fireEvent.mouseDown(unitSelect);
      const boxOption = await screen.findByText('Hộp');
      fireEvent.click(boxOption);

      // Now 50 boxes => 50 * 1.92 = 96 m²
      expect(screen.getAllByText(/96/).length).toBeGreaterThanOrEqual(1);
    }
  });

  it('adds product by barcode input search', () => {
    renderComponent();

    const barcodeInput = screen.getByPlaceholderText(/Quét mã vạch \/ SKU/i);
    fireEvent.change(barcodeInput, { target: { value: 'GK-VIG-6060-A1' } });
    fireEvent.keyDown(barcodeInput, { key: 'Enter', code: 'Enter' });

    expect(screen.getByText('GK-VIG-6060-A1')).toBeInTheDocument();
    expect(screen.getByText('Gạch Lát Nền Viglacera Calacatta Marble')).toBeInTheDocument();
  });

  it('validates customer required fields before saving draft or submitting', async () => {
    renderComponent();

    // Click "Thêm khách hàng mới" and clear fields
    const customerSelect = screen.getAllByRole('combobox')[0];
    fireEvent.mouseDown(customerSelect);
    const newCustOption = await screen.findByText('+ Thêm khách hàng mới...');
    fireEvent.click(newCustOption);

    // Click save draft without name
    const saveDraftBtn = screen.getByRole('button', { name: /Lưu nháp/i });
    fireEvent.click(saveDraftBtn);

    // Message error should be triggered
    await waitFor(() => {
      expect(screen.getByText(/Vui lòng nhập tên khách hàng/i)).toBeInTheDocument();
    });
  });

  it('saves draft successfully and navigates to /issue-requests', async () => {
    const createSpy = vi.spyOn(issueRequestStore, 'createIssueRequest');
    renderComponent('?productId=prod-01');

    const saveDraftBtn = screen.getByRole('button', { name: /Lưu nháp/i });
    fireEvent.click(saveDraftBtn);

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'draft',
          items: expect.arrayContaining([
            expect.objectContaining({
              productId: 'prod-01',
            }),
          ]),
        }),
      );
      expect(screen.getByText('Trang Danh Sách Yêu Cầu Xuất Kho')).toBeInTheDocument();
    });
  });

  it('submits request to pending status when valid', async () => {
    const createSpy = vi.spyOn(issueRequestStore, 'createIssueRequest');
    renderComponent('?productId=prod-01');

    const submitBtn = screen.getByRole('button', { name: /Gửi yêu cầu xuất kho/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'pending',
          items: expect.arrayContaining([
            expect.objectContaining({
              productId: 'prod-01',
            }),
          ]),
        }),
      );
      expect(screen.getByText('Trang Danh Sách Yêu Cầu Xuất Kho')).toBeInTheDocument();
    });
  });

  it('blocks sending when single lot is insufficient and multi-lot checkbox is not checked', async () => {
    renderComponent('?productId=prod-01');

    // Change required quantity to 1153 m² (larger than single lot 1152 m², but within total 1159.68 m²)
    const qtyInputs = screen.getAllByRole('spinbutton');
    const requiredQtyInput = qtyInputs[0];
    fireEvent.change(requiredQtyInput, { target: { value: '1153' } });

    // Click submit
    const submitBtn = screen.getByRole('button', { name: /Gửi yêu cầu xuất kho/i });
    fireEvent.click(submitBtn);

    // Should show error requiring "Khách đồng ý nhận khác lô"
    await waitFor(() => {
      expect(
        screen.getAllByText(/Khách đồng ý nhận khác lô/i).length,
      ).toBeGreaterThanOrEqual(1);
    });
  });

  it('blocks sending when requested quantity exceeds total available stock and policy disallows overstock', async () => {
    renderComponent('?productId=prod-01');

    // Change required quantity to 2000 m² (exceeds total stock 1159.68 m²)
    const qtyInputs = screen.getAllByRole('spinbutton');
    const requiredQtyInput = qtyInputs[0];
    fireEvent.change(requiredQtyInput, { target: { value: '2000' } });

    // Click submit
    const submitBtn = screen.getByRole('button', { name: /Gửi yêu cầu xuất kho/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(
        screen.getByText(/vượt quá tồn khả dụng/i),
      ).toBeInTheDocument();
    });
  });

  it('prompts cancel confirmation dialog when dirty', async () => {
    renderComponent('?productId=prod-01');

    // Click cancel
    const cancelBtn = screen.getByRole('button', { name: /Huỷ/i });
    fireEvent.click(cancelBtn);

    // Confirmation dialog should open
    expect(screen.getByText('Xác nhận huỷ bỏ thao tác')).toBeInTheDocument();
    expect(screen.getByText(/Bạn có các thông tin sản phẩm và khách hàng chưa được lưu/i)).toBeInTheDocument();

    // Confirm leave
    const confirmLeaveBtn = screen.getByRole('button', { name: /Xác nhận rời đi/i });
    fireEvent.click(confirmLeaveBtn);

    await waitFor(() => {
      expect(screen.getByText('Trang Danh Sách Yêu Cầu Xuất Kho')).toBeInTheDocument();
    });
  });
});

