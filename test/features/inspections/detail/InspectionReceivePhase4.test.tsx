// Phase 4 (PLAN_doi_luong_mua_nhap_hang_2026-12-07.md, 4.D, 4.G): the receipt form replaces "Chốt kiểm".
// Black-box: expectations come from the plan, not from the component source.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { server } from '@test/msw/server';
import { loginAs, renderPage } from '@test/helpers/renderPage';
import { InspectionFormPage } from '@features/inspections/detail/InspectionFormPage';
import { baseHandlers, inspectionDoc, PERMS_RECEIVE, wrap } from '../phase4Fixture';

afterEach(() => { cleanup(); localStorage.clear(); });

const routes = { '/inspections/create': <InspectionFormPage />, '/inspections/:id': <InspectionFormPage /> };
const location = () => screen.getByTestId('location').textContent ?? '';

async function pickLot(printed: string) {
  fireEvent.click((await screen.findAllByRole('button', { name: /Chọn số lô/ }))[0]);
  const dialog = await screen.findByRole('dialog');
  fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: printed } });
  fireEvent.click(await within(dialog).findByRole('button', { name: /Chọn lô này/ }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
}

const visibleOption = '.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option-content';
async function selectUnit(label: string) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Đơn vị' }));
  fireEvent.click(await screen.findByText(label, { selector: visibleOption }));
}

async function fillOneLine(qty: string) {
  await pickLot('Lô A');
  fireEvent.change(screen.getByLabelText('Thực nhận'), { target: { value: qty } });
}

const receiveButton = () => screen.queryByRole('button', { name: /Nhập kho/ });

type Body = Record<string, unknown>;
function receiveHandlers(opts: { failFirst?: boolean; reject?: string } = {}) {
  const state = { createBodies: [] as Body[], receiveBodies: [] as Body[] };
  server.use(
    ...baseHandlers(),
    http.post('*/purchase-orders/po/inspections', async ({ request }) => {
      state.createBodies.push(await request.json() as Body);
      return wrap({ id: 'ins1', version: 1, workflowStatus: 'DRAFT', resultRefs: [] });
    }),
    http.put('*/goods-inspections/ins1', () => wrap({ id: 'ins1', version: 1, workflowStatus: 'DRAFT', resultRefs: [] })),
    http.get('*/goods-inspections/ins1', () => wrap(inspectionDoc())),
    http.post('*/goods-inspections/ins1/receive', async ({ request }) => {
      state.receiveBodies.push(await request.json() as Body);
      if (opts.failFirst && state.receiveBodies.length === 1) return HttpResponse.error();
      if (opts.reject) return HttpResponse.json({ success: false, message: opts.reject }, { status: 400 });
      return wrap({ id: 'ins1', version: 2, workflowStatus: 'CONFIRMED', resultRefs: [{ documentType: 'goods_receipts', documentId: 'gr1', revision: 2 }] });
    }),
  );
  return state;
}

async function submitReceive() {
  const button = await screen.findByRole('button', { name: /Nhập kho/ });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: /Nhập kho/ }));
  return dialog;
}

