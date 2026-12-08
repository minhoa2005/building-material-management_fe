// Phase 5 (PLAN bản 16, 5.C): list page entry point for a standalone PO and the "Không tham chiếu" tag.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { http } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { server } from '@test/msw/server';
import { loginAs, renderPage } from '@test/helpers/renderPage';
import { PurchaseOrdersListPage } from '@features/purchase-orders/list/PurchaseOrdersListPage';
import { order, PERMS_ACCOUNTANT, PERMS_DIRECT, rrOrder, uoms, wrap } from '../phase5Fixture';

afterEach(() => { cleanup(); localStorage.clear(); });

const routes = { '/purchase-orders': <PurchaseOrdersListPage />, '/purchase-orders/create': <p>direct create page</p> };
const location = () => screen.getByTestId('location').textContent ?? '';
const createButton = () => screen.queryByRole('button', { name: /Tạo đơn mới/ });

function listHandlers() {
  server.use(
    http.get('*/purchase-orders', () => wrap({ items: [order({ workflowStatus: 'OPEN' }), rrOrder()], total: 2, page: 1, limit: 10 })),
    http.get('*/purchase-orders/supplier-options', () => wrap([{ id: 'sup1', code: 'NCC1', name: 'NCC Một' }])),
    http.get('*/uoms/lookup', () => wrap(uoms)),
  );
}

describe('Danh sách PO — PO độc lập (5.C)', () => {
  it('Owner có direct + supplier:read thấy nút "Tạo đơn mới", mở dropdown chọn "Tạo PO không tham chiếu" và đi tới /purchase-orders/create', async () => {
    loginAs(PERMS_DIRECT, 'owner');
    listHandlers();
    renderPage(routes, '/purchase-orders');
    fireEvent.click(await screen.findByRole('button', { name: /Tạo đơn mới/ }));
    fireEvent.click(await screen.findByText('Tạo PO không tham chiếu'));
    await waitFor(() => expect(location()).toBe('/purchase-orders/create'));
  });

  it('Owner không có mục "Tạo PO từ RR" trong dropdown (thiếu purchase_order:create)', async () => {
    loginAs(PERMS_DIRECT, 'owner');
    listHandlers();
    renderPage(routes, '/purchase-orders');
    fireEvent.click(await screen.findByRole('button', { name: /Tạo đơn mới/ }));
    expect(await screen.findByText('Tạo PO không tham chiếu')).toBeInTheDocument();
    expect(screen.queryByText('Tạo PO từ RR')).not.toBeInTheDocument();
  });

  it('thiếu supplier:read thì không có nút "Tạo đơn mới"', async () => {
    loginAs(['purchase_order:read', 'purchase_order:direct'], 'owner');
    listHandlers();
    renderPage(routes, '/purchase-orders');
    await screen.findAllByText(/PO-WH1-261208-001/);
    expect(createButton()).not.toBeInTheDocument();
  });

  it('Kế toán mở dropdown "Tạo đơn mới" thấy đủ 2 loại đơn', async () => {
    loginAs(PERMS_ACCOUNTANT, 'accountant');
    listHandlers();
    renderPage(routes, '/purchase-orders');
    fireEvent.click(await screen.findByRole('button', { name: /Tạo đơn mới/ }));
    expect(await screen.findByText('Tạo PO không tham chiếu')).toBeInTheDocument();
    expect(screen.getByText('Tạo PO từ RR')).toBeInTheDocument();
  });

  it('dòng sourceMode DIRECT có nhãn "Không tham chiếu", dòng RR thì không', async () => {
    loginAs(PERMS_DIRECT, 'owner');
    listHandlers();
    renderPage(routes, '/purchase-orders');
    await screen.findAllByText(/PO-WH1-261208-002/);
    expect(screen.getAllByText('Không tham chiếu')).toHaveLength(1);
  });
});
