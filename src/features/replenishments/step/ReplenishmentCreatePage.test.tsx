import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { store } from '@app/store';
import { ReplenishmentCreatePage } from './ReplenishmentCreatePage';

function renderCreatePage(role = 'warehouse') {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role, name: 'Nhân viên kho' }));
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/replenishments/create']}>
        <ReplenishmentCreatePage />
      </MemoryRouter>
    </Provider>,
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

  it('blocks accountant role with 403', () => {
    renderCreatePage('accountant');
    expect(
      screen.getByText('Chỉ nhân viên Kho (Warehouse) hoặc Kinh doanh (Sales) mới có quyền tạo yêu cầu bổ sung hàng.'),
    ).toBeInTheDocument();
  });

  it('blocks owner role with 403', () => {
    renderCreatePage('owner');
    expect(
      screen.getByText('Chỉ nhân viên Kho (Warehouse) hoặc Kinh doanh (Sales) mới có quyền tạo yêu cầu bổ sung hàng.'),
    ).toBeInTheDocument();
  });

  it('renders creation form for warehouse role', async () => {
    renderCreatePage('warehouse');
    expect(await screen.findByText('Kho nhận hàng')).toBeInTheDocument();
    expect(screen.getByText('Ngày cần hàng')).toBeInTheDocument();
    expect(screen.getByText('Lý do bổ sung chung')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lưu nháp/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gửi duyệt ngay/i })).toBeInTheDocument();
  });

  it('renders creation form for sales role', async () => {
    renderCreatePage('sales');
    expect(await screen.findByText('Kho nhận hàng')).toBeInTheDocument();
  });
});
