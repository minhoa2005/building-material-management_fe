import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ownerStore } from '../../../ownerStore';
import { ReplenishmentCreatePage } from './ReplenishmentCreatePage';

function renderCreatePage(role = 'accountant') {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role, name: 'Kế toán viên' }));
  return render(
    <MemoryRouter initialEntries={['/replenishments/create']}>
      <ReplenishmentCreatePage />
    </MemoryRouter>,
  );
}

describe('ReplenishmentCreatePage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('blocks non-accountant roles with 403', () => {
    renderCreatePage('owner');
    expect(screen.getByText('Bạn không có quyền tạo yêu cầu bổ sung.')).toBeInTheDocument();
  });

  it('renders creation form and headers for accountants', () => {
    renderCreatePage('accountant');
    expect(screen.getByText('Tạo yêu cầu bổ sung hàng')).toBeInTheDocument();
    expect(screen.getByText('Ngày yêu cầu')).toBeInTheDocument();
    expect(screen.getByText('Kho áp dụng')).toBeInTheDocument();
    expect(screen.getByText('Mức ưu tiên')).toBeInTheDocument();
    expect(screen.getByText('Lý do bổ sung')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gợi ý từ tồn dưới mức tối thiểu/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lưu nháp/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gửi duyệt/i })).toBeInTheDocument();
  });

  it('populates low stock suggestions when clicked', async () => {
    renderCreatePage('accountant');
    const suggestBtn = screen.getByRole('button', { name: /Gợi ý từ tồn dưới mức tối thiểu/i });
    fireEvent.click(suggestBtn);

    const lowStockProducts = ownerStore.getProducts().filter((p) => p.currentStockSqm < p.minStockSqm);
    if (lowStockProducts.length > 0) {
      await waitFor(() => {
        expect(screen.getByText(/Dòng 1/)).toBeInTheDocument();
      });
    }
  });
});