// The form flows click through antd pickers and modals; under a parallel run they exceed the 15 s default.
describe('Phiếu nhập kho — form (4.D)', { timeout: 30000 }, () => {
  it('has no quality, packaging, decision or receiving-bay column and shows "Đã nhận"', async () => {
    loginAs(PERMS_RECEIVE);
    server.use(...baseHandlers());
    renderPage(routes, '/inspections/create?poId=po');
    expect(await screen.findByRole('columnheader', { name: 'Đã nhận' })).toBeInTheDocument();
    for (const name of ['Chất lượng', 'Bao bì', 'Quyết định', 'Bãi tiếp nhận'])
      expect(screen.queryByRole('columnheader', { name })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /Chất lượng|bao bì|Quyết định|tiếp nhận/i })).not.toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/Chốt kiểm|phiếu kiểm/i);
  });

  it('main flow: save draft, confirm without a location field, send only version/PO version/key, open the GR', async () => {
    loginAs(PERMS_RECEIVE);
    const state = receiveHandlers();
    renderPage({ ...routes, '/receipts/:id': <p>GR page</p> }, '/inspections/create?poId=po');
    await fillOneLine('2');
    const dialog = await submitReceive();

    expect(within(dialog).getByText(/Sau khi nhập kho chỉ có thể đảo phiếu/)).toBeInTheDocument();
    expect(within(dialog).queryByRole('combobox')).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/khu tiếp nhận|bãi tiếp nhận|vị trí/i)).not.toBeInTheDocument();

    await waitFor(() => expect(state.receiveBodies).toHaveLength(1));
    const body = state.receiveBodies[0];
    expect(Object.keys(body).sort()).toEqual(['expectedPoVersion', 'expectedVersion', 'operationKey']);
    expect(body).toMatchObject({ expectedVersion: 1, expectedPoVersion: 5 });
    expect(typeof body.operationKey).toBe('string');
    await waitFor(() => expect(location()).toMatch(/^\/receipts\/gr1/));

    // 4.D defaultLines: the client no longer sends quality, decision, packaging or location.
    const lines = state.createBodies[0].lines as Body[];
    for (const field of ['qualityCode', 'ownershipDecision', 'packagingCondition', 'receivingLocationId'])
      expect(lines[0]).not.toHaveProperty(field);
  });

  it('R4-12: a network failure after sending is retried with the same body and the draft is not created twice', async () => {
    loginAs(PERMS_RECEIVE);
    const state = receiveHandlers({ failFirst: true });
    renderPage({ ...routes, '/receipts/:id': <p>GR page</p> }, '/inspections/create?poId=po');
    await fillOneLine('2');
    await submitReceive();
    await waitFor(() => expect(state.receiveBodies).toHaveLength(1));

    fireEvent.click(await screen.findByRole('button', { name: /Thử lại/ }));
    await waitFor(() => expect(state.receiveBodies).toHaveLength(2));
    expect(state.receiveBodies[1]).toEqual(state.receiveBodies[0]);
    expect(state.createBodies).toHaveLength(1);
    await waitFor(() => expect(location()).toMatch(/^\/receipts\/gr1/));
  });

  it('D19: shows the duplicate delivery reference message from the server', async () => {
    loginAs(PERMS_RECEIVE);
    const message = 'Số chứng từ giao đã dùng cho phiếu INS-9 của PO này';
    receiveHandlers({ reject: message });
    renderPage(routes, '/inspections/create?poId=po');
    await fillOneLine('2');
    await submitReceive();
    expect(await screen.findByText(message, { exact: false })).toBeInTheDocument();
  });

  it('the Nhập kho button needs both :update and :post on a new receipt', async () => {
    loginAs(PERMS_RECEIVE.filter((p) => p !== 'goods_receipt_inspection:post'));
    server.use(...baseHandlers());
    renderPage(routes, '/inspections/create?poId=po');
    await screen.findByLabelText('Thực nhận');
    const button = receiveButton();
    if (button) expect(button).toBeDisabled();
  });

  it('a saved draft uses capabilities.receive for the Nhập kho button', async () => {
    loginAs(PERMS_RECEIVE);
    server.use(...baseHandlers(), http.get('*/goods-inspections/ins1', () => wrap(inspectionDoc({ capabilities: { update: true, cancel: true, receive: false } }))));
    const view = renderPage(routes, '/inspections/ins1');
    await screen.findAllByText(/INS-1/);
    const blocked = receiveButton();
    if (blocked) expect(blocked).toBeDisabled();
    view.unmount();

    server.use(http.get('*/goods-inspections/ins1', () => wrap(inspectionDoc())));
    renderPage(routes, '/inspections/ins1');
    const allowed = await screen.findByRole('button', { name: /Nhập kho/ });
    await waitFor(() => expect(allowed).toBeEnabled());
  });

  it('D26: shows a compact hint and tooltip when loose pieces make up whole boxes', async () => {
    loginAs(PERMS_RECEIVE);
    server.use(...baseHandlers());
    renderPage(routes, '/inspections/create?poId=po');
    await pickLot('Lô A');
    await selectUnit('Viên');
    const qty = screen.getByLabelText('Thực nhận');

    fireEvent.change(qty, { target: { value: '20' } });
    expect(await screen.findByText('Đủ 2 Hộp')).toBeInTheDocument();
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Hướng dẫn chọn đơn vị' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Nếu là hàng nguyên thùng, chọn đơn vị Hộp.');

    fireEvent.change(qty, { target: { value: '5' } });
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Hướng dẫn chọn đơn vị' })).not.toBeInTheDocument());
  });
});

describe('Phiếu nhập kho — saved states (4.D, D21)', () => {
  it('RECEIVED: tag "Hoàn tất", button opens the GR, no reopen or correction', async () => {
    loginAs(PERMS_RECEIVE);
    server.use(...baseHandlers(), http.get('*/goods-inspections/ins1', () => wrap(inspectionDoc({
      version: 2, workflowStatus: 'CONFIRMED', displayStatus: 'RECEIVED', receiptCode: 'GR-1', receiptId: 'gr1', capabilities: {},
    }))));
    renderPage({ ...routes, '/receipts/:id': <p>GR page</p> }, '/inspections/ins1');
    expect((await screen.findAllByText('Hoàn tất')).length).toBeGreaterThan(0);
    expect(screen.queryByText('Đã nhập kho')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mở lại/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sửa kết quả kiểm/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Mở phiếu nhập/ }));
    await waitFor(() => expect(location()).toMatch(/^\/receipts\/gr1/));
  });

  it('REVERSED: tag "Đã đảo" and a button that starts a new receipt from the PO', async () => {
    loginAs(PERMS_RECEIVE);
    server.use(...baseHandlers(), http.get('*/goods-inspections/ins1', () => wrap(inspectionDoc({
      version: 2, workflowStatus: 'CONFIRMED', displayStatus: 'REVERSED', receiptCode: 'GR-1', receiptId: 'gr1', capabilities: {},
    }))));
    renderPage(routes, '/inspections/ins1');
    expect((await screen.findAllByText('Đã đảo')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /Mở lại/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sửa kết quả kiểm/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Tạo phiếu nhập kho mới từ PO/ }));
    await waitFor(() => expect(location()).toBe('/inspections/create?poId=po'));
  });
});
