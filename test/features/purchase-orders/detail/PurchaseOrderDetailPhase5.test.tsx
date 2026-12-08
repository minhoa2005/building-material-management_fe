// Phase 5 (PLAN_doi_luong_mua_nhap_hang_2026-12-07.md bản 16, 5.C, D15, D16): the PO detail page follows the
// server's canManage/sourceMode instead of the role code. Black-box: expectations come from the plan.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { server } from '@test/msw/server';
import { loginAs, renderPage } from '@test/helpers/renderPage';
import { PurchaseOrderDetailPage } from '@features/purchase-orders/detail/PurchaseOrderDetailPage';
import { detailHandlers, order, PERMS_ACCOUNTANT, PERMS_DIRECT, PERMS_WAREHOUSE, rrOrder, wrap } from '../phase5Fixture';

afterEach(() => { cleanup(); localStorage.clear(); });

const routes = { '/purchase-orders/:id': <PurchaseOrderDetailPage />, '/purchase-orders/:id/edit': <p>edit page</p> };
const location = () => screen.getByTestId('location').textContent ?? '';
const buttons = (name: RegExp) => screen.queryAllByRole('button', { name });
const WRITE_BUTTONS = [/Sửa nháp/, /^Xác nhận$/, /Đổi ngày/, /Thu hồi đơn/, /Chốt thiếu/, /Hủy đơn/, /Mở lại đơn/];

async function openPage(po: ReturnType<typeof order>, permissions: string[], role: string) {
  loginAs(permissions, role);
  server.use(...detailHandlers(po));
  renderPage(routes, `/purchase-orders/${po.id}`);
  await screen.findAllByText(new RegExp(po.documentNo));
}

describe('Chi tiết PO — PO độc lập (5.C)', () => {
  it('Owner trên PO DIRECT nháp: thấy Sửa nháp/Xác nhận; Sửa nháp đi tới trang /edit, không mở modal RR', async () => {
    await openPage(order(), PERMS_DIRECT, 'owner');
    expect(screen.getAllByText('Không tham chiếu').length).toBeGreaterThan(0);
    fireEvent.click(await screen.findByRole('button', { name: /Sửa nháp/ }));
    await waitFor(() => expect(location()).toBe('/purchase-orders/po-d/edit'));
  });

  it('banner nháp trung tính, không bắt Kế toán xác nhận đơn', async () => {
    await openPage(order(), PERMS_DIRECT, 'owner');
    expect(screen.getByText(/Đơn đang ở trạng thái Nháp\. Cần xác nhận đơn trước khi nhân viên kho tiếp nhận hàng\./)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/Kế toán cần xác nhận/);
    expect(document.body.textContent).not.toMatch(/mở đơn/i);
  });

  it('Owner xác nhận PO DIRECT: gửi version và operationKey (không còn chặn theo role accountant)', async () => {
    const bodies: Array<Record<string, unknown>> = [];
    loginAs(PERMS_DIRECT, 'owner');
    server.use(...detailHandlers(order()), http.post('*/purchase-orders/po-d/confirm', async ({ request }) => {
      bodies.push(await request.json() as Record<string, unknown>);
      return wrap({ id: 'po-d', version: 4, workflowStatus: 'OPEN', resultRefs: [] });
    }));
    renderPage(routes, '/purchase-orders/po-d');
    fireEvent.click(await screen.findByRole('button', { name: /^Xác nhận$/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Xác nhận đơn mua PO-WH1-261208-001/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /^Xác nhận$/ }));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ expectedVersion: 3 });
    expect(typeof bodies[0].operationKey).toBe('string');
  });

  it('D16: Owner trên PO từ RR (canManage=false) không có nút ghi nào', async () => {
    await openPage(rrOrder(), PERMS_DIRECT, 'owner');
    for (const name of WRITE_BUTTONS) expect(buttons(name)).toHaveLength(0);
    expect(screen.queryByText('Không tham chiếu')).not.toBeInTheDocument();
  });

  it('Kế toán trên PO thuộc kho không được gán (canManage=false) không có nút ghi dù có purchase_order:update', async () => {
    await openPage(rrOrder({ workflowStatus: 'OPEN', canManage: false }), PERMS_ACCOUNTANT, 'accountant');
    for (const name of WRITE_BUTTONS) expect(buttons(name)).toHaveLength(0);
  });

  it('Kế toán trên PO từ RR (canManage=true) vẫn có Đổi ngày, Thu hồi đơn, Hủy đơn', async () => {
    await openPage(rrOrder({ canManage: true }), PERMS_ACCOUNTANT, 'accountant');
    expect((await screen.findAllByRole('button', { name: /Đổi ngày/ })).length).toBeGreaterThan(0);
    expect(buttons(/Thu hồi đơn/)).toHaveLength(1);
    expect(buttons(/Hủy đơn/)).toHaveLength(1);
  });

  it('chỉ có purchase_order:update mà không có read: trang báo 403 và không gọi API (canRead = canReadOrder)', async () => {
    let called = false;
    loginAs(['purchase_order:update'], 'accountant');
    server.use(...detailHandlers(order()), http.get('*/purchase-orders/po-d', () => { called = true; return wrap(order()); }));
    renderPage(routes, '/purchase-orders/po-d');
    expect(await screen.findByText(/Bạn không có quyền xem đơn mua hàng này/)).toBeInTheDocument();
    expect(called).toBe(false);
  });
});

