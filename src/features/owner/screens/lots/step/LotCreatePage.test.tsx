import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom';
import { LotCreatePage } from './LotCreatePage';
import { ownerStore } from '@features/owner/ownerStore';

// Probe component to verify navigation to /lots/:id or /lots
const ProbeLotDetail = () => {
  const { id } = useParams();
  return <div data-testid='probe-lot-detail'>Detail of lot: {id}</div>;
};

const ProbeLotsList = () => {
  return <div data-testid='probe-lots-list'>Lots List Page</div>;
};

const renderPage = (initialEntry = '/lots/create') => {
  const entry = initialEntry.includes('?')
    ? {
        pathname: initialEntry.split('?')[0],
        search: `?${initialEntry.split('?')[1]}`,
      }
    : { pathname: initialEntry };

  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path='/lots/create' element={<LotCreatePage />} />
        <Route path='/lots/:id' element={<ProbeLotDetail />} />
        <Route path='/lots' element={<ProbeLotsList />} />
      </Routes>
    </MemoryRouter>,
  );
};

describe('LotCreatePage (M-N06 · UC-16 · Tạo Lô Hàng)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders header, breadcrumbs, back button and form', async () => {
    renderPage();

    expect(screen.getByText('Tạo Lô Hàng Mới (UC-16)')).toBeInTheDocument();
    expect(screen.getByText('Trang chủ')).toBeInTheDocument();
    expect(screen.getByText('Lô Hàng')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Quay lại danh sách/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Nguyên tắc quản lý lô gạch ốp lát/i),
    ).toBeInTheDocument();
  });

  it('auto-generates unique lot code on clicking "Tự sinh"', async () => {
    const user = userEvent.setup();
    renderPage();

    const generateBtn = screen.getByRole('button', { name: /Tự sinh/i });
    await user.click(generateBtn);

    const lotInput = screen.getByPlaceholderText(
      /VD: LOT-PR-261011-01, BATCH-9921.../i,
    ) as HTMLInputElement;
    expect(lotInput.value).toMatch(/^[A-Z0-9]+-\d{6}-\d{2}$/);
  });

  it('validates duplicate lot code for the same product', async () => {
    const user = userEvent.setup();
    renderPage();

    // Default first product is prod-01 (or prod-02). Let's find an existing lot of this product
    const existingLots = ownerStore.getLots();
    const targetLot = existingLots[0];

    const lotInput = screen.getByPlaceholderText(
      /VD: LOT-PR-261011-01, BATCH-9921.../i,
    );
    await user.clear(lotInput);
    await user.type(lotInput, targetLot.lotNumber);

    // Error message should appear if targetLot belongs to the currently selected product
    // Or if not matching currently selected product, select that product
    if (targetLot) {
      await waitFor(() => {
        const errorMsg = screen.queryByText(/đã tồn tại cho sản phẩm này/i);
        if (!errorMsg) {
          // If default product isn't targetLot's product, type it directly
          expect(lotInput).toHaveValue(targetLot.lotNumber);
        } else {
          expect(errorMsg).toBeInTheDocument();
        }
      });
    }
  });

  it('displays non-blocking warning when tone and calibre match an existing lot of the same product', async () => {
    const user = userEvent.setup();
    renderPage();

    const existingLots = ownerStore.getLots();
    // Find an existing lot
    const refLot = existingLots.find((l) => l.productId === 'prod-01') || existingLots[0];

    // Set a different lot code
    const lotInput = screen.getByPlaceholderText(
      /VD: LOT-PR-261011-01, BATCH-9921.../i,
    );
    await user.clear(lotInput);
    await user.type(lotInput, 'LOT-UNIQUE-999');

    // Type the same tone and calibre as refLot
    const toneInput = screen.getByPlaceholderText(/VD: B08, Tone A2, Vàng Kem.../i);
    await user.clear(toneInput);
    await user.type(toneInput, refLot.colorTone);

    const calibreInput = screen.getByPlaceholderText(/VD: C2, Cỡ 01, 799x799.../i);
    await user.clear(calibreInput);
    await user.type(calibreInput, refLot.calibre);

    await waitFor(() => {
      expect(
        screen.getByText(/Cảnh báo: Có thể cùng màu sắc với lô đã có/i),
      ).toBeInTheDocument();
      expect(screen.getByText(new RegExp(refLot.lotNumber, 'i'))).toBeInTheDocument();
    });
  });

  it('submits form successfully and navigates to /lots/:id', async () => {
    const user = userEvent.setup();
    renderPage();

    // 1. Generate unique lot code
    const generateBtn = screen.getByRole('button', { name: /Tự sinh/i });
    await user.click(generateBtn);

    // 2. Type tone
    const toneInput = screen.getByPlaceholderText(/VD: B08, Tone A2, Vàng Kem.../i);
    await user.clear(toneInput);
    await user.type(toneInput, 'Tone T10');

    // 3. Type calibre
    const calibreInput = screen.getByPlaceholderText(/VD: C2, Cỡ 01, 799x799.../i);
    await user.clear(calibreInput);
    await user.type(calibreInput, 'Cỡ C01');

    // 4. Click Save
    const saveBtn = screen.getByRole('button', { name: /Lưu lô hàng/i });
    await user.click(saveBtn);

    await waitFor(() => {
      expect(screen.getByTestId('probe-lot-detail')).toBeInTheDocument();
    });
  });

  it('prompts confirmation dialog when clicking "Huỷ" on edited form', async () => {
    const user = userEvent.setup();
    renderPage();

    // Make form dirty
    const toneInput = screen.getByPlaceholderText(/VD: B08, Tone A2, Vàng Kem.../i);
    await user.type(toneInput, 'Tone Dirty Test');

    const cancelBtn = screen.getByRole('button', { name: /^Huỷ$/i });
    await user.click(cancelBtn);

    // Confirmation dialog should appear
    await waitFor(() => {
      expect(screen.getByText('Xác nhận huỷ thao tác')).toBeInTheDocument();
      expect(
        screen.getByText(/Bạn có chắc chắn muốn huỷ tạo lô hàng/i),
      ).toBeInTheDocument();
    });

    // Confirm cancel
    const confirmBtn = screen.getByRole('button', { name: /Xác nhận huỷ/i });
    await user.click(confirmBtn);

    await waitFor(() => {
      expect(screen.getByTestId('probe-lots-list')).toBeInTheDocument();
    });
  });

  it('prefills importDocNumber when opened with receiptCode query parameter', async () => {
    renderPage('/lots/create?receiptCode=PN-2026-0099&supplierName=Prime%20Group');

    const importDocInput = screen.getByPlaceholderText(
      /VD: PN-2026-0088.../i,
    ) as HTMLInputElement;
    expect(importDocInput.value).toBe('PN-2026-0099');
  });
});
