import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GoodsIssueListPage } from '@features/goods-issues/GoodsIssueListPage';
import { GoodsIssueCreatePage } from '@features/goods-issues/GoodsIssueCreatePage';
import { GoodsIssueDetailPage } from '@features/goods-issues/GoodsIssueDetailPage';
const mocks = vi.hoisted(() => ({ role: 'warehouse', permissions: [] as string[], salesOnly: false, readError: false, create: vi.fn(), command: vi.fn(), direct: { orders: [], warehouses: [], stockSources: [] } as Record<string, unknown>, update: vi.fn(), confirm: vi.fn(), list: vi.fn(), detail: {} as Record<string, unknown> }));
vi.mock('@shared/hooks', () => ({ useCurrentRole: () => mocks.role, useHasPermission: (p: string) => mocks.permissions.includes(p), useDebounce: (s: string) => s }));
vi.mock('@features/return-workflows', () => ({ receiptPortions: () => undefined, volumeError: () => undefined, receiptPackagingOptions: [], useWorkflowCommandMutation: () => [mocks.command, { isLoading: false }], EvidenceUpload: () => null, RecordPicker: () => null }));
vi.mock('@shared/components/ExcelExportButton', () => ({ ExcelDocumentExportButton: () => null, ExcelExportButton: () => null }));
vi.mock('@features/goods-issues/api', () => ({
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

it.each([
  ['SUPPLIER_RETURN', 'PXNCC', 'Trả hàng NCC'],
  ['SUPPLIER_CUSTODY_RELEASE', 'PXGH', 'Trả hàng giữ hộ NCC'],
])('lists %s with its own document link and source', (issueKind, prefix, label) => {
  const number = `${prefix}-K1-261129-000001`;
  mocks.detail = { ...mocks.detail, id: number, documentNo: number, header: { issueKind, referenceNo: 'ĐTNCC-K1-261129-000001' } };
  renderAt(<GoodsIssueListPage />, '/goods-issues');
  expect(screen.getByRole('link', { name: number })).toHaveAttribute('href', `/goods-issues/${number}`);
  expect(screen.getByText(label)).toBeInTheDocument();
  expect(screen.getByText('ĐTNCC-K1-261129-000001')).toBeInTheDocument();
});

it('links to the purchase request without offering a second entry to customer returns', () => {
  mocks.role = 'sales';
  mocks.permissions.push('customer_return:create');
  Object.assign(mocks.detail, {
    header: { issueKind: 'SALE', fulfillmentMode: 'DIRECT' }, workflowStatus: 'POSTED',
    salesOrder: { id: 'order', documentNo: 'SO-1' }, customerReceipts: [{ issueLineId: 'line', quantityBase: '4' }],
  });
  renderAt(<GoodsIssueDetailPage />);
  expect(screen.getByRole('link', { name: 'Yêu cầu mua hàng của khách: SO-1' })).toHaveAttribute('href', '/orders/order');
  expect(screen.queryByRole('link', { name: 'Tạo đề nghị khách trả hàng' })).not.toBeInTheDocument();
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