describe('Chuẩn hóa trạng thái PO (PLAN_chuan_hoa_trang_thai_2026-12-08.md, S1, S2)', () => {
  it('S1: PO nháp không còn nút "Mở đơn"', async () => {
    await openPage(order(), PERMS_DIRECT, 'owner');
    expect(await screen.findByRole('button', { name: /^Xác nhận$/ })).toBeInTheDocument();
    expect(buttons(/Mở đơn/)).toHaveLength(0);
  });

  for (const workflowStatus of ['COMPLETED', 'CLOSED']) {
    it(`S2: PO ${workflowStatus} hiện trạng thái "Hoàn thành"`, async () => {
      await openPage(order({ workflowStatus }), PERMS_ACCOUNTANT, 'accountant');
      expect(screen.getAllByText('Hoàn thành', { exact: true }).length).toBeGreaterThan(0);
      expect(screen.queryByText('Đã nhận đủ', { exact: true })).not.toBeInTheDocument();
      expect(screen.queryByText('Đã đóng', { exact: true })).not.toBeInTheDocument();
    });
  }
});

describe('Hộp thoại hủy PO theo sourceMode (R5-11)', () => {
  async function openCancel(po: ReturnType<typeof order>) {
    await openPage(po, PERMS_ACCOUNTANT, 'accountant');
    fireEvent.click(await screen.findByRole('button', { name: /Hủy đơn/ }));
    return screen.findByRole('dialog');
  }

  it('PO DIRECT: không nhắc đề nghị nhập hàng', async () => {
    const dialog = await openCancel(order());
    expect(dialog.textContent).toMatch(/không thể khôi phục/);
    expect(dialog.textContent).not.toMatch(/Đề nghị nhập hàng/);
  });

  it('PO từ RR: vẫn báo đề nghị nhập hàng gốc được mở lại', async () => {
    const dialog = await openCancel(rrOrder({ workflowStatus: 'DRAFT', canManage: true }));
    expect(dialog.textContent).toMatch(/Đề nghị nhập hàng gốc được mở lại/);
  });
});

describe('Xem giá trên bảng tiến độ theo quyền (5.B.1, P05-08)', () => {
  const price = /123[.,]456/;

  it('Kế toán thấy đơn giá (đối chứng cho regex giá)', async () => {
    await openPage(order({ workflowStatus: 'OPEN' }), PERMS_ACCOUNTANT, 'accountant');
    expect((await screen.findAllByText(price)).length).toBeGreaterThan(0);
  });

  it('role tùy biến có purchase_order:direct thấy đơn giá', async () => {
    await openPage(order({ workflowStatus: 'OPEN' }), PERMS_DIRECT, 'custom_buyer');
    expect((await screen.findAllByText(price)).length).toBeGreaterThan(0);
  });

  it('Thủ kho không thấy đơn giá dù dữ liệu có giá', async () => {
    await openPage(order({ workflowStatus: 'OPEN', canManage: false }), PERMS_WAREHOUSE, 'warehouse');
    await screen.findAllByText(/Gạch 60x60/);
    expect(screen.queryByText(price)).not.toBeInTheDocument();
  });
});
