// Phase 5 (PLAN bản 16, 5.C, D11, D24): full-page create/edit screen for a standalone PO,
// /purchase-orders/create and /purchase-orders/:id/edit. Written before the screen exists: the component path,
// field labels and button names come from the plan, so this file stays red until DirectPurchaseOrderPage lands.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { server } from '@test/msw/server';
import { loginAs, renderPage } from '@test/helpers/renderPage';
import { DirectPurchaseOrderPage } from '@features/purchase-orders/create/DirectPurchaseOrderPage';
import { directOptionHandlers, order, PERMS_DIRECT, rrOrder, wrap } from '../phase5Fixture';

afterEach(() => { cleanup(); localStorage.clear(); });

const routes = {
  '/purchase-orders/create': <DirectPurchaseOrderPage />,
  '/purchase-orders/:id/edit': <DirectPurchaseOrderPage />,
  '/purchase-orders/:id': <p>detail page</p>,
};
const location = () => screen.getByTestId('location').textContent ?? '';
type Body = Record<string, unknown>;

const visibleOption = '.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option-content';
async function selectOption(label: RegExp, text: string) {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: label }));
  fireEvent.click(await screen.findByText(text, { selector: visibleOption }));
}

async function addProduct() {
  const search = await screen.findByRole('textbox', { name: /Tìm sản phẩm/ });
  fireEvent.change(search, { target: { value: 'SKU-1' } });
  fireEvent.keyDown(search, { key: 'Enter', code: 'Enter' });
  fireEvent.click(await screen.findByText('Gạch 60x60'));
  await screen.findByRole('spinbutton', { name: /Số lượng/ });
}

async function fillHeaderAndLine() {
  await selectOption(/Kho nhận hàng/, 'Kho Một');
  await selectOption(/Nhà cung cấp/, 'NCC Một');
  await addProduct();
  fireEvent.change(screen.getByRole('spinbutton', { name: /Số lượng/ }), { target: { value: '2' } });
  fireEvent.change(screen.getByRole('spinbutton', { name: /Đơn giá/ }), { target: { value: '1000' } });
}

function createHandlers(opts: { failFirst?: boolean } = {}) {
  const bodies: Body[] = [];
  server.use(...directOptionHandlers(), http.post('*/purchase-orders', async ({ request }) => {
    bodies.push(await request.json() as Body);
    if (opts.failFirst && bodies.length === 1) return HttpResponse.error();
    return wrap({ id: 'po-new', version: 1, workflowStatus: 'DRAFT', resultRefs: [] });
  }));
  return bodies;
}

describe('Tạo PO không tham chiếu (5.C, D24)', { timeout: 30000 }, () => {
  it('luồng chính: chọn kho/NCC, thêm sản phẩm mặc định Hộp, Lưu nháp gửi đúng body rồi về trang chi tiết', async () => {
    loginAs(PERMS_DIRECT, 'owner');
    const bodies = createHandlers();
    renderPage(routes, '/purchase-orders/create');
    await fillHeaderAndLine();
    expect(screen.getByRole('combobox', { name: /Đơn vị đặt/ }).closest('.ant-select')?.textContent).toMatch(/Hộp/);

    fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    const body = bodies[0];
    expect(body).toMatchObject({ warehouseId: 'wh1', supplierId: 'sup1', currency: 'VND' });
    expect(typeof body.creationKey).toBe('string');
    const lines = body.lines as Body[];
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ productId: 'p1', enteredQty: '2', uomCode: 'BOX', priceUnit: 'PIECE', unitPurchasePrice: '1000' });
    for (const field of ['rrLineId', 'approvalId', 'id']) expect(lines[0]).not.toHaveProperty(field);
    await waitFor(() => expect(location()).toBe('/purchase-orders/po-new'));
  });

  it('mất phản hồi khi Lưu nháp: Thử lại gửi đúng body và khóa cũ, chỉ tạo một lần', async () => {
    loginAs(PERMS_DIRECT, 'owner');
    const bodies = createHandlers({ failFirst: true });
    renderPage(routes, '/purchase-orders/create');
    await fillHeaderAndLine();
    fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    fireEvent.click(await screen.findByRole('button', { name: /Thử lại/ }));
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1]).toEqual(bodies[0]);
    await waitFor(() => expect(location()).toBe('/purchase-orders/po-new'));
  });

  it('D24: sản phẩm đã có trong bảng không thêm được lần hai; nút xóa dòng cuối bị vô hiệu', async () => {
    loginAs(PERMS_DIRECT, 'owner');
    createHandlers();
    renderPage(routes, '/purchase-orders/create');
    await addProduct();
    const search = screen.getByRole('textbox', { name: /Tìm sản phẩm/ });
    fireEvent.change(search, { target: { value: 'SKU-1' } });
    fireEvent.keyDown(search, { key: 'Enter', code: 'Enter' });
    const result = await screen.findAllByText('Gạch 60x60');
    fireEvent.click(result[result.length - 1]);
    await waitFor(() => expect(screen.getAllByRole('spinbutton', { name: /Số lượng/ })).toHaveLength(1));
    expect(screen.getByRole('button', { name: /Xóa/ })).toBeDisabled();
  });

  it('thiếu purchase_order:direct hoặc supplier:read: không vào được trang tạo', async () => {
    for (const permissions of [['purchase_order:read', 'supplier:read'], ['purchase_order:read', 'purchase_order:direct']]) {
      loginAs(permissions, 'custom_buyer');
      server.use(...directOptionHandlers());
      const view = renderPage(routes, '/purchase-orders/create');
      expect(await screen.findByText(/không có quyền/i)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Lưu nháp/ })).not.toBeInTheDocument();
      view.unmount();
      localStorage.clear();
    }
  });
});

