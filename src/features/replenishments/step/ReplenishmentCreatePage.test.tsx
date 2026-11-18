import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@test/msw/server';
import { store } from '@app/store';
import { ReplenishmentCreatePage } from './ReplenishmentCreatePage';

function renderCreatePage(role: string, permissions: string[] = []) {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role, permissions, name: 'Nhân viên kho' }));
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
      screen.getByText('Bạn chưa có quyền tạo đề nghị nhập hàng.'),
    ).toBeInTheDocument();
  });

  it('blocks owner role with 403', () => {
    renderCreatePage('owner');
    expect(
      screen.getByText('Bạn chưa có quyền tạo đề nghị nhập hàng.'),
    ).toBeInTheDocument();
  });

  it('renders creation form for warehouse role', async () => {
    renderCreatePage('warehouse', ['replenishment_request:create']);
    expect(await screen.findByText('Kho nhận hàng')).toBeInTheDocument();
    expect(screen.getByText('Ngày cần hàng')).toBeInTheDocument();
    expect(screen.getByText('Lý do bổ sung chung')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lưu nháp/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gửi duyệt/i })).toBeInTheDocument();
  });

  it('renders creation form for sales role', async () => {
    renderCreatePage('sales', ['replenishment_request:create']);
    expect(await screen.findByText('Kho nhận hàng')).toBeInTheDocument();
  });

  it('navigates back to the previous page or falls back to /replenishments when opened directly', async () => {
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', permissions: ['replenishment_request:create'] }));
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/dashboard', '/replenishments/create']}>
          <Routes>
            <Route path="/dashboard" element={<div>Dashboard Page</div>} />
            <Route path="/replenishments/create" element={<ReplenishmentCreatePage />} />
            <Route path="/replenishments" element={<div>Replenishments List Page</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Quay lại/i }));
    expect(await screen.findByText('Dashboard Page')).toBeInTheDocument();

    cleanup();
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/replenishments/create']}>
          <Routes>
            <Route path="/replenishments/create" element={<ReplenishmentCreatePage />} />
            <Route path="/replenishments" element={<div>Replenishments List Page</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Quay lại/i }));
    expect(await screen.findByText('Replenishments List Page')).toBeInTheDocument();
  });

  it('blocks edit mode with 403 when lacking replenishment_request:update permission', () => {
    localStorage.setItem(
      'tile_erp_user',
      JSON.stringify({ role: 'accountant', permissions: ['replenishment_request:read'] }),
    );
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/replenishments/671e00000000000000000001/edit']}>
          <Routes>
            <Route path="/replenishments/:id/edit" element={<ReplenishmentCreatePage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByText('Bạn chưa có quyền sửa đề nghị nhập hàng.')).toBeInTheDocument();
  });

  it('loads a DRAFT replenishment in edit mode and shows revision note when REVISION_REQUIRED', async () => {
    const { mockReplenishmentDetail } = await import('@test/msw/handlers');
    server.use(
      http.get('*/replenishments/:id', () =>
        HttpResponse.json({
          success: true,
          data: {
            ...mockReplenishmentDetail,
            id: '671e00000000000000000201',
            documentNo: 'RR-EDIT-001',
            workflowStatus: 'REVISION_REQUIRED',
            latestDecision: {
              id: 'dec-rev-1',
              documentVersion: 1,
              isForCurrentVersion: true,
              decisionKind: 'REPLENISHMENT_APPROVAL',
              decision: 'REVISE',
              requestedBy: { id: 'u1', fullName: 'Nguyễn Văn Kho' },
              decidedBy: { id: 'owner-1', fullName: 'Chủ Cửa Hàng' },
              decidedAt: '2026-10-28T10:00:00.000Z',
              reason: 'Vui lòng giảm bớt số lượng gạch 80x80',
            },
          },
        }),
      ),
    );

    localStorage.setItem(
      'tile_erp_user',
      JSON.stringify({
        role: 'warehouse',
        permissions: ['replenishment_request:read', 'replenishment_request:update'],
      }),
    );

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/replenishments/671e00000000000000000201/edit']}>
          <Routes>
            <Route path="/replenishments/:id/edit" element={<ReplenishmentCreatePage />} />
            <Route path="/replenishments/:id" element={<div>Replenishment Detail Page</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    expect(
      await screen.findByRole('heading', { name: /Cập nhật đề nghị nhập hàng · RR-EDIT-001/ }),
    ).toBeInTheDocument();
    expect(screen.getByText('Yêu cầu chỉnh sửa từ chủ cửa hàng')).toBeInTheDocument();
    expect(screen.getByText('Vui lòng giảm bớt số lượng gạch 80x80')).toBeInTheDocument();
    expect(screen.getByLabelText('Lý do bổ sung chung')).toHaveValue(
      mockReplenishmentDetail.triggerReason,
    );
    expect(screen.getByRole('button', { name: /(?:save\s+)?Lưu$/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Quay lại/i }));
    expect(await screen.findByText('Replenishment Detail Page')).toBeInTheDocument();
  });

  it('blocks editing when replenishment is already SUBMITTED', async () => {
    const { mockReplenishmentDetail } = await import('@test/msw/handlers');
    server.use(
      http.get('*/replenishments/:id', () =>
        HttpResponse.json({
          success: true,
          data: {
            ...mockReplenishmentDetail,
            id: '671e00000000000000000202',
            documentNo: 'RR-SUBMITTED-001',
            workflowStatus: 'SUBMITTED',
          },
        }),
      ),
    );

    localStorage.setItem(
      'tile_erp_user',
      JSON.stringify({
        role: 'warehouse',
        permissions: ['replenishment_request:read', 'replenishment_request:update'],
      }),
    );

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/replenishments/671e00000000000000000202/edit']}>
          <Routes>
            <Route path="/replenishments/:id/edit" element={<ReplenishmentCreatePage />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    expect(await screen.findByText('Không thể chỉnh sửa đề nghị này')).toBeInTheDocument();
  });
});
