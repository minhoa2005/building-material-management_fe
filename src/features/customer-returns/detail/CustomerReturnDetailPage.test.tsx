import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CustomerReturnDetailPage } from './CustomerReturnDetailPage';
import { customerReturnStore } from '@features/customer-returns/customerReturnStore';

function renderComponent(returnId = 'ret-01', role = 'accountant') {
  const names = {
    accountant: 'Nguyễn Thị Lan (Kế toán)',
    warehouse: 'Vũ Quốc Dũng (Thủ kho)',
    sales: 'Trần Thị Thu Trang (Sales)',
    owner: 'Chủ cửa hàng',
  };
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({ role, name: names[role as keyof typeof names] || 'Nhân viên', warehouseId: 'wh-01' }),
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

function seedInspectedEligibleReturn() {
  const current = customerReturnStore.getCustomerReturnById('ret-02');
  if (!current) throw new Error('Expected seeded customer return ret-02');
  customerReturnStore.updateCustomerReturn('ret-02', {
    status: 'inspected',
    items: current.items.map((item) => ({
      ...item,
      receivedBoxes: 2,
      receivedLoosePieces: 0,
      totalReceivedBoxes: 2,
      totalReceivedSqm: 3.84,
      actualTotalAmount: 940800,
      actualCondition: 'damaged',
      installationStatus: 'UNUSED',
      damageCause: 'SUPPLIER',
      deadlineStatus: 'WITHIN',
      deadlineReference: 'Verified delivery terms, section 6',
      assessmentReason: 'Damage was recorded on delivery before customer installation.',
      eligibilityStatus: 'CASE_REVIEW',
    })),
  });
}

describe('CustomerReturnDetailPage', () => {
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

  it('keeps accountant detail read-only without a simulated accounting action', () => {
    renderComponent('ret-01', 'accountant');

    expect(screen.getByText(/Phiếu Trả Hàng PTH-2026-0001/i)).toBeInTheDocument();
    expect(screen.getByText('Đã nhận lại')).toBeInTheDocument();
    expect(screen.getByText('Anh Trần Hữu Tuấn (Biệt thự Ciputra)')).toBeInTheDocument();
    expect(screen.getByText('YCXK-2026-0122')).toBeInTheDocument();
    expect(screen.getAllByText(/LOT-VIG-202609-C12/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole('button', { name: /hạch toán giảm doanh thu/i })).not.toBeInTheDocument();
  });

  it('shows edit button for sales staff when return is draft', () => {
    renderComponent('ret-03', 'sales');

    expect(screen.getByText(/Phiếu Trả Hàng PTH-2026-0003/i)).toBeInTheDocument();
    expect(screen.getByText('Nháp')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sửa phiếu/i })).toBeInTheDocument();
  });

  it('records warehouse inspection without rejecting or posting store stock', async () => {
    renderComponent('ret-02', 'warehouse');

    expect(screen.getByText('Chờ kho xác nhận')).toBeInTheDocument();
    const inspectButton = screen.getByRole('button', { name: /Ghi nhận kiểm tra/i });
    expect(screen.queryByRole('button', { name: /Từ chối yêu cầu/i })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Thực nhận hộp PR-VIG-8080-M1/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Lý do kiểm tra PR-VIG-8080-M1/i), {
      target: { value: 'Inspected and counted at receiving dock.' },
    });
    fireEvent.click(inspectButton);

    expect(await screen.findByText(/Ghi Nhận Kiểm Tra Hàng Khách Trả/i)).toBeInTheDocument();
    expect(screen.getByText(/tồn cửa hàng và kế toán chưa thay đổi/i)).toBeInTheDocument();
    const submitButton = within(screen.getByRole('dialog')).getByRole('button', { name: /Ghi nhận kiểm tra$/i });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('Đã kiểm tra · chờ Sales')).toBeInTheDocument();
    });
    expect(customerReturnStore.getCustomerReturnById('ret-02')?.status).toBe('inspected');
  });

  it('lets Sales decide an inspected, D6 case-review return with a recorded reason', async () => {
    seedInspectedEligibleReturn();
    renderComponent('ret-02', 'sales');

    fireEvent.click(screen.getByRole('button', { name: /Chấp nhận trả hàng/i }));
    expect(screen.getByText(/Quyết Định Chấp Nhận Trả Hàng/i)).toBeInTheDocument();
    const reason = screen.getByPlaceholderText(/Nêu căn cứ chấp nhận hoặc phê duyệt ngoại lệ/i);
    fireEvent.change(reason, { target: { value: 'Delivery damage is in scope after evidence review.' } });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Chấp nhận trả hàng$/i }));

    await waitFor(() => {
      expect(screen.getByText('Đã chấp nhận · chờ nhập kho')).toBeInTheDocument();
    });
    expect(customerReturnStore.getCustomerReturnById('ret-02')?.status).toBe('accepted');
  });

  it('lets a different Owner approve an eligible exception with a recorded reason', async () => {
    seedInspectedEligibleReturn();
    renderComponent('ret-02', 'owner');

    fireEvent.click(screen.getByRole('button', { name: /Phê duyệt ngoại lệ/i }));
    expect(screen.getByText(/Phê Duyệt Ngoại Lệ Trả Hàng/i)).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(/Nêu căn cứ chấp nhận hoặc phê duyệt ngoại lệ/i), {
      target: { value: 'Owner reviewed the verified delivery evidence.' },
    });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Phê duyệt ngoại lệ$/i }));

    await waitFor(() => {
      expect(screen.getByText('Đã chấp nhận · chờ nhập kho')).toBeInTheDocument();
    });
    expect(customerReturnStore.getCustomerReturnById('ret-02')?.status).toBe('accepted');
  });

  it('requires Sales to give a reason when rejecting an inspected return', async () => {
    seedInspectedEligibleReturn();
    renderComponent('ret-02', 'sales');

    fireEvent.click(screen.getByRole('button', { name: /Từ chối yêu cầu/i }));
    expect(screen.getAllByText(/Từ Chối Yêu Cầu Trả Hàng/i).length).toBeGreaterThan(0);
    const submitButton = screen.getByRole('button', { name: /Xác nhận từ chối yêu cầu/i });
    fireEvent.click(submitButton);
    expect(customerReturnStore.getCustomerReturnById('ret-02')?.status).toBe('inspected');

    fireEvent.change(screen.getByPlaceholderText(/Nêu căn cứ từ chối theo thông tin kiểm tra/i), {
      target: { value: 'The request does not meet the verified return terms.' },
    });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('Từ chối yêu cầu trả')).toBeInTheDocument();
    });
    expect(customerReturnStore.getPreviouslyReturnedBoxes('req-120', 'line-120-1')).toBe(2);
  });
});
