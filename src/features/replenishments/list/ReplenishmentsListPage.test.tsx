import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { store } from '@app/store';
import { ReplenishmentsListPage } from './ReplenishmentsListPage';

function renderListPage(role = 'owner') {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role }));
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <ReplenishmentsListPage />
      </MemoryRouter>
    </Provider>,
  );
}

describe('UC-01 View replenishment request list (ReplenishmentsListPage)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders page header and action buttons', async () => {
    renderListPage('owner');

    expect(await screen.findByRole('heading', { name: /Yêu cầu bổ sung hàng/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tạo yêu cầu/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Làm mới/ })).toBeInTheDocument();
  });

  it('displays correct scoping message for owner', async () => {
    renderListPage('owner');
    expect(
      await screen.findByText(/Chủ cửa hàng \(Owner\): Toàn quyền xem yêu cầu bổ sung/i),
    ).toBeInTheDocument();
  });

  it('displays correct scoping message for accountant', async () => {
    renderListPage('accountant');
    expect(
      await screen.findByText(/Kế toán \(Accountant\): Xem các yêu cầu bổ sung trong phạm vi các kho/i),
    ).toBeInTheDocument();
  });

  it('displays correct scoping message for sales staff', async () => {
    renderListPage('sales');
    expect(
      await screen.findByText(/Nhân viên kinh doanh \(Sales\): Chỉ xem các yêu cầu bổ sung do chính mình tạo/i),
    ).toBeInTheDocument();
  });

  it('displays correct scoping message for warehouse staff', async () => {
    renderListPage('warehouse');
    expect(
      await screen.findByText(/Nhân viên kho \(Warehouse\): Chỉ xem các yêu cầu bổ sung do chính mình tạo/i),
    ).toBeInTheDocument();
  });

  it('renders replenishment items loaded from backend API into table', async () => {
    renderListPage('owner');

    // Document number
    expect(await screen.findByText('RR-20261027-0001')).toBeInTheDocument();
    // Warehouse name
    expect(screen.getByText('Kho Hà Nội (Kho Tổng)')).toBeInTheDocument();
    // Product in preview
    expect(screen.getByText('Gạch Prime Khắc Kim 80x80')).toBeInTheDocument();
    // Status tag or tab
    expect(screen.getAllByText('Chờ duyệt').length).toBeGreaterThanOrEqual(1);
  });

  it('switches status tabs properly', async () => {
    renderListPage('owner');

    const approvedTab = await screen.findByRole('tab', { name: 'Đã duyệt' });
    fireEvent.click(approvedTab);
    expect(approvedTab).toHaveAttribute('aria-selected', 'true');

    const draftTab = screen.getByRole('tab', { name: 'Bản nháp' });
    fireEvent.click(draftTab);
    expect(draftTab).toHaveAttribute('aria-selected', 'true');
  });

  it('allows entering a search term for documentNo', async () => {
    renderListPage('owner');

    const searchInput = await screen.findByPlaceholderText(/Tìm mã yêu cầu/);
    fireEvent.change(searchInput, { target: { value: 'RR-2026' } });
    expect(searchInput).toHaveValue('RR-2026');

    const searchBtn = screen.getByRole('button', { name: /Tìm kiếm/ });
    fireEvent.click(searchBtn);
  });
});