describe('Sửa nháp PO không tham chiếu (5.C)', { timeout: 30000 }, () => {
  it('nạp sẵn dòng, khóa kho, Lưu gửi id dòng + expectedVersion + operationKey', async () => {
    loginAs(PERMS_DIRECT, 'owner');
    const bodies: Body[] = [];
    server.use(
      ...directOptionHandlers(),
      http.get('*/purchase-orders/po-d', () => wrap(order())),
      http.put('*/purchase-orders/po-d', async ({ request }) => {
        bodies.push(await request.json() as Body);
        return wrap({ id: 'po-d', version: 4, workflowStatus: 'DRAFT', resultRefs: [] });
      }),
    );
    renderPage(routes, '/purchase-orders/po-d/edit');
    const qty = await screen.findByRole('spinbutton', { name: /Số lượng/ });
    expect(qty).toHaveValue('2');
    const warehouse = screen.getByRole('combobox', { name: /Kho nhận hàng/ });
    expect(warehouse.closest('.ant-select')).toHaveClass('ant-select-disabled');

    fireEvent.change(qty, { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: /^Lưu$/ }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ warehouseId: 'wh1', supplierId: 'sup1', expectedVersion: 3, currency: 'VND' });
    expect(typeof bodies[0].operationKey).toBe('string');
    expect((bodies[0].lines as Body[])[0]).toMatchObject({ id: 'line-1', productId: 'p1', enteredQty: '3' });
    await waitFor(() => expect(location()).toBe('/purchase-orders/po-d'));
  });

  for (const [label, po] of [
    ['PO từ RR', rrOrder({ id: 'po-d', _id: 'po-d', workflowStatus: 'DRAFT', canManage: true })],
    ['PO DIRECT đã mở', order({ workflowStatus: 'OPEN' })],
    ['PO DIRECT canManage=false', order({ canManage: false })],
  ] as const) {
    it(`${label}: báo không sửa được và có nút về chi tiết`, async () => {
      loginAs(PERMS_DIRECT, 'owner');
      server.use(...directOptionHandlers(), http.get('*/purchase-orders/po-d', () => wrap(po)));
      renderPage(routes, '/purchase-orders/po-d/edit');
      const back = await screen.findByRole('button', { name: /chi tiết|Quay lại/i });
      expect(screen.queryByRole('button', { name: /^Lưu$/ })).not.toBeInTheDocument();
      fireEvent.click(back);
      await waitFor(() => expect(location()).toBe('/purchase-orders/po-d'));
    });
  }

  it('màn sửa: nút xóa ở dòng duy nhất bị vô hiệu', async () => {
    loginAs(PERMS_DIRECT, 'owner');
    server.use(...directOptionHandlers(), http.get('*/purchase-orders/po-d', () => wrap(order())));
    renderPage(routes, '/purchase-orders/po-d/edit');
    await screen.findByRole('spinbutton', { name: /Số lượng/ });
    const table = screen.getByRole('table');
    expect(within(table).getByRole('button', { name: /Xóa/ })).toBeDisabled();
  });
});
