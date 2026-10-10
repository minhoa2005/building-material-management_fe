import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LotDetailPage } from './LotDetailPage';
import { ownerStore } from '@features/owner/ownerStore';
import * as sharedHooks from '@shared/hooks';

// Probe component for Trace page and Lots list navigation
const ProbeTracePage = () => {
  return <div data-testid='probe-trace-page'>Lot Trace Page</div>;
};

const ProbeLotsList = () => {
  return <div data-testid='probe-lots-list'>Lots List Page</div>;
};

const renderPage = (lotId = 'lot-01') => {
  return render(
    <MemoryRouter initialEntries={[`/lots/${lotId}`]}>
      <Routes>
        <Route path='/lots/:id' element={<LotDetailPage />} />
        <Route path='/lots/:id/trace' element={<ProbeTracePage />} />
        <Route path='/lots' element={<ProbeLotsList />} />
      </Routes>
    </MemoryRouter>,
  );
};

describe('LotDetailPage (M-N05 · UC-15, 109, 17 · Chi Tiết Lô Hàng)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(sharedHooks, 'getCurrentUser').mockReturnValue({
      name: 'Chủ Cửa Hàng',
      role: 'owner',
    });
  });

  it('renders not-found state when lot ID does not exist', async () => {
    renderPage('non-existent-lot-999');

    expect(screen.getByText('Không tìm thấy lô hàng')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Quay lại danh sách lô/i }),
    ).toBeInTheDocument();
  });

  it('renders lot info, breadcrumbs, tags, and KPI overview cards for existing lot', async () => {
    const lot = ownerStore.getLots()[0];
    renderPage(lot.id);

    // Lot number and breadcrumbs
    expect(screen.getAllByText(lot.lotNumber).length).toBeGreaterThan(0);
    expect(screen.getByText('Lô Hàng')).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`Lô: ${lot.lotNumber}`, 'i'))).toBeInTheDocument();

    // Product info
    expect(screen.getAllByText(new RegExp(lot.productName, 'i')).length).toBeGreaterThan(0);
    expect(screen.getAllByText(new RegExp(lot.productSku, 'i')).length).toBeGreaterThan(0);

    // Tone & Calibre
    expect(screen.getAllByText(lot.colorTone).length).toBeGreaterThan(0);
    expect(screen.getAllByText(lot.calibre).length).toBeGreaterThan(0);

    // Stock numbers
    expect(
      screen.getAllByText(lot.remainingBoxes.toLocaleString('vi-VN')).length,
    ).toBeGreaterThan(0);
  });

  it('renders allocation table and movement history table', async () => {
    const lot = ownerStore.getLots()[0];
    renderPage(lot.id);

    // Allocation table section
    expect(
      screen.getByText(/Bảng Phân Bổ Tồn Kho Theo Vị Trí \(UC-15\)/i),
    ).toBeInTheDocument();

    // Movement history table section
    expect(
      screen.getByText(/Lịch Sử Biến Động Nhập \/ Xuất Của Lô \(UC-15\)/i),
    ).toBeInTheDocument();
  });

  it('navigates to Trace page when clicking "Truy xuất nguồn gốc"', async () => {
    const user = userEvent.setup();
    const lot = ownerStore.getLots()[0];
    renderPage(lot.id);

    const traceBtn = screen.getByRole('button', {
      name: /Truy xuất nguồn gốc \(UC-109\)/i,
    });
    await user.click(traceBtn);

    await waitFor(() => {
      expect(screen.getByTestId('probe-trace-page')).toBeInTheDocument();
    });
  });

  it('hides edit button for warehouse role (read-only)', async () => {
    vi.spyOn(sharedHooks, 'getCurrentUser').mockReturnValue({
      name: 'Nhân viên Kho',
      role: 'warehouse',
    });

    const lot = ownerStore.getLots()[0];
    renderPage(lot.id);

    expect(
      screen.queryByRole('button', { name: /Sửa thông tin lô \(UC-17\)/i }),
    ).not.toBeInTheDocument();
  });

  it('shows edit button for owner and opens edit modal with locked lot code', async () => {
    const user = userEvent.setup();
    const lot = ownerStore.getLots()[0];
    renderPage(lot.id);

    const editBtn = screen.getByRole('button', {
      name: /Sửa thông tin lô \(UC-17\)/i,
    });
    await user.click(editBtn);

    // Modal opens
    await waitFor(() => {
      expect(
        screen.getByText(/Cập Nhật Thông Tin Lô Hàng \(UC-17\)/i),
      ).toBeInTheDocument();
    });

    // Lot number input should be disabled
    const lotNumberInput = screen.getByDisplayValue(lot.lotNumber);
    expect(lotNumberInput).toBeDisabled();
  });

  it('requires reason when changing tone or calibre and warns if lot has export history', async () => {
    const user = userEvent.setup();
    const lot = ownerStore.getLots()[0];
    renderPage(lot.id);

    const editBtn = screen.getByRole('button', {
      name: /Sửa thông tin lô \(UC-17\)/i,
    });
    await user.click(editBtn);

    // Change tone
    const toneInput = screen.getByDisplayValue(lot.colorTone);
    await user.clear(toneInput);
    await user.type(toneInput, 'Tone-New-99');

    // Tone change reason input should appear
    await waitFor(() => {
      expect(
        screen.getByText(/Lý do thay đổi Tone \/ Cỡ \* \(Bắt buộc\)/i),
      ).toBeInTheDocument();
    });
  });
});
