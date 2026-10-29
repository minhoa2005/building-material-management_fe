import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { inventoryStore } from '@features/inventory/inventoryStore';
import { movementStore } from '@features/inventory/movementStore';
import { ownerStore } from '@shared/lib';
import { LocationDetailPage } from './LocationDetailPage';

const LocationProbe: React.FC = () => {
  const location = useLocation();
  return (
    <div>
      <span data-testid="probe-pathname">{location.pathname}</span>
      <span data-testid="probe-search">{location.search}</span>
    </div>
  );
};

function renderLocationDetailPage(
  locationId = 'loc-01',
  user = {
    role: 'warehouse',
    name: 'Vũ Quốc Dũng (Thủ kho)',
    warehouseId: 'wh-01',
  },
) {
  localStorage.setItem('tile_erp_user', JSON.stringify(user));

  return render(
    <MemoryRouter initialEntries={[`/warehouses/locations/${locationId}`]}>
      <Routes>
        <Route path="/warehouses/locations/:id" element={<LocationDetailPage />} />
        <Route path="/warehouses" element={<LocationProbe />} />
        <Route path="/location-moves" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('LocationDetailPage (M-N18 · UC-42 · Chi Tiết Vị Trí Lưu Trữ)', () => {
  beforeEach(() => {
    localStorage.clear();
    ownerStore.resetLocations();
    inventoryStore.resetBalances();
    movementStore.resetMovements();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders location header, code, status tag, warehouse, and zone', async () => {
    renderLocationDetailPage('loc-01');

    await waitFor(() => {
      expect(screen.getByText(/Chi Tiết Vị Trí/i)).toBeInTheDocument();
    });

    // Code and status tags
    expect(screen.getAllByText('K1-A-01-02').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Đang dùng')).toBeInTheDocument();
    expect(screen.getByText('Kệ Selective (Pallet)')).toBeInTheDocument();

    // Warehouse & zone
    expect(screen.getByText(/Kho Hà Nội \(Kho Tổng\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Khu K1 \(Gạch lát nền\)/i)).toBeInTheDocument();
    expect(screen.getAllByText(/#1/i).length).toBeGreaterThanOrEqual(1);
  });

  it('renders capacity, fill percent progress, and weight safety information', async () => {
    renderLocationDetailPage('loc-01');

    await waitFor(() => {
      expect(screen.getByText(/Sức Chứa & Lấp Đầy/i)).toBeInTheDocument();
    });

    // Capacity & Fill
    expect(screen.getByText('81%')).toBeInTheDocument();
    expect(screen.getByText(/8 Pallet thiết kế/i)).toBeInTheDocument();

    // Weight
    expect(screen.getByText(/Tải Trọng Vị Trí \(kg\)/i)).toBeInTheDocument();
    expect(screen.getByText('Sắp đầy')).toBeInTheDocument();
  });

  it('renders tile warehouse rules for mixing products and protecting tone with no-mix lots', async () => {
    renderLocationDetailPage('loc-01');

    await waitFor(() => {
      expect(screen.getByText(/Quy Tắc Xếp Dỡ & Trộn Lô/i)).toBeInTheDocument();
    });

    expect(screen.getByText('Cho phép')).toBeInTheDocument();
    expect(screen.getByText(/Cấm trộn lô \(Bảo toàn tone\)/i)).toBeInTheDocument();
  });

  it('renders goods stored at location with SKU, lot, tone, calibre, and quantity in boxes and sqm', async () => {
    renderLocationDetailPage('loc-01');

    await waitFor(() => {
      expect(screen.getByText(/Hàng Hoá Đang Lưu Tại Vị Trí/i)).toBeInTheDocument();
    });

    // Product line
    expect(screen.getAllByText('GK-PRI-8080-A1').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Gạch Lát Nền Prime Khắc Kim Bóng Kiếng/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('LOT-PR-202604-A01').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('B08').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('C2').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Khả dụng').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/650 hộp/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/~936.00 m²/i).length).toBeGreaterThanOrEqual(1);
  });

  it('renders In/Out movement history and displays movements', async () => {
    renderLocationDetailPage('loc-01');

    await waitFor(() => {
      expect(screen.getByText('Lịch Sử Ra Vào Vị Trí')).toBeInTheDocument();
    });

    // Movement details
    await waitFor(() => {
      expect(screen.getByText('MV-2026-0130')).toBeInTheDocument();
      expect(screen.getByText('PN-2026-0099')).toBeInTheDocument();
      expect(screen.getAllByText('Nhập vào vị trí').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('+650 hộp').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('Vũ Quốc Dũng').length).toBeGreaterThanOrEqual(1);
    });
  });

  it('navigates to /location-moves with query params when clicking "Tạo phiếu chuyển vị trí từ đây"', async () => {
    renderLocationDetailPage('loc-01');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Tạo phiếu chuyển vị trí từ đây/i })).toBeInTheDocument();
    });

    const moveBtn = screen.getByRole('button', { name: /Tạo phiếu chuyển vị trí từ đây/i });
    fireEvent.click(moveBtn);

    await waitFor(() => {
      expect(screen.getByTestId('probe-pathname')).toHaveTextContent('/location-moves');
      expect(screen.getByTestId('probe-search')).toHaveTextContent('fromLocationId=loc-01');
      expect(screen.getByTestId('probe-search')).toHaveTextContent('fromLocationCode=K1-A-01-02');
    });
  });

  it('displays warning alert when warehouse staff accesses location of another warehouse', async () => {
    // loc-07 belongs to wh-02 (Kho Đông Anh), while user is assigned to wh-01 (Kho Hà Nội)
    renderLocationDetailPage('loc-07', {
      role: 'warehouse',
      name: 'Vũ Quốc Dũng',
      warehouseId: 'wh-01',
    });

    await waitFor(() => {
      expect(screen.getByText(/Kho ngoài phân công/i)).toBeInTheDocument();
      expect(
        screen.getByText(/Vị trí thuộc kho ngoài quyền phụ trách trực tiếp/i),
      ).toBeInTheDocument();
    });
  });

  it('renders not found state when location ID does not exist', async () => {
    renderLocationDetailPage('non-existent-loc');

    await waitFor(() => {
      expect(screen.getByText(/Không tìm thấy vị trí lưu trữ/i)).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /Quay lại danh sách kho & vị trí/i }),
      ).toBeInTheDocument();
    });
  });
});

