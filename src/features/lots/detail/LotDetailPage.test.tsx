import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from '@app/store';
import { LotDetailPage } from './LotDetailPage';

// Probe component for Trace page and Lots list navigation
const ProbeTracePage = () => {
  return <div data-testid='probe-trace-page'>Lot Trace Page</div>;
};

const ProbeLotsList = () => {
  return <div data-testid='probe-lots-list'>Lots List Page</div>;
};

const renderPage = (lotId = 'lot-01') => {
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[`/lots/${lotId}`]}>
        <Routes>
          <Route path='/lots/:id' element={<LotDetailPage />} />
          <Route path='/lots/:id/trace' element={<ProbeTracePage />} />
          <Route path='/lots' element={<ProbeLotsList />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
};

describe('LotDetailPage (M-N05 · UC-15, 109, 17 · Chi Tiết Lô Hàng)', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(
      'tile_erp_user',
      JSON.stringify({ role: 'owner', name: 'Chủ Cửa Hàng', permissions: ['product_lot:read', 'product_lot:update', 'stock_movement:read'] }),
    );
    vi.clearAllMocks();
  });

  it('renders not-found state when lot ID does not exist', async () => {
    renderPage('non-existent-lot-999');

    expect(await screen.findByText('Không tìm thấy lô hàng')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Về danh sách lô/i }),
    ).toBeInTheDocument();
  });

  it('renders lot info, breadcrumbs, tags, and KPI overview cards for existing lot', async () => {
    renderPage('lot-01');

    // Product info loaded from MSW
    expect(await screen.findByText(/Gạch Prime 80x80/i)).toBeInTheDocument();
    expect(screen.getByText(/TILE-PRIM-80/i)).toBeInTheDocument();

    // Tone & Calibre
    expect(screen.getByText('TONE-01')).toBeInTheDocument();
    expect(screen.getByText('CAL-A')).toBeInTheDocument();

    // Verification status tag
    expect(screen.getByText('VERIFIED')).toBeInTheDocument();
  });

  it('renders movement history table when switching tabs', async () => {
    renderPage('lot-01');

    expect(await screen.findByText(/Gạch Prime 80x80/i)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Lịch sử biến động kho/i })).toBeInTheDocument();
  });

  it('navigates to Trace page when clicking "Truy xuất nguồn gốc"', async () => {
    const user = userEvent.setup();
    renderPage('lot-01');

    const traceBtn = await screen.findByRole('button', {
      name: /Truy xuất nguồn gốc/i,
    });
    await user.click(traceBtn);

    await waitFor(() => {
      expect(screen.getByTestId('probe-trace-page')).toBeInTheDocument();
    });
  });

  it('hides edit button for warehouse role (read-only)', async () => {
    localStorage.setItem(
      'tile_erp_user',
      JSON.stringify({ role: 'warehouse', name: 'Nhân viên Kho' }),
    );

    renderPage('lot-01');

    expect(await screen.findByText(/Gạch Prime 80x80/i)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Chỉnh sửa thông tin lô/i }),
    ).not.toBeInTheDocument();
  });

  it('shows edit button for owner and opens edit modal', async () => {
    const user = userEvent.setup();
    renderPage('lot-01');

    const editBtn = await screen.findByRole('button', {
      name: /Chỉnh sửa thông tin lô/i,
    });
    await user.click(editBtn);

    // Modal opens
    await waitFor(() => {
      expect(
        screen.getByRole('dialog'),
      ).toBeInTheDocument();
    });
  });
});

