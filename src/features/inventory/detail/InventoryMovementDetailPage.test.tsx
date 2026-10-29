import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { movementStore } from '@features/inventory/movementStore';
import { InventoryMovementDetailPage } from './InventoryMovementDetailPage';

const LocationProbe: React.FC = () => {
  const location = useLocation();
  return (
    <div>
      <span data-testid="probe-pathname">{location.pathname}</span>
    </div>
  );
};

function renderComponent(movementId = 'mov-01') {
  return render(
    <MemoryRouter initialEntries={[`/inventory/movements/${movementId}`]}>
      <Routes>
        <Route path="/inventory/movements/:id" element={<InventoryMovementDetailPage />} />
        <Route
          path="/inventory/movements"
          element={<div data-testid="screen-movements-list">Danh sách biến động tồn</div>}
        />
        <Route path="/lots/:id/trace" element={<LocationProbe />} />
        <Route path="/receipts/:id" element={<LocationProbe />} />
        <Route path="/issue-requests/:id" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('InventoryMovementDetailPage (M-N14 · UC-108)', () => {
  beforeEach(() => {
    localStorage.clear();
    movementStore.resetMovements();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders 404 state when movement id does not exist', () => {
    renderComponent('non-existent-id');

    expect(screen.getByText('Không tìm thấy biến động tồn kho')).toBeInTheDocument();
    expect(
      screen.getByText(/Bản ghi biến động tồn kho không tồn tại hoặc đã bị gỡ bỏ/i),
    ).toBeInTheDocument();

    const backBtn = screen.getByRole('button', { name: /Quay lại danh sách biến động/i });
    expect(backBtn).toBeInTheDocument();
    fireEvent.click(backBtn);

    expect(screen.getByTestId('screen-movements-list')).toBeInTheDocument();
  });

  it('renders full movement details for valid inbound receipt (mov-01)', () => {
    renderComponent('mov-01');

    // 1. Header & Badges
    expect(screen.getAllByText('MV-2026-0128').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Nhập kho').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/10\/10\/2026 14:30/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Kho Hà Nội \(Kho Tổng\)/i).length).toBeGreaterThanOrEqual(1);

    // 2. Buttons in header
    expect(screen.getByRole('button', { name: /Quay lại/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /In phiếu/i })).toBeInTheDocument();

    // 3. KPI Cards
    expect(screen.getByText('+100 hộp')).toBeInTheDocument();
    expect(screen.getByText('+144,0 m²')).toBeInTheDocument();
    expect(screen.getByText('150 hộp')).toBeInTheDocument();
    expect(screen.getByText('216,0 m²')).toBeInTheDocument();
    expect(screen.getByText('240.000 đ')).toBeInTheDocument();
    expect(screen.getByText('+34.560.000 đ')).toBeInTheDocument();

    // 4. Status & Location Transition
    expect(screen.getByText('Chờ xử lý')).toBeInTheDocument();
    expect(screen.getByText('Khả dụng')).toBeInTheDocument();
    expect(screen.getByText('DOCK-01')).toBeInTheDocument();
    expect(screen.getByText('K1-A-01-05')).toBeInTheDocument();
    expect(screen.getByText('Nguyễn Văn Hùng')).toBeInTheDocument();
    expect(screen.getByText('Thủ kho kiểm định')).toBeInTheDocument();
    expect(
      screen.getByText(/Nhập kho lô hàng từ Công ty CP Đồng Tâm theo phiếu nhập PN-2026-0088/i),
    ).toBeInTheDocument();

    // 5. Product & Lot
    expect(screen.getByText('GK-PRI-8080-A1')).toBeInTheDocument();
    expect(screen.getByText('Gạch Lát Nền Prime Khắc Kim Bóng Kiếng')).toBeInTheDocument();
    expect(screen.getByText('Prime Evolution · Gạch lát nền 80x80')).toBeInTheDocument();
    expect(screen.getByText('800 × 800 × 10 mm')).toBeInTheDocument();
    expect(screen.getByText('Loại A1')).toBeInTheDocument();
    expect(screen.getByText('4 viên/hộp (1.44 m²/hộp)')).toBeInTheDocument();

    expect(screen.getByText('LOT-PR-202604-A01')).toBeInTheDocument();
    expect(screen.getByText('Tone B08')).toBeInTheDocument();
    expect(screen.getByText('Calibre C2')).toBeInTheDocument();

    // 6. Source Document
    expect(screen.getByText('PN-2026-0088')).toBeInTheDocument();
    expect(screen.getByText('Phiếu nhập kho')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Xem chi tiết chứng từ gốc/i }),
    ).toBeInTheDocument();
  });

  it('renders outbound issue movement with negative impact (mov-02)', () => {
    renderComponent('mov-02');

    expect(screen.getAllByText('MV-2026-0125').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Xuất kho').length).toBeGreaterThanOrEqual(1);

    // Outbound quantity and negative impact
    expect(screen.getByText('-40 hộp')).toBeInTheDocument();
    expect(screen.getByText('-57,6 m²')).toBeInTheDocument();
    expect(screen.getByText('-13.824.000 đ')).toBeInTheDocument();

    // Status is unchanged: Khả dụng
    expect(screen.getAllByText('Khả dụng').length).toBeGreaterThanOrEqual(1);
  });

  it('renders status transition from available to damaged (mov-07)', () => {
    renderComponent('mov-07');

    expect(screen.getAllByText('MV-2026-0105').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Hư hỏng')).toBeInTheDocument();
    expect(screen.getByText('Khả dụng')).toBeInTheDocument();
    expect(screen.getByText('-2.246.400 đ')).toBeInTheDocument();
  });

  it('navigates back to inventory movements when clicking "Quay lại"', () => {
    renderComponent('mov-01');

    const backButton = screen.getByRole('button', { name: /Quay lại/i });
    fireEvent.click(backButton);

    expect(screen.getByTestId('screen-movements-list')).toBeInTheDocument();
  });

  it('calls window.print when clicking "In phiếu"', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    renderComponent('mov-01');

    const printButton = screen.getByRole('button', { name: /In phiếu/i });
    fireEvent.click(printButton);

    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it('navigates to lot trace screen when clicking "Truy xuất nguồn gốc lô"', () => {
    renderComponent('mov-01');

    const traceButton = screen.getByRole('button', { name: /Truy xuất nguồn gốc lô/i });
    fireEvent.click(traceButton);

    expect(screen.getByTestId('probe-pathname')).toHaveTextContent('/lots/lot-01/trace');
  });

  it('navigates to source document route when clicking "Xem chi tiết chứng từ gốc"', () => {
    renderComponent('mov-01');

    const viewDocButton = screen.getByRole('button', { name: /Xem chi tiết chứng từ gốc/i });
    fireEvent.click(viewDocButton);

    expect(screen.getByTestId('probe-pathname')).toHaveTextContent('/receipts/rec-01');
  });
});

