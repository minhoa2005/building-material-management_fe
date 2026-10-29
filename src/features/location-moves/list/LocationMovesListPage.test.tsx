import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { LocationMovesListPage } from './LocationMovesListPage';
import { locationMoveStore } from '@features/location-moves/locationMoveStore';

// Location probe for verifying route navigation
const LocationProbe = () => {
  const location = useLocation();
  return <div data-testid='probe-location'>{location.pathname}</div>;
};

const renderPage = (initialEntry = '/location-moves', state?: unknown) => {
  const entry = initialEntry.includes('?')
    ? {
        pathname: initialEntry.split('?')[0],
        search: `?${initialEntry.split('?')[1]}`,
        state,
      }
    : { pathname: initialEntry, state };

  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path='/location-moves' element={<LocationMovesListPage />} />
        <Route path='/location-moves/:id' element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
};

describe('LocationMovesListPage (M-N19 · UC-57 · Quản Lý Chuyển Vị Trí Trong Kho)', () => {
  beforeEach(() => {
    locationMoveStore.reset();
    vi.clearAllMocks();
  });

  it('renders header, breadcrumbs, and 4 KPI summary cards', async () => {
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('Quản Lý Chuyển Vị Trí Trong Kho')).toBeInTheDocument();
    });

    expect(screen.getByText('Trang chủ')).toBeInTheDocument();
    expect(screen.getByText(/Lập phiếu điều chuyển vị trí kệ hàng/i)).toBeInTheDocument();

    // 4 KPI cards
    expect(screen.getByText('Tổng số phiếu chuyển')).toBeInTheDocument();
    expect(screen.getByText('Đang thực hiện')).toBeInTheDocument();
    expect(screen.getByText('Đã hoàn tất')).toBeInTheDocument();
    expect(screen.getByText('Tổng số lượng luân chuyển')).toBeInTheDocument();
  });

  it('renders table with required 7 columns and default location moves', async () => {
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('LM-2026-0045')).toBeInTheDocument();
    });

    // 7 Columns
    expect(screen.getByText('Mã phiếu')).toBeInTheDocument();
    expect(screen.getByText('Ngày lập')).toBeInTheDocument();
    expect(screen.getByText('Kho thực hiện')).toBeInTheDocument();
    expect(screen.getByText('Số dòng')).toBeInTheDocument();
    expect(screen.getByText('Tổng số lượng')).toBeInTheDocument();
    expect(screen.getByText('Người thực hiện')).toBeInTheDocument();
    expect(screen.getByText('Trạng thái')).toBeInTheDocument();

    // Row data
    expect(screen.getAllByText('Kho Hà Nội (Kho Tổng)')[0]).toBeInTheDocument();
    expect(screen.getAllByText('1 dòng')[0]).toBeInTheDocument();
    expect(screen.getByText(/50/)).toBeInTheDocument();
    expect(screen.getAllByText(/Lê Văn Thắng/)[0]).toBeInTheDocument();
    expect(screen.getAllByText('Đang chuyển')[0]).toBeInTheDocument();
  });

  it('filters moves by quick status tabs (Tất cả / Đang chuyển / Hoàn tất / Nháp / Đã huỷ)', async () => {
    const user = userEvent.setup();
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('LM-2026-0045')).toBeInTheDocument();
    });

    // Click "Hoàn tất" tab
    const completedTab = screen.getByRole('tab', { name: /Hoàn tất/i });
    await user.click(completedTab);

    await waitFor(() => {
      expect(screen.getByText('LM-2026-0042')).toBeInTheDocument();
    });
    // LM-2026-0045 is in_progress, so it should not appear
    expect(screen.queryByText('LM-2026-0045')).not.toBeInTheDocument();

    // Click "Đang chuyển" tab
    const inProgressTab = screen.getByRole('tab', { name: /Đang chuyển/i });
    await user.click(inProgressTab);

    await waitFor(() => {
      expect(screen.getByText('LM-2026-0045')).toBeInTheDocument();
    });
    expect(screen.queryByText('LM-2026-0042')).not.toBeInTheDocument();
  });

  it('filters moves via SearchFilterInput', async () => {
    const user = userEvent.setup();
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('LM-2026-0045')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/Tìm mã phiếu, người tạo, SKU, vị trí/i);
    await user.type(searchInput, 'LM-2026-0042');

    await waitFor(() => {
      expect(screen.getByText('LM-2026-0042')).toBeInTheDocument();
      expect(screen.queryByText('LM-2026-0045')).not.toBeInTheDocument();
    });
  });

  it('navigates to detail page /location-moves/:id when clicking a row', async () => {
    const user = userEvent.setup();
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('LM-2026-0045')).toBeInTheDocument();
    });

    // Click the code or row
    await user.click(screen.getByText('LM-2026-0045'));

    await waitFor(() => {
      expect(screen.getByTestId('probe-location')).toHaveTextContent('/location-moves/lm-01');
    });
  });

  it('opens CreateLocationMoveDrawer when clicking "Tạo phiếu chuyển vị trí"', async () => {
    const user = userEvent.setup();
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('Quản Lý Chuyển Vị Trí Trong Kho')).toBeInTheDocument();
    });

    const createBtn = screen.getByRole('button', { name: /Tạo phiếu chuyển vị trí/i });
    await user.click(createBtn);

    await waitFor(() => {
      expect(screen.getByText(/Tạo Phiếu Chuyển Vị Trí Trong Kho \(UC-57\)/i)).toBeInTheDocument();
      expect(screen.getByText('1. Thông Tin Phiếu Chuyển')).toBeInTheDocument();
      expect(screen.getByText(/2. Danh Sách Tuyến Chuyển Hàng/i)).toBeInTheDocument();
    });
  });

  it('auto opens CreateLocationMoveDrawer when prefill search parameters are passed', async () => {
    renderPage('/location-moves?fromLocationId=loc-01&fromLocationCode=K1-A-01-02');

    await waitFor(() => {
      expect(screen.getByText(/Tạo Phiếu Chuyển Vị Trí Trong Kho \(UC-57\)/i)).toBeInTheDocument();
    });
  });

  it('opens AdvancedSearchDrawer and filters by warehouse and destination location', async () => {
    const user = userEvent.setup();
    renderPage();

    await waitFor(() => {
      expect(screen.getByText('LM-2026-0045')).toBeInTheDocument();
    });

    // Click the filter slider icon button
    const filterBtn = screen.getByRole('button', { name: /Tìm kiếm nâng cao/i });
    await user.click(filterBtn);

    await waitFor(() => {
      expect(screen.getByText('Bộ Lọc Chuyển Vị Trí Nâng Cao')).toBeInTheDocument();
    });

    // Input destination location
    const toLocInput = screen.getByPlaceholderText(/Ví dụ: K1-A-01-02, HCM-A-01-01/i);
    await user.type(toLocInput, 'K1-A-01-02');

    // Click apply
    const applyBtn = screen.getByRole('button', { name: /Áp dụng/i });
    await user.click(applyBtn);

    await waitFor(() => {
      expect(screen.getByText(/Đang lọc theo:/i)).toBeInTheDocument();
      expect(screen.getByText(/Đích: K1-A-01-02/i)).toBeInTheDocument();
    });
  });
});

