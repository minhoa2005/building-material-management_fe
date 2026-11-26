import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GoodsIssueListPage } from './GoodsIssueListPage';
import { GoodsIssueCreatePage } from './GoodsIssueCreatePage';
import { GoodsIssueDetailPage } from './GoodsIssueDetailPage';
const mocks = vi.hoisted(() => ({ role: 'warehouse', permissions: [] as string[], salesOnly: false, readError: false, create: vi.fn(), command: vi.fn(), direct: { orders: [], warehouses: [], stockSources: [] } as Record<string, unknown>, update: vi.fn(), confirm: vi.fn(), list: vi.fn(), detail: {} as Record<string, unknown> }));
vi.mock('@shared/hooks', () => ({ useCurrentRole: () => mocks.role, useHasPermission: (p: string) => mocks.permissions.includes(p), useDebounce: (s: string) => s }));
vi.mock('@features/return-workflows', () => ({ receiptPortions: () => undefined, receiptPackagingOptions: [], useWorkflowCommandMutation: () => [mocks.command, { isLoading: false }], EvidenceUpload: () => null, RecordPicker: () => null }));
vi.mock('@shared/components/ExcelExportButton', () => ({ ExcelDocumentExportButton: () => null, ExcelExportButton: () => null }));
vi.mock('./api', () => ({
  useDirectIssueOptionsQuery: () => ({ currentData: mocks.direct }),
  useGoodsIssuesQuery: (filters: unknown) => { mocks.list(filters); return { currentData: { items: [mocks.detail], total: 1 }, refetch: vi.fn() }; },
  useGoodsIssueQuery: () => ({ currentData: mocks.detail, error: mocks.readError ? { status: 'FETCH_ERROR' } : undefined, refetch: vi.fn() }),
  useGoodsIssueOptionsQuery: ({ warehouseId }: { warehouseId?: string }) => warehouseId ? { currentData: { availableByProduct: warehouseId === 'warehouse' ? { product: '20' } : { product: '2' }, conversions: [{ id: 'box', productId: 'product', unit: 'Thùng', basePerUnit: '4' }], products: [{ id: 'product', sku: 'SKU1', name: 'Gạch', baseUnit: 'Viên', wholeBaseUnits: true }] } } : { data: { salesOnly: mocks.salesOnly, conversions: [{ id: 'box', productId: 'product', unit: 'Thùng', basePerUnit: '4' }], warehouses: [{ id: 'warehouse', code: 'K1', name: 'Kho 1' }, { id: 'warehouse2', code: 'K2', name: 'Kho 2' }], products: [{ id: 'product', sku: 'SKU1', name: 'Gạch', baseUnit: 'Viên', wholeBaseUnits: true }] } },
  useCreateGoodsIssueMutation: () => [mocks.create, { isLoading: false }], useUpdateGoodsIssueMutation: () => [mocks.update, { isLoading: false }], useGoodsIssueCommandMutation: () => [mocks.command], useConfirmIssuePickingMutation: () => [mocks.confirm],
}));
afterEach(cleanup);
beforeEach(() => {
  mocks.permissions = ['goods_issue:read', 'goods_issue:create'];
  mocks.readError = false;
  mocks.salesOnly = false;
  mocks.role = 'warehouse';
  mocks.direct = { orders: [], warehouses: [], stockSources: [] };
  for (const fn of [mocks.create, mocks.command, mocks.update, mocks.confirm]) fn.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({ id: 'saved' }) });
  mocks.list.mockClear();
  mocks.detail = { id: 'issue', header: { issueKind: 'OTHER', referenceNo: 'REF-1' }, documentNo: 'GI-1', workflowStatus: 'DRAFT', version: 3, note: 'Đợt 1', createdAt: '2026-11-16T00:00:00Z', warehouse: { code: 'K1', name: 'Kho 1' }, deliveryOrder: { id: 'delivery', documentNo: 'OD-1' }, issueRequest: { documentNo: 'WIR-1' }, salesOrder: { documentNo: 'SO-1' },
    items: [{ _id: 'line', productNameSnapshot: 'Gạch', lotLabel: 'B1', qtyBase: '8', baseUnitSnapshot: 'Viên', sourceLocations: ['A1'], stagingLocations: ['OUT'], preparedQtyBase: '8', issuedQtyBase: '0' }], tasks: [], stagingLocations: [], capabilities: { canEdit: true, canCancel: false, canCreatePicking: false, canPost: false } };
});
function renderAt(page: React.ReactNode, route = '/goods-issues/issue') {
  return render(routerFor(page, route));
}
function routerFor(page: React.ReactNode, route: string) {
  return <MemoryRouter initialEntries={[route]}><Routes><Route path="/goods-issues/create" element={page} /><Route path="/goods-issues/:id" element={page} /><Route path="/goods-issues" element={page} /><Route path="/goods-issues/saved" element={<p>Đã mở phiếu mới</p>} /></Routes></MemoryRouter>;
}
it('shows the real GI list, source request and permission-aware create action', () => {
  renderAt(<GoodsIssueListPage />, '/goods-issues');
  expect(screen.getByRole('link', { name: 'GI-1' })).toHaveAttribute('href', '/goods-issues/issue');
  expect(screen.getByText('REF-1')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Tạo phiếu xuất' })).toBeInTheDocument();
});
async function fillManualForm(quantity = '4', issueKind: 'SALE' | 'OTHER' = 'OTHER') {
  if (issueKind === 'OTHER') fireEvent.change(screen.getByRole('textbox', { name: 'Nội dung lý do xuất khác' }), { target: { value: 'Other issue reason' } });
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho xuất' }).parentElement!);
  fireEvent.click(await screen.findByText('K1, Kho 1'));
  const search = () => screen.getByRole('combobox', { name: 'Tìm sản phẩm để thêm' });
  await waitFor(() => expect(search()).toBeEnabled());
  fireEvent.mouseDown(search());
  fireEvent.change(search(), { target: { value: 'SKU1' } });
  fireEvent.click(await screen.findByText('SKU1 · Gạch'));
  fireEvent.change(screen.getByRole('textbox', { name: issueKind === 'SALE' ? 'Mã đơn hàng bên ngoài' : 'Mã chứng từ bên ngoài' }), { target: { value: 'MISA-001' } });
  if (issueKind === 'SALE') {
    fireEvent.change(screen.getByRole('textbox', { name: 'Tên khách hàng (không bắt buộc)' }), { target: { value: 'Nguyễn Minh An' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Số điện thoại khách (không bắt buộc)' }), { target: { value: '0900000000' } });
  }
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng 1' }), { target: { value: quantity } });
}
it('does not let Sales create a goods issue', () => {
  mocks.salesOnly = true;
  mocks.role = 'sales';
  renderAt(<GoodsIssueCreatePage />, '/goods-issues/create');
  expect(screen.getByText('Sales không lập phiếu xuất. Kho lập phiếu xuất từ yêu cầu mua hàng của khách.')).toBeInTheDocument();
  expect(screen.queryByRole('textbox', { name: 'Mã đơn hàng bên ngoài' })).not.toBeInTheDocument();
  cleanup();
  renderAt(<GoodsIssueListPage />, '/goods-issues');
  expect(screen.queryByRole('button', { name: 'Tạo phiếu xuất' })).not.toBeInTheDocument();
});
it('adds a searched product to an editable issue list and removes it', async () => {
  renderAt(<GoodsIssueCreatePage />, '/goods-issues/create');
  expect(screen.getByText('Chọn kho xuất để thêm sản phẩm.')).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Tìm sản phẩm để thêm' })).toBeDisabled();
  await fillManualForm();
  expect(screen.getByRole('textbox', { name: 'Số lượng 1' })).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Đơn vị 1' })).toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'Ghi chú dòng 1' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Bỏ sản phẩm 1' }));
  expect(screen.queryByRole('textbox', { name: 'Số lượng 1' })).not.toBeInTheDocument();
});
it('clears selected products when the warehouse changes and loads the new warehouse availability', async () => {
  renderAt(<GoodsIssueCreatePage />, '/goods-issues/create');
  await fillManualForm();
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho xuất' }).parentElement!);
  fireEvent.click(await screen.findByText('K2, Kho 2'));
  expect(screen.queryByRole('textbox', { name: 'Số lượng 1' })).not.toBeInTheDocument();
  expect(screen.getByText('Chưa có sản phẩm. Tìm và chọn sản phẩm ở trên để bắt đầu.')).toBeInTheDocument();
  const search = screen.getByRole('combobox', { name: 'Tìm sản phẩm để thêm' });
  await waitFor(() => expect(search).toBeEnabled());
  fireEvent.mouseDown(search); fireEvent.change(search, { target: { value: 'SKU1' } }); fireEvent.click(await screen.findByText('SKU1 · Gạch'));
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng 1' }), { target: { value: '3' } });
  expect(await screen.findByText(/Kho chỉ còn 2 Viên/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Tạo phiếu xuất nháp' })).toBeDisabled();
});
it('creates from a manually entered order code without a local order and keeps the payload on uncertain retry', async () => {
  mocks.create.mockReturnValueOnce({ unwrap: () => Promise.reject({ status: 'FETCH_ERROR' }) });
  renderAt(<GoodsIssueCreatePage />, '/goods-issues/create');
  await fillManualForm();
  fireEvent.click(screen.getByRole('button', { name: 'Tạo phiếu xuất nháp' }));
  await screen.findByRole('button', { name: 'Kiểm tra / thử lại' });
  expect(screen.getByRole('combobox', { name: 'Lý do xuất' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra / thử lại' }));
  await screen.findByText('Đã mở phiếu mới');
  expect(mocks.create.mock.calls[1][0]).toEqual(mocks.create.mock.calls[0][0]);
  expect(mocks.create.mock.calls[0][0]).toMatchObject({ issueKind: 'OTHER', warehouseId: 'warehouse', referenceNo: 'MISA-001', expectedVersion: 1, lines: [{ productId: 'product', quantity: '4' }] });
  expect(mocks.command).not.toHaveBeenCalled();
});
it('updates draft quantities through the GI versioned API', async () => {
  renderAt(<GoodsIssueDetailPage />);
  fireEvent.click(screen.getByRole('button', { name: 'Cập nhật phiếu xuất' }));
  fireEvent.change(screen.getByLabelText('Lượng kế hoạch Gạch B1 A1'), { target: { value: '4' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu cập nhật' }));
  await waitFor(() => expect(mocks.update).toHaveBeenCalled());
  expect(mocks.update.mock.calls[0][0]).toMatchObject({ id: 'issue', body: { expectedVersion: 3, lines: [{ lineId: 'line', qtyBase: '4' }] } });
});
it('requires an explicit handover confirmation before posting', async () => {
  mocks.detail.workflowStatus = 'PICKED'; mocks.detail.capabilities = { canPost: true };
  renderAt(<GoodsIssueDetailPage />);
  fireEvent.change(screen.getByLabelText('Người nhận bàn giao'), { target: { value: 'Tài xế' } });
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận xuất kho' }));
  expect(mocks.command).not.toHaveBeenCalled();
  expect(screen.getByText('Tồn kho sẽ giảm theo các dòng trên.', { exact: false })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
  await waitFor(() => expect(mocks.command).toHaveBeenCalled());
  expect(mocks.command.mock.calls[0][0]).toMatchObject({ id: 'issue', action: 'post', body: { expectedVersion: 3, recipientName: 'Tài xế' } });
});
it('denies unauthorized direct access and hides write actions for posted documents', () => {
  mocks.permissions = []; renderAt(<GoodsIssueDetailPage />);
  expect(screen.getByRole('alert')).toHaveTextContent('không có quyền'); cleanup();
  mocks.permissions = ['goods_issue:read']; mocks.detail.workflowStatus = 'POSTED'; mocks.detail.capabilities = {};
  renderAt(<GoodsIssueDetailPage />);
  expect(screen.getByText('Đã xuất kho')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Cập nhật phiếu xuất' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Xác nhận xuất kho' })).not.toBeInTheDocument();
});
it('can retry an uncertain posting inside the locked confirmation dialog with the original command', async () => {
  mocks.detail.workflowStatus = 'PICKED'; mocks.detail.capabilities = { canPost: true };
  mocks.command.mockReturnValueOnce({ unwrap: () => { mocks.readError = true; return Promise.reject({ status: 'FETCH_ERROR' }); } });
  const view = renderAt(<GoodsIssueDetailPage />);
  fireEvent.change(screen.getByLabelText('Người nhận bàn giao'), { target: { value: 'Tài xế' } });
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận xuất kho' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận' }));
  await waitFor(() => expect(mocks.readError).toBe(true));
  view.rerender(routerFor(<GoodsIssueDetailPage />, '/goods-issues/issue'));
  const retry = await within(dialog).findByRole('button', { name: /Kiểm tra \/ thử lại/ });
  expect(screen.getByText('Chưa tải được bản mới nhất. Dữ liệu đang hiển thị là lần tải trước.')).toBeInTheDocument();
  await waitFor(() => expect(retry).toBeEnabled());
  expect(within(dialog).getByRole('button', { name: 'Quay lại' })).toBeDisabled();
  fireEvent.click(retry);
  await waitFor(() => expect(mocks.command).toHaveBeenCalledTimes(2));
  expect(mocks.command.mock.calls[1][0]).toEqual(mocks.command.mock.calls[0][0]);
  await screen.findByText('Đã lưu thay đổi.');
});
it('associates invalid quantities with their fields and preserves the entered value', async () => {
  renderAt(<GoodsIssueCreatePage />, '/goods-issues/create');
  await fillManualForm('0');
  const quantity = screen.getByRole('textbox', { name: 'Số lượng 1' });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo phiếu xuất nháp' }));
  await waitFor(() => expect(quantity).toHaveAttribute('aria-invalid', 'true'));
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Số lượng 1' })).toHaveAccessibleDescription('Nhập số lượng lớn hơn 0, tối đa 6 số lẻ.'));
  expect(quantity).toHaveValue('0'); expect(mocks.create).not.toHaveBeenCalled();
  cleanup(); renderAt(<GoodsIssueDetailPage />);
  fireEvent.click(screen.getByRole('button', { name: 'Cập nhật phiếu xuất' }));
  const plan = screen.getByLabelText('Lượng kế hoạch Gạch B1 A1');
  fireEvent.change(plan, { target: { value: '0' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu cập nhật' }));
  expect(plan).toHaveAttribute('aria-invalid', 'true'); expect(plan).toHaveFocus();
  expect(plan).toHaveAccessibleDescription('Nhập số lượng lớn hơn 0, tối đa 6 số lẻ.');
  expect(mocks.update).not.toHaveBeenCalled();
});
it('accepts 1.5 cartons at four pieces and rejects a fractional whole-piece result', async () => {
  renderAt(<GoodsIssueCreatePage />, '/goods-issues/create');
  await fillManualForm('0.1');
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Đơn vị 1' }).parentElement!);
  fireEvent.click(await screen.findByText('Thùng, 4 Viên/đơn vị'));
  fireEvent.click(screen.getByRole('button', { name: 'Tạo phiếu xuất nháp' }));
  await screen.findByText('Quy đổi phải ra số nguyên đơn vị gốc.');
  expect(mocks.create).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng 1' }), { target: { value: '1.5' } });
  expect(await screen.findByText('Quy đổi: 6 Viên')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Tạo phiếu xuất nháp' }));
  await waitFor(() => expect(mocks.create).toHaveBeenCalled());
  expect(mocks.create.mock.calls[0][0]).toMatchObject({ lines: [{ productId: 'product', quantity: '1.5', conversionId: 'box' }] });
});
it('shows a pending standalone sale with its reference/customer and lets its different Owner approve it', async () => {
  mocks.detail.header = { issueKind: 'SALE', referenceNo: 'MISA-001', customerName: 'Nguyễn Minh An', customerPhone: '0900000000' };
  mocks.detail.capabilities = { canApprove: true };
  const detailItems = mocks.detail.items as Record<string, unknown>[];
  detailItems[0] = { ...detailItems[0], enteredQty: '1.5', enteredUnit: 'Thùng', qtyBase: '6', baseUnitsPerUnit: '4', baseUnitSnapshot: 'PIECE', baseUnitName: 'Viên' };
  renderAt(<GoodsIssueDetailPage />);
  expect(screen.getByText('MISA-001')).toBeInTheDocument();
  expect(screen.getByText('Nguyễn Minh An, 0900000000')).toBeInTheDocument();
  expect(screen.getByText('1.5 Thùng = 6 Viên')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Duyệt phiếu xuất' }));
  expect(screen.getByText(/chưa giữ hàng và chưa làm thay đổi tồn kho/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
  await waitFor(() => expect(mocks.command).toHaveBeenCalledWith(expect.objectContaining({ id: 'issue', action: 'approve', body: { expectedVersion: 3, idempotencyKey: expect.any(String) } })));
});
it('distinguishes same-product picking lines by lot and bins in entry and confirmation', async () => {
  mocks.detail.capabilities = {};
  mocks.detail.tasks = [{ id: 'task', documentNo: 'PICK-1', workflowStatus: 'OPEN', version: 2, canConfirm: true, items: [
    { _id: 'pick-a', productNameSnapshot: 'Gạch', lotLabel: 'B1', sourceLocation: 'A1', stagingLocation: 'OUT1', qtyBase: '4', actualQtyBase: '0', baseUnitSnapshot: 'Viên' },
    { _id: 'pick-b', productNameSnapshot: 'Gạch', lotLabel: 'B2', sourceLocation: 'A2', stagingLocation: 'OUT2', qtyBase: '4', actualQtyBase: '0', baseUnitSnapshot: 'Viên' },
  ] }];
  renderAt(<GoodsIssueDetailPage />);
  fireEvent.change(screen.getByLabelText('Vừa soạn Gạch, Lô B1, A1 → OUT1'), { target: { value: '2' } });
  fireEvent.change(screen.getByLabelText('Vừa soạn Gạch, Lô B2, A2 → OUT2'), { target: { value: '3' } });
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận soạn thực tế' }));
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByText('Gạch, Lô B1, A1 → OUT1: 2 Viên')).toBeInTheDocument();
  expect(within(dialog).getByText('Gạch, Lô B2, A2 → OUT2: 3 Viên')).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận' }));
  await waitFor(() => expect(mocks.confirm).toHaveBeenCalled());
  expect(mocks.confirm.mock.calls[0][0]).toMatchObject({ id: 'task', body: { expectedVersion: 2, lines: [{ lineId: 'pick-a', qtyBase: '2' }, { lineId: 'pick-b', qtyBase: '3' }] } });
});

it('hands a direct sales issue over to the driver with just the driver name', async () => {
  mocks.permissions = ['goods_issue:read', 'goods_issue:post'];
  mocks.detail = { ...mocks.detail, workflowStatus: 'DRAFT', header: { issueKind: 'SALE', fulfillmentMode: 'DIRECT' }, warehouse: { id: 'w1', code: 'K1', name: 'Kho 1' },
    items: [{ _id: 'line', productNameSnapshot: 'Gạch', lotLabel: 'B1', qtyBase: '8', baseUnitSnapshot: 'viên', issuedQtyBase: '0', sourceLocations: ['A1'], stagingLocations: [], preparedQtyBase: '0' }],
    capabilities: { canEdit: false, canCancel: false, canCreatePicking: false, canPost: true } };
  mocks.command.mockReturnValue({ unwrap: () => Promise.resolve({ data: { id: 'issue' } }) });
  renderAt(<GoodsIssueDetailPage />);
  fireEvent.click(screen.getByRole('button', { name: 'Bàn giao cho tài xế' }));
  fireEvent.change(screen.getByLabelText('Tên tài xế'), { target: { value: 'Anh Nam' } });
  fireEvent.click(screen.getByRole('button', { name: 'Bàn giao' }));
  await waitFor(() => expect(mocks.command).toHaveBeenCalledOnce());
  expect(mocks.command.mock.calls[0][0]).toMatchObject({ path: 'goods-issues/issue/post', body: { expectedVersion: 3, recipientName: 'Anh Nam' } });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
it('edits the delivered quantity after the driver handover and completes the issue', async () => {
  mocks.permissions = ['goods_issue:read', 'goods_issue:update', 'goods_issue:post'];
  mocks.detail = { ...mocks.detail, workflowStatus: 'POSTED', header: { issueKind: 'SALE', fulfillmentMode: 'DIRECT', issuedToName: 'Tài xế Nam' }, salesOrder: { id: 'so', documentNo: 'ĐBH-1' }, warehouse: { id: 'w1', code: 'K1', name: 'Kho 1' },
    items: [{ _id: 'line', productNameSnapshot: 'Gạch', lotLabel: 'B1', qtyBase: '8', baseUnitSnapshot: 'viên', issuedQtyBase: '8', unconfirmedQtyBase: '8', saleUnitName: 'Thùng', baseUnitsPerSaleUnit: '4', sourceLocations: ['A1'], stagingLocations: [], preparedQtyBase: null }],
    capabilities: { canEdit: false, canCancel: false, canCreatePicking: false, canPost: false, canSetDelivered: true, canComplete: true } };
  mocks.command.mockReturnValue({ unwrap: () => Promise.resolve({ data: { id: 'issue' } }) });
  renderAt(<GoodsIssueDetailPage />);
  expect(screen.getByText(/Tài xế nhận hàng: Tài xế Nam/)).toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'Khách thực nhận Gạch' })).toHaveValue('2');
  fireEvent.change(screen.getByRole('textbox', { name: 'Khách thực nhận Gạch' }), { target: { value: '1.5' } });
  expect(screen.getByText('= 6 viên')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Lưu số lượng thực giao' }));
  await waitFor(() => expect(mocks.command).toHaveBeenCalledTimes(1));
  expect(mocks.command.mock.calls[0][0]).toMatchObject({ path: 'goods-issues/issue/delivered-quantities', body: { expectedVersion: 3, lines: [{ lineId: 'line', qtyBase: '6' }] } });
  fireEvent.click(screen.getByRole('button', { name: 'Hoàn tất' }));
  fireEvent.click(screen.getByRole('button', { name: 'Xem lại và xác nhận' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Xác nhận' }));
  await waitFor(() => expect(mocks.command).toHaveBeenCalledTimes(2));
  expect(mocks.command.mock.calls[1][0]).toMatchObject({ path: 'goods-issues/issue/complete', body: { expectedVersion: 3 } });
});
it('lists a sales issue raised from a customer purchase request', () => {
  mocks.detail.header = { issueKind: 'SALE', fulfillmentMode: 'DIRECT' };
  renderAt(<GoodsIssueListPage />, '/goods-issues');
  expect(screen.getByRole('link', { name: 'GI-1' })).toBeInTheDocument();
});
it('issues part of a customer purchase request and keeps the rest for a later round', async () => {
  mocks.direct = { warehouses: [{ id: 'w1', code: 'K1', name: 'Kho 1' }],
    orders: [{ id: 'so', documentNo: 'ĐBH-1', version: 4, customerName: 'Anh Bình', lines: [{ id: 'line1', productId: 'p1', lotId: 'lot1', lotCode: 'LOT-A', name: 'Gạch 60x60', unit: 'viên', enteredUnit: 'Thùng', baseUnitsPerUnit: '4', remainingQtyBase: '40', heldByBalance: { b1: '12' } }] }],
    stockSources: [{ id: 'b1', productId: 'p1', lotId: 'lot1', warehouseId: 'w1', label: 'A1 · LOT-A · 0', availableQtyBase: '0' }] };
  mocks.command.mockReturnValue({ unwrap: () => Promise.resolve({ data: { id: 'saved' } }) });
  renderAt(<GoodsIssueCreatePage />, '/goods-issues/create?salesOrderId=so');
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho xuất' }).parentElement!);
  fireEvent.click(await screen.findByText('K1, Kho 1'));
  const quantity = await screen.findByRole('textbox', { name: 'Số lượng xuất 1' });
  expect(quantity).toHaveValue('10');
  expect(screen.getByText('A1 · LOT-A, dùng được 12 viên')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Tạo phiếu xuất nháp' }));
  expect(await screen.findByText('Vị trí này chỉ còn 12 viên.')).toBeInTheDocument();
  fireEvent.change(quantity, { target: { value: '3' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo phiếu xuất nháp' }));
  await waitFor(() => expect(mocks.command).toHaveBeenCalled());
  expect(mocks.command.mock.calls[0][0]).toMatchObject({ path: 'goods-issues', body: { salesOrderId: 'so', warehouseId: 'w1', expectedVersion: 4, lines: [{ salesOrderLineId: 'line1', sourceBalanceId: 'b1', qtyBase: '12' }] } });
});
