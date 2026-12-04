import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PurchaseOrdersListPage } from '@features/purchase-orders/list/PurchaseOrdersListPage';
import { http, HttpResponse } from 'msw';
import { server } from '@test/msw/server';

function renderPage(url = '/purchase-orders', role = 'accountant', warehouseId = 'wh-01') {
  const permissions = ['purchase_order:read', ...(role === 'accountant'
    ? ['purchase_order:create', 'supplier:read', 'replenishment_request:read'] : [])];
  localStorage.setItem('tile_erp_user', JSON.stringify({ role, warehouseId, permissions }));
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/purchase-orders" element={<PurchaseOrdersListPage />} />
          <Route path="/purchase-orders/:id" element={<div data-testid="po-detail">PO Detail Page</div>} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

describe('PurchaseOrdersListPage', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders table columns and loads purchase orders from API', async () => {
    renderPage();

    expect(screen.getByRole('columnheader', { name: /Số đơn mua/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Nhà cung cấp/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Kho nhận/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Ngày dự kiến giao/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Dòng hàng & Tiến độ nhận/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Trạng thái/i })).toBeInTheDocument();

    expect(await screen.findByRole('link', { name: 'PO-202610-001' })).toBeInTheDocument();
    expect(screen.getByText('Công ty Cổ phần Prime Group')).toBeInTheDocument();
  });

  it('renders filter controls properly', () => {
    renderPage();

    expect(screen.getByPlaceholderText(/Tìm theo số đơn mua/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tìm kiếm/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Làm mới/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Xóa lọc/i })).toBeInTheDocument();
  });

  it('navigates to detail page when following the PO code link', async () => {
    renderPage();

    const poLink = await screen.findByRole('link', { name: 'PO-202610-001' });
    await userEvent.click(poLink);

    expect(screen.getByTestId('po-detail')).toBeInTheDocument();
  });

  it('renders Create Purchase Order button for accountant and opens modal', async () => {
    renderPage('/purchase-orders', 'accountant');

    const createBtn = await screen.findByRole('button', { name: /Tạo đơn/i });
    expect(createBtn).toBeInTheDocument();

    await userEvent.click(createBtn);

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getAllByText(/Đề nghị nhập hàng/i).length).toBeGreaterThanOrEqual(1);
  });

  it('does not render Create Purchase Order button for warehouse role', async () => {
    const catalogue = vi.fn();
    const supplierOptions = vi.fn();
    server.use(
      http.get('*/suppliers/names', () => { catalogue(); return HttpResponse.json({}, { status: 403 }); }),
      http.get('*/purchase-orders/supplier-options', () => {
        supplierOptions();
        return HttpResponse.json({ success: true, data: [{ id: 'supplier-1', code: 'HIST', name: 'Nhà cung cấp lịch sử' }] });
      }),
    );
    store.dispatch(baseApi.util.resetApiState());
    renderPage('/purchase-orders', 'warehouse');
    await vi.waitFor(() => expect(supplierOptions).toHaveBeenCalled());
    expect(catalogue).not.toHaveBeenCalled();

    await screen.findByRole('link', { name: 'PO-202610-001' });
    expect(screen.queryByRole('button', { name: /Tạo đơn mua hàng/i })).not.toBeInTheDocument();
  });

  it('switches status tabs, syncs URL query, and sends status filter to API', async () => {
    const requests: Array<{ status: string | null; page: string | null }> = [];
    server.use(
      http.get('*/purchase-orders', ({ request }) => {
        const params = new URL(request.url).searchParams;
        requests.push({ status: params.get('status'), page: params.get('page') });
        return HttpResponse.json({ success: true, data: { items: [], total: 0, page: 1, limit: 10 } });
      }),
    );
    store.dispatch(baseApi.util.resetApiState());
    renderPage('/purchase-orders?status=open');

    expect(screen.getByRole('tab', { name: 'Tất cả' })).toBeInTheDocument();
    const openTab = screen.getByRole('tab', { name: 'Chờ nhận' });
    expect(openTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Nhận một phần' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Đã nhận đủ' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Đã đóng' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Đã hủy' })).toBeInTheDocument();
    const draftTab = screen.getByRole('tab', { name: 'Bản nháp' });
    expect(draftTab).toBeInTheDocument();

    await vi.waitFor(() => expect(requests.some((r) => r.status === 'OPEN')).toBe(true));

    await userEvent.click(draftTab);
    expect(draftTab).toHaveAttribute('aria-selected', 'true');
    await vi.waitFor(() => expect(requests.at(-1)).toEqual({ status: 'DRAFT', page: '1' }));

    await userEvent.click(screen.getByRole('button', { name: /Xóa lọc/i }));
    expect(draftTab).toHaveAttribute('aria-selected', 'true');
  });
});
