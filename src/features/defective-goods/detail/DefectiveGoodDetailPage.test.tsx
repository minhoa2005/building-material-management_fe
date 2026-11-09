import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DefectiveGoodDetailPage } from './DefectiveGoodDetailPage';
import { defectiveGoodStore } from '@features/defective-goods/defectiveGoodStore';

// Location probe component to inspect navigated search params in tests
const LocationProbe: React.FC = () => {
  const location = useLocation();
  return (
    <div>
      <span data-testid="probe-pathname">{location.pathname}</span>
      <span data-testid="probe-search">{location.search}</span>
    </div>
  );
};

function renderComponent(goodId = 'dg-01', role = 'warehouse') {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({ role, name: 'Nguyễn Văn Hùng (Thủ Kho)' }),
  );
  return render(
    <MemoryRouter initialEntries={[`/defective-goods/${goodId}`]}>
      <Routes>
        <Route path="/defective-goods/:id" element={<DefectiveGoodDetailPage />} />
        <Route path="/defective-goods" element={<div data-testid="screen-defective-goods-list">Danh sách hàng lỗi</div>} />
        <Route path="/lots/:id/trace" element={<LocationProbe />} />
        <Route path="/supplier-returns/create" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('DefectiveGoodDetailPage (M-N12 · UC-52, 109)', () => {
  beforeEach(() => {
    localStorage.clear();
    defectiveGoodStore.resetDefectiveGoods();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders not found state when defective good id does not exist', () => {
    renderComponent('non-existent-id');

    expect(screen.getByText('Không tìm thấy hồ sơ hàng lỗi')).toBeInTheDocument();
    expect(
      screen.getByText(/Không tìm thấy dữ liệu hàng lỗi với mã hoặc ID "non-existent-id"/i),
    ).toBeInTheDocument();

    const backBtn = screen.getByRole('button', { name: /Quay lại danh sách hàng lỗi/i });
    expect(backBtn).toBeInTheDocument();
    fireEvent.click(backBtn);

    expect(screen.getByTestId('screen-defective-goods-list')).toBeInTheDocument();
  });

  it('renders full details for valid defective good dg-01', () => {
    renderComponent('dg-01');

    // 1. Header & Badges
    expect(screen.getByText('HL-2026-0042')).toBeInTheDocument();
    expect(screen.getByText(/M-N12 • UC-52, 109/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Chờ xử lý/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Hỏng hoàn toàn/i).length).toBeGreaterThanOrEqual(1);

    // 2. Action buttons
    expect(screen.getByRole('button', { name: /Truy xuất nguồn gốc lô/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Đề xuất trả NCC/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Đề xuất điều chỉnh/i })).toBeInTheDocument();

    // 3. KPI Metrics
    expect(screen.getByText('18')).toBeInTheDocument();
    expect(screen.getByText('(25.92 m²)')).toBeInTheDocument();
    expect(screen.getByText('6.220.800 đ')).toBeInTheDocument();
    expect(screen.getByText('K1-HL-01')).toBeInTheDocument();

    // 4. Product & Lot Card
    expect(screen.getByText('GK-PRI-8080-A1')).toBeInTheDocument();
    expect(screen.getByText('Gạch Lát Nền Prime Khắc Kim Bóng Kiếng')).toBeInTheDocument();
    expect(screen.getByText('LOT-PR-202604-A01')).toBeInTheDocument();
    expect(screen.getByText(/Tone B08/i)).toBeInTheDocument();
    expect(screen.getByText(/Cal C2/i)).toBeInTheDocument();

    // 5. Evidence Photos (preview cards)
    expect(screen.getByText('Mẻ góc và nứt cạnh viền gạch')).toBeInTheDocument();
    expect(screen.getByText('Hiện trường xếp dỡ kiện hàng trên xe')).toBeInTheDocument();
    expect(screen.getByText('Tem lô hàng và nhãn phụ bị rách')).toBeInTheDocument();

    // 6. Source Document & Supplier
    expect(screen.getByText('PN-2026-0088')).toBeInTheDocument();
    expect(screen.getByText('Công ty Cổ phần Đồng Tâm')).toBeInTheDocument();
    expect(screen.getAllByText(/Nguyễn Văn Hùng \(KCS Kho Tổng\)/i).length).toBeGreaterThanOrEqual(1);

    // 7. Resolution & Timeline
    expect(screen.getByText(/Tiến Trình & Lịch Sử Xử Lý/i)).toBeInTheDocument();
    expect(screen.getByText(/Phát hiện sự cố/i)).toBeInTheDocument();
    expect(screen.getByText(/Phát hiện kiện hàng bị nứt vỡ/i)).toBeInTheDocument();
  });

  it('navigates to lot trace screen when clicking "Truy xuất nguồn gốc lô"', () => {
    renderComponent('dg-01');

    const traceButtons = screen.getAllByRole('button', { name: /Truy xuất nguồn gốc lô/i });
    expect(traceButtons.length).toBeGreaterThanOrEqual(1);

    fireEvent.click(traceButtons[0]);

    expect(screen.getByTestId('probe-pathname')).toHaveTextContent('/lots/lot-01/trace');
  });

  it('navigates to supplier return create screen with prefilled query params when clicking "Đề xuất trả NCC"', () => {
    renderComponent('dg-01');

    const returnBtn = screen.getByRole('button', { name: /Đề xuất trả NCC/i });
    fireEvent.click(returnBtn);

    expect(screen.getByTestId('probe-pathname')).toHaveTextContent('/supplier-returns/create');
    const searchString = screen.getByTestId('probe-search').textContent || '';
    const params = new URLSearchParams(searchString);

    expect(params.get('defectiveGoodId')).toBe('dg-01');
    expect(params.get('supplierId')).toBe('sup-01');
    expect(params.get('productId')).toBe('prod-01');
    expect(params.get('lotNumber')).toBe('LOT-PR-202604-A01');
    expect(params.get('boxes')).toBe('18');
  });

  it('opens CreateAdjustmentModal with prefilled values when clicking "Đề xuất điều chỉnh"', async () => {
    renderComponent('dg-01');

    const adjustBtn = screen.getByRole('button', { name: /Đề xuất điều chỉnh/i });
    fireEvent.click(adjustBtn);

    // Modal should be opened
    expect(
      await screen.findByText(/Lập phiếu điều chỉnh tồn kho mới/i),
    ).toBeInTheDocument();

    // Verify modal contains prefilled source doc code
    await waitFor(() => {
      expect(screen.getByDisplayValue('HL-2026-0042')).toBeInTheDocument();
    });
  });

  it('successfully updates resolution timeline when adjustment proposal is submitted', async () => {
    renderComponent('dg-01');

    // Open adjustment modal
    const adjustBtn = screen.getByRole('button', { name: /Đề xuất điều chỉnh/i });
    fireEvent.click(adjustBtn);

    expect(
      await screen.findByText(/Lập phiếu điều chỉnh tồn kho mới/i),
    ).toBeInTheDocument();

    // Wait for prefill to settle
    await waitFor(() => {
      expect(screen.getByDisplayValue('HL-2026-0042')).toBeInTheDocument();
    });

    // Submit adjustment inside modal
    const submitBtn = screen.getByRole('button', { name: /Lập phiếu & Gửi phê duyệt/i });
    fireEvent.click(submitBtn);

    // A proposal remains pending until the Owner decides it.
    await waitFor(() => {
      expect(
        screen.getByText(/Đã lập phiếu đề xuất điều chỉnh tồn kho \/ xuất huỷ hao hụt; chờ Owner phê duyệt\. Chưa ghi nhận biến động tồn kho\./i),
      ).toBeInTheDocument();
    });
  });
});

