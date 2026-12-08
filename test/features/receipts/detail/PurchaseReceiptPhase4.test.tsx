// Phase 4 (PLAN_doi_luong_mua_nhap_hang_2026-12-07.md, 4.D "Trang GR"): the GR page the user lands on after Nhập kho.
// Black-box: expectations come from the plan.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { http } from 'msw';
import { afterEach, expect, it } from 'vitest';
import { server } from '@test/msw/server';
import { loginAs, renderPage } from '@test/helpers/renderPage';
import { ReceiptDetailPage } from '@features/receipts/detail/ReceiptDetailPage';
import { PERMS_RECEIVE, uoms, wrap } from '../../inspections/phase4Fixture';

afterEach(() => { cleanup(); localStorage.clear(); });

const receipt = (workflowStatus: string) => ({
  _id: 'gr1', id: 'gr1', documentKind: 'PURCHASE', documentNo: 'GR-1', workflowStatus, version: workflowStatus === 'REVERSED' ? 3 : 2, capabilities: {},
  header: { warehouseId: 'wh1', purchaseOrderId: 'po', deliveryReference: 'SG-01', arrivedAt: '2026-12-08T03:00:00.000Z' },
  items: [{
    _id: 'l1', productNameSnapshot: 'Gạch 60x60', lotId: 'lot', enteredQty: '2', enteredUnit: 'BOX', qtyBase: '20',
    poLineNote: 'Ghi chú PO', details: { qualityCode: 'GOOD', packagingCondition: 'SEALED', handlingNote: 'Vỡ 2 viên' },
  }],
});

function renderGr(workflowStatus: string, poStatus = 'PARTIAL') {
  loginAs([...PERMS_RECEIVE, 'goods_receipt:read']);
  server.use(
    http.get('*/goods-receipts/gr1', () => wrap(receipt(workflowStatus))),
    http.get('*/purchase-orders/po', () => wrap({ id: 'po', documentNo: 'PO-1', workflowStatus: poStatus, version: 7, items: [] })),
    http.get('*/uoms/lookup', () => wrap(uoms)),
    http.get('*/goods-receipts/purchase/gr1/reversal-preflight', () => wrap({ eligible: false, blockers: [] })),
  );
  renderPage({ '/receipts/:id': <ReceiptDetailPage />, '/inspections/create': <p>new receipt</p> }, '/receipts/gr1');
}

it('has no quality column and does not hide the receiving note behind the PO note', async () => {
  renderGr('POSTED');
  expect(await screen.findAllByText('GR-1')).not.toHaveLength(0);
  expect(screen.queryByRole('columnheader', { name: /Chất lượng/ })).not.toBeInTheDocument();
  expect(screen.queryByText('Đạt chuẩn')).not.toBeInTheDocument();
  expect(screen.getByText(/Vỡ 2 viên/)).toBeInTheDocument();
  expect(document.body.textContent).not.toMatch(/phiếu kiểm/i);
});

it('after reversal, offers a new receipt from the PO while the PO is still open', async () => {
  renderGr('REVERSED', 'PARTIAL');
  fireEvent.click(await screen.findByRole('button', { name: /Tạo phiếu nhập kho mới từ PO/ }));
  await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/inspections/create?poId=po'));
});

it('after reversal, no new-receipt button once the PO is closed', async () => {
  renderGr('REVERSED', 'CLOSED');
  expect(await screen.findAllByText('GR-1')).not.toHaveLength(0);
  expect(screen.queryByRole('button', { name: /Tạo phiếu nhập kho mới từ PO/ })).not.toBeInTheDocument();
});
