import { cleanup, fireEvent, render as renderUi, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { ConfigProvider } from '@shared/ui';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { RecordPicker } from '@features/return-workflows/RecordPicker';
import { WorkflowCreatePage } from '@features/return-workflows/create';
import { CommandForm } from '@features/return-workflows/command';
import { WorkflowTracePage } from '@features/return-workflows/trace';
import { ReturnDraftEditor } from '@features/return-workflows/detail/components/ReturnDraftEditor';
import { quantityError, receiptPortions } from '@features/return-workflows/quantity';
import type { LookupRow, WorkflowDocument, WorkflowOptions } from '@features/return-workflows/api';

const state = vi.hoisted(() => ({ calls: [] as Record<string, unknown>[], mutate: vi.fn(), rows: [] as LookupRow[], sourceRows: [] as LookupRow[] }));
vi.mock('@features/return-workflows/api', () => ({
  useWorkflowOptionsQuery: () => ({ data: { warehouses: [{ _id: 'w1', code: 'K01', name: 'Kho 1' }, { _id: 'w2', code: 'K02', name: 'Kho 2' }], permissions: ['customer_return:create', 'defect:create', 'supplier_return:create'], locations: [] }, refetch: vi.fn() }),
  useWorkflowCommandMutation: () => [state.mutate, { isLoading: false }],
  useLazyReturnDraftReviewQuery: () => [vi.fn(), { currentData: ['a', 'b'].map(lineId => ({ lineId, available: '6', sourceAvailable: '6' })) }],
  useLazyWorkflowTraceEvidenceQuery: () => [vi.fn()],
  useWorkflowTraceRecordsQuery: (query: Record<string, unknown>) => { state.calls.push(query); return { data: { lot: { manufacturerLot: 'LOT-01' } }, currentData: { items: [{ _id: 'record', documentNo: 'DOC-01', quantityBase: '4' }], total: 21 }, refetch: vi.fn() }; },
  useWorkflowLookupQuery: (query: Record<string, unknown>, options: { skip: boolean }) => {
    if (!options.skip) state.calls.push(query);
    const all = query.kind === 'sources' ? state.sourceRows.filter(row => (!query.withoutSalesOrder || !row.salesOrderId) && (!query.salesOrderId || row.salesOrderId === query.salesOrderId) && (!query.documentId || row.documentId === query.documentId) && (!query.search || [row.documentNo, row.referenceNo, row.name, row.manufacturerLot].some(value => value?.toLocaleLowerCase().includes(String(query.search).toLocaleLowerCase())))) : state.rows.filter(row => (!query.salesOrderId || row._id === query.salesOrderId) && (!query.search || row.code?.includes(String(query.search))));
    const offset = (Number(query.page) - 1) * 10;
    return { currentData: options.skip ? undefined : { items: all.slice(offset, offset + 10), total: all.length }, isFetching: false, refetch: vi.fn() };
  },
}));
beforeEach(() => {
  state.calls = []; state.rows = Array.from({ length: 21 }, (_, i) => ({ _id: `c${i}`, code: `KH-${String(i + 1).padStart(3, '0')}`, name: `Khách ${i + 1}` }));
  state.sourceRows = [{ _id: 'source', documentNo: 'PX-01', name: 'Gạch mẫu', qtyBase: '10', availableQty: '6', unit: 'Viên' }];
  state.mutate.mockReset().mockReturnValue({ unwrap: async () => ({ data: { id: 'new' } }) });
});
afterEach(cleanup);
const render = (ui: ReactNode) => renderUi(ui, { wrapper: ({ children }) => <ConfigProvider theme={{ token: { motion: false } }}>{children}</ConfigProvider> });
const user = () => ({ click: async (element: HTMLElement) => { fireEvent.click(element); }, type: async (element: HTMLElement, value: string) => { fireEvent.change(element, { target: { value } }); } });
async function chooseFirst(title: string, index = 0) {
  const picker = () => screen.getAllByRole('combobox', { name: new RegExp(title, 'i') })[index];
  await waitFor(() => expect(picker()).toBeEnabled());
  fireEvent.mouseDown(picker());
  fireEvent.click((await screen.findAllByText(/^PX-01, (?:Mã ngoài [^,]+, )?Gạch mẫu, 10 Viên, Còn \d+ Viên$/)).at(-1)!);
}
it('omits packaging portions when customer inspection records that no goods arrived', () => {
  expect(receiptPortions('OPEN', '0.0', '500')).toBeUndefined();
  expect(receiptPortions('LOOSE', '1', '0,0000005')).toEqual([{ packagingState: 'LOOSE', quantityBase: '1', measuredVolumeMm3: '500' }]);
});
it('searches and paginates in a dropdown without opening a selection modal', async () => {
  const onChange = vi.fn(); render(<RecordPicker kind="customers" title="Khách hàng" onChange={onChange} />);
  expect(state.calls).toHaveLength(0);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Khách hàng' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Sau' }));
  expect(state.calls.at(-1)?.page).toBe(2);
  fireEvent.change(screen.getByRole('combobox', { name: 'Khách hàng' }), { target: { value: 'KH-021' } });
  await waitFor(() => expect(state.calls.at(-1)).toMatchObject({ page: 1, search: 'KH-021' }));
  fireEvent.click(await screen.findByText('KH-021, Khách 21'));
  expect(onChange).toHaveBeenCalledWith('c20');
});
it('clears a selected source and entered quantity when the warehouse changes', async () => {
  render(<MemoryRouter><WorkflowCreatePage resource="customer-returns" /></MemoryRouter>);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho xử lý' }));
  await user().click(await screen.findByText('K01, Kho 1'));
  await chooseFirst('dòng nguồn');
  const quantity = screen.getByRole('textbox', { name: 'Số lượng phần 1' });
  await user().type(quantity, '4');
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho xử lý' }));
  await user().click(await screen.findByText('K02, Kho 2'));
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Số lượng phần 1' })).toHaveValue(''));
  expect(screen.getByRole('textbox', { name: 'Số lượng phần 1' })).toBeDisabled();
  expect(screen.getByRole('combobox', { name: 'Dòng nguồn' })).toBeInTheDocument();
});
it('fills and locks the customer name from a Goods Issue snapshot', async () => {
  state.sourceRows = [{ _id: 'source', documentNo: 'PX-01', name: 'Gạch mẫu', qtyBase: '10', availableQty: '6', unit: 'Viên', customerName: 'Khách phiếu PX-01', customerPhone: '0900000000' }];
  render(<MemoryRouter><WorkflowCreatePage resource="customer-returns" /></MemoryRouter>);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho xử lý' }));
  fireEvent.click(await screen.findByText('K01, Kho 1'));
  await chooseFirst('dòng nguồn');
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng phần 1' }), { target: { value: '2' } });
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Tên khách hàng' })).toHaveValue('Khách phiếu PX-01'));
  expect(screen.getByRole('textbox', { name: 'Tên khách hàng' })).toBeDisabled();
  expect(screen.getByRole('textbox', { name: 'Số điện thoại liên hệ cho lần trả hàng (không bắt buộc)' })).toHaveValue('0900000000');
  expect(screen.getByRole('textbox', { name: 'Số điện thoại liên hệ cho lần trả hàng (không bắt buộc)' })).toBeEnabled();
});
it('searches a customer-return source by external order reference and labels the selected PXB', async () => {
  state.sourceRows = [{ _id: 'source', documentNo: 'PXB-K01-000001', referenceNo: 'DEMO-XUAT-TRUNG-01', name: 'Gạch mẫu', manufacturerLot: 'LOT-01', qtyBase: '8', availableQty: '8', unit: 'Viên' }];
  render(<RecordPicker kind="sources" title="Dòng nguồn" filters={{ purpose: 'customer-returns', warehouseId: 'w1' }} />);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Dòng nguồn' }));
  const picker = screen.getByRole('combobox', { name: 'Dòng nguồn' });
  fireEvent.change(picker, { target: { value: 'DEMO-XUAT-TRUNG-01' } });
  await waitFor(() => expect(state.calls.at(-1)).toMatchObject({ search: 'DEMO-XUAT-TRUNG-01', purpose: 'customer-returns' }));
  expect(await screen.findByText('PXB-K01-000001, Mã ngoài DEMO-XUAT-TRUNG-01, Gạch mẫu, LOT-01, 8 Viên, Còn 8 Viên')).toBeInTheDocument();
});
it('stages a standalone posted issue before creating a return without a manual reference', async () => {
  state.sourceRows[0].documentKind = 'GI_SALE';
  render(<MemoryRouter><WorkflowCreatePage resource="customer-returns" /></MemoryRouter>);
  expect(screen.getByRole('heading', { name: 'Tạo đề nghị khách trả hàng' })).toBeInTheDocument();
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho xử lý' }));
  fireEvent.click(await screen.findByText('K01, Kho 1'));
  await chooseFirst('dòng nguồn');
  fireEvent.change(screen.getByRole('textbox', { name: 'Tên khách hàng' }), { target: { value: 'Khách từ phiếu xuất' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng phần 1' }), { target: { value: '4' } });
  expect(screen.getByRole('heading', { name: 'Danh sách sản phẩm' })).toBeVisible();
  const table = screen.getByRole('table');
  expect(within(table).getByRole('columnheader', { name: 'Sản phẩm' })).toBeVisible();
  expect(within(table).getByText('Gạch mẫu')).toBeVisible();
  expect(within(table).getByText('Đơn vị gốc: Viên')).toBeVisible();
  expect(within(table).getByText('PX-01')).toBeVisible();
  expect(screen.getByRole('textbox', { name: 'Số lượng phần 1' })).toHaveValue('4');
  expect(state.mutate).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole('textbox', { name: 'Lý do / ghi chú chung' }), { target: { value: 'Khách trả hàng' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo đề nghị' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Xác nhận gửi' }));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledOnce());
  const { body } = state.mutate.mock.calls[0][0];
  expect(body).toMatchObject({ customerName: 'Khách từ phiếu xuất', lines: [{ salesIssueLineId: 'source', qtyBase: '4', reason: 'Khách trả hàng' }] });
  expect(body).not.toHaveProperty('salesOrderReference');
  expect(body).not.toHaveProperty('salesOrderId');
});
it('uses a replenishment-style unit selector and combines cartons and pieces across return parts', async () => {
  state.sourceRows = [{ _id: 'source', documentNo: 'PX-01', name: 'Gạch mẫu', documentKind: 'GI_SALE', unit: 'Viên', qtyBase: '8',
    availableQty: '6', baseUnitsPerPackage: '4', customerName: 'Khách mẫu',
    returnAllowance: { basis: 'RECEIVED', basisQty: '7', claimedQty: '1' },
    sourceLots: [{ lotId: 'lot', manufacturerLot: 'LOT-01', quantityBase: '8', claimedQty: '1', availableQty: '7' }] }];
  render(<MemoryRouter><WorkflowCreatePage resource="customer-returns" /></MemoryRouter>);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho xử lý' }));
  fireEvent.click(await screen.findByText('K01, Kho 1'));
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Dòng nguồn' })).toBeEnabled());
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Dòng nguồn' }));
  fireEvent.click(await screen.findByText('PX-01, Gạch mẫu, 2 Hộp, Còn 1 Hộp + 2 Viên'));
  const quantity = await screen.findByRole('textbox', { name: 'Số lượng phần 1' });
  expect(screen.getByText('Còn đề nghị 1 Hộp + 2 Viên')).toBeVisible();
  fireEvent.change(quantity, { target: { value: '6' } });
  expect(await screen.findByText('Còn đề nghị 0 Viên')).toBeVisible();
  fireEvent.change(quantity, { target: { value: '' } });
  expect(await screen.findByText('Còn đề nghị 1 Hộp + 2 Viên')).toBeVisible();
  const shipment = screen.getByLabelText('Hạn mức dòng chứng từ');
  const lot = screen.getByLabelText('Hạn mức lô đã chọn');
  expect(shipment).toHaveTextContent(/Khách đã nhận\s*1 Hộp \+ 3 Viên/);
  expect(lot).toHaveTextContent(/Đã xuất theo lô\s*2 Hộp/);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Đơn vị nhập phần 1' }));
  fireEvent.click(await screen.findByText('Hộp', { exact: true }));
  await waitFor(() => expect(screen.getByRole('table')).toHaveTextContent('1 hộp = 4 Viên'));
  expect(shipment).toHaveTextContent(/Khách đã nhận\s*1 Hộp \+ 3 Viên/);
  expect(shipment).toHaveTextContent(/Đã dùng hạn mức\s*1 Viên/);
  expect(shipment).toHaveTextContent(/Còn theo dòng\s*1 Hộp \+ 2 Viên/);
  expect(lot).toHaveTextContent(/Đã xuất theo lô\s*2 Hộp/);
  expect(lot).toHaveTextContent(/Đã dùng hạn mức\s*1 Viên/);
  expect(lot).toHaveTextContent(/Còn theo lô\s*1 Hộp \+ 3 Viên/);
  expect(screen.getByText('Còn đề nghị 1 Hộp + 2 Viên')).toBeVisible();
  fireEvent.change(quantity, { target: { value: '2' } });
  await screen.findByText(/Số lượng vượt mức 6/);
  fireEvent.change(quantity, { target: { value: '1' } });
  await waitFor(() => expect(screen.getByRole('table')).toHaveTextContent('Quy đổi 4 Viên'));
  fireEvent.click(screen.getByRole('button', { name: 'Chia thêm phần' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng phần 2' }), { target: { value: '2' } });
  await waitFor(() => expect(screen.getByRole('table')).toHaveTextContent('LOT-01'));
  fireEvent.change(screen.getByRole('textbox', { name: 'Lý do / ghi chú chung' }), { target: { value: 'Trả hàng' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo đề nghị' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Xác nhận gửi' }));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledOnce());
  expect(state.mutate.mock.calls[0][0].body.lines).toMatchObject([{ lotId: 'lot', qtyBase: '4' }, { lotId: 'lot', qtyBase: '2' }]);
});
it('uses the selected lot carton size and keeps the mixed shipment allowance in base units', async () => {
  state.sourceRows = [{ _id: 'source', documentNo: 'PX-01', name: 'Gạch mẫu', documentKind: 'GI_SALE', unit: 'Viên',
    qtyBase: '20', availableQty: '20', customerName: 'Khách mẫu',
    returnAllowance: { basis: 'RECEIVED', basisQty: '20', claimedQty: '0' },
    sourceLots: [
      { lotId: 'a', manufacturerLot: 'LOT-A', quantityBase: '8', availableQty: '8', baseUnitsPerPackage: '4' },
      { lotId: 'b', manufacturerLot: 'LOT-B', quantityBase: '12', availableQty: '12', baseUnitsPerPackage: '6' },
    ] }];
  render(<MemoryRouter><WorkflowCreatePage resource="customer-returns" /></MemoryRouter>);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho xử lý' }));
  fireEvent.click(await screen.findByText('K01, Kho 1'));
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Dòng nguồn' })).toBeEnabled());
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Dòng nguồn' }));
  fireEvent.click(await screen.findByText('PX-01, Gạch mẫu, 20 Viên, Còn 20 Viên'));
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Lô hàng khách trả' }));
  fireEvent.click(await screen.findByText('LOT-B · còn 2 Hộp'));
  expect(screen.getByLabelText('Hạn mức dòng chứng từ')).toHaveTextContent(/Khách đã nhận\s*20 Viên/);
  expect(screen.getByLabelText('Hạn mức lô đã chọn')).toHaveTextContent(/Đã xuất theo lô\s*2 Hộp/);
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng phần 1' }), { target: { value: '2' } });
  expect(await screen.findByText('Còn đề nghị 1 Hộp + 4 Viên')).toBeVisible();
});
it('offers square metres as an entry unit while showing the remaining allowance in base units', async () => {
  Object.assign(state.sourceRows[0], { enteredUnit: 'M2', baseUnitsPerUnit: '2.5', wholeBaseUnits: true });
  render(<MemoryRouter><WorkflowCreatePage resource="customer-returns" /></MemoryRouter>);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho xử lý' }));
  fireEvent.click(await screen.findByText('K01, Kho 1'));
  await chooseFirst('dòng nguồn');
  fireEvent.change(screen.getByRole('textbox', { name: 'Tên khách hàng' }), { target: { value: 'Khách mẫu' } });
  const quantity = screen.getByRole('textbox', { name: 'Số lượng phần 1' });
  fireEvent.change(quantity, { target: { value: '2' } });
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Đơn vị nhập phần 1' }));
  fireEvent.click(await screen.findByText('m²', { exact: true }));
  await screen.findByText('Còn đề nghị 6 Viên');
  expect(quantity).toHaveValue('');
  fireEvent.change(quantity, { target: { value: '1,6' } });
  await waitFor(() => expect(screen.getByRole('table')).toHaveTextContent('Quy đổi 4 Viên'));
  fireEvent.change(screen.getByRole('textbox', { name: 'Lý do / ghi chú chung' }), { target: { value: 'Trả hàng' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledOnce());
  expect(state.mutate.mock.calls[0][0].body).toMatchObject({ saveDraft: true, lines: [{ salesIssueLineId: 'source', qtyBase: '4' }] });
});
it.each([
  { link: 'salesOrderId=order', warehouses: ['w1'], expectedWarehouse: 'K01, Kho 1', issue: undefined },
  { link: 'salesOrderId=order', warehouses: ['w1', 'w2'], expectedWarehouse: undefined, issue: undefined },
  { link: 'salesOrderId=order&issueId=PX-01', warehouses: ['w1'], expectedWarehouse: 'K01, Kho 1', issue: 'PX-01' },
])('prefills the linked purchase request with $link and $warehouses', async ({ link, warehouses, expectedWarehouse, issue }) => {
  state.rows = [{ _id: 'order', documentNo: 'ĐBH-01', customerName: 'Khách A', customerPhone: '0901234567', warehouseIds: warehouses }];
  state.sourceRows = [{ _id: 'source', documentId: 'PX-01', documentNo: 'PX-01', salesOrderId: 'order',
    name: 'Gạch mẫu', qtyBase: '10', availableQty: '6', unit: 'Viên', sourceLots: [{ lotId: 'lot', manufacturerLot: 'LOT-01', quantityBase: '10', availableQty: '6' }] }];
  render(<MemoryRouter initialEntries={['/returns/create?' + link]}><WorkflowCreatePage resource="customer-returns" /></MemoryRouter>);
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Tên khách hàng' })).toHaveValue('Khách A'));
  expect(screen.getByRole('textbox', { name: 'Số điện thoại liên hệ cho lần trả hàng (không bắt buộc)' })).toHaveValue('0901234567');
  expect(screen.getByText('ĐBH-01')).toBeVisible();
  if (expectedWarehouse) expect(screen.getByText(expectedWarehouse)).toBeVisible();
  else {
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho xử lý' }));
    fireEvent.click(await screen.findByText('K02, Kho 2'));
    const sourcePicker = () => screen.getByRole('combobox', { name: 'Dòng nguồn' });
    await waitFor(() => expect(sourcePicker()).toBeEnabled());
    fireEvent.mouseDown(sourcePicker());
    await waitFor(() => expect(state.calls).toContainEqual(expect.objectContaining({ kind: 'sources', warehouseId: 'w2', salesOrderId: 'order' })));
    expect(screen.getByRole('textbox', { name: 'Tên khách hàng' })).toHaveValue('Khách A');
  }
  expect(screen.getByText('Chưa chọn sản phẩm')).toBeVisible();
  if (issue) {
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Dòng nguồn' }));
    await waitFor(() => expect(state.calls.at(-1)).toMatchObject({ documentId: issue }));
  }
});

it('submits two goods issues under the selected purchase request', async () => {
  state.rows = [{ _id: 'order', documentNo: 'ĐBH-01', customerName: 'Khách theo yêu cầu', customerPhone: '0901234567' }];
  state.sourceRows = ['PX-01','PX-02'].map(documentNo => ({
    _id: documentNo + '-line', documentId: documentNo, documentNo, salesOrderId: 'order', name: 'Gạch mẫu',
    qtyBase: '10', availableQty: '6', unit: 'Viên', customerName: 'Khách A',
  }));
  render(<MemoryRouter><WorkflowCreatePage resource="customer-returns" /></MemoryRouter>);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho xử lý' }));
  fireEvent.click(await screen.findByText('K01, Kho 1'));
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Dòng nguồn' })).toBeEnabled());
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Dòng nguồn' }));
  await waitFor(() => expect(state.calls.at(-1)).toMatchObject({ withoutSalesOrder: 'true' }));
  expect(await screen.findByText('Không có kết quả phù hợp')).toBeInTheDocument();
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Dòng nguồn' }));
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Yêu cầu mua hàng' })).toBeEnabled());
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Yêu cầu mua hàng' }));
  fireEvent.click(await screen.findByText('ĐBH-01'));
  const customer = screen.getByRole('textbox', { name: 'Tên khách hàng' });
  const phone = screen.getByRole('textbox', { name: 'Số điện thoại liên hệ cho lần trả hàng (không bắt buộc)' });
  expect(customer).toHaveValue('Khách theo yêu cầu');
  expect(customer).toBeDisabled();
  expect(phone).toHaveValue('0901234567');
  expect(phone).toBeEnabled();
  fireEvent.change(phone, { target: { value: '0907654321' } });
  for (const [index, row] of state.sourceRows.entries()) {
    if (index > 0) fireEvent.click(screen.getByRole('button', { name: 'Thêm dòng hàng' }));
    fireEvent.mouseDown(screen.getAllByRole('combobox', { name: 'Dòng nguồn' })[index]);
    await waitFor(() => expect(state.calls.at(-1)).toMatchObject({ salesOrderId: 'order', warehouseId: 'w1' }));
    expect(state.calls.at(-1)).not.toHaveProperty('documentId');
    fireEvent.click((await screen.findAllByText(row.documentNo + ', Gạch mẫu, 10 Viên, Còn 6 Viên')).at(-1)!);
    fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng phần ' + (index + 1) }), { target: { value: '2' } });
      await waitFor(() => expect(screen.getByRole('table')).toHaveTextContent(row.documentNo!));
  }
  fireEvent.change(screen.getByRole('textbox', { name: 'Lý do / ghi chú chung' }), { target: { value: 'Trả hàng' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo đề nghị' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Xác nhận gửi' }));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledOnce());
  const { body } = state.mutate.mock.calls[0][0];
  expect(body).toMatchObject({ salesOrderId: 'order', lines: [{salesIssueLineId:'PX-01-line'}, {salesIssueLineId:'PX-02-line'}] });
  expect(body).toMatchObject({ customerName: 'Khách theo yêu cầu', customerPhone: '0907654321' });
  expect(body).not.toHaveProperty('salesOrderReference');
});
it('shares the available stock across rows of one balance and submits separate balances', async () => {
  state.rows = [{ _id: 'supplier', code: 'NCC-01', name: 'Nhà cung cấp mẫu' },
    { _id: 'balance', code: 'BIN-01', name: 'Gạch mẫu', ownerType: 'STORE', lotId: 'lot', locationCode: 'TRUNG-STOCK', availableQty: '8' },
    { _id: 'balance-two', code: 'BIN-02', name: 'Gạch thứ hai', ownerType: 'STORE', lotId: 'lot-two', locationCode: 'TRUNG-STOCK-02' }];
  state.sourceRows = ['PN-01', 'PN-02'].map(documentNo => ({
    _id: documentNo, documentNo, documentKind: 'PURCHASE', productCode: 'AP6601', name: 'Gạch mẫu', manufacturerLot: 'LOT-01',
    qtyBase: '20', availableQty: '8', baseUnitsPerPackage: '4', unit: 'Viên',
  }));
  render(<MemoryRouter><WorkflowCreatePage resource="supplier-returns" /></MemoryRouter>);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho xử lý' }));
  fireEvent.click(await screen.findByText('K01, Kho 1'));
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Nhà cung cấp' }));
  fireEvent.click(await screen.findByText('NCC-01, Nhà cung cấp mẫu'));
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Hàng tồn' })).toBeEnabled());
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Hàng tồn' }));
  fireEvent.click((await screen.findAllByText(/BIN-01, Gạch mẫu, TRUNG-STOCK/)).at(-1)!);
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Dòng nguồn' })).toBeEnabled());
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Dòng nguồn' }));
  expect(state.calls.at(-1)).toMatchObject({ kind: 'sources', warehouseId: 'w1', supplierId: 'supplier', lotId: 'lot', balanceId: 'balance' });
  fireEvent.click(await screen.findByText(/PN-01, Gạch mẫu, LOT-01, 5 Hộp, Còn 2 Hộp/));
  expect(screen.getByRole('heading', { name: 'Danh sách sản phẩm' })).toBeVisible();
  const table = within(screen.getByRole('table'));
  expect(table.getByRole('columnheader', { name: 'Sản phẩm' })).toBeVisible();
  expect(table.getByRole('cell', { name: /AP6601 - Gạch mẫu/ })).toBeVisible();
  expect(table.getByRole('cell', { name: /TRUNG-STOCK/ })).toBeVisible();
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng phần 1' }), { target: { value: '2' } });
  expect(await screen.findByText('Còn đề nghị 1 Hộp + 2 Viên')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Thêm dòng hàng' }));
  const secondStock = screen.getAllByRole('combobox', { name: 'Hàng tồn' })[1];
  const secondSource = () => screen.getAllByRole('combobox', { name: 'Dòng nguồn' })[1];
  fireEvent.mouseDown(secondStock);
  fireEvent.click((await screen.findAllByText(/BIN-01, Gạch mẫu, TRUNG-STOCK/)).at(-1)!);
  await waitFor(() => expect(secondSource()).toBeEnabled());
  fireEvent.mouseDown(secondSource());
  fireEvent.click((await screen.findAllByText(/PN-02, Gạch mẫu, LOT-01, 5 Hộp, Còn 2 Hộp/)).at(-1)!);
  const secondQuantity = screen.getByRole('textbox', { name: 'Số lượng phần 2' });
  fireEvent.change(secondQuantity, { target: { value: '5' } });
  await waitFor(() => expect(screen.getAllByText('Còn đề nghị 1 Viên')).toHaveLength(2));
  fireEvent.change(secondQuantity, { target: { value: '7' } });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Tạo đề nghị' })).toBeDisabled());
  fireEvent.mouseDown(secondStock);
  const stockOption = (await screen.findAllByText(/BIN-02, Gạch thứ hai, TRUNG-STOCK-02/))
    .find(option => option.closest('.ant-select-dropdown') && !option.closest('.ant-select-dropdown-hidden'));
  fireEvent.click(stockOption!);
  await waitFor(() => expect(secondSource()).toBeEnabled());
  fireEvent.mouseDown(secondSource());
  await waitFor(() => expect(state.calls).toContainEqual(expect.objectContaining({ kind: 'sources', lotId: 'lot-two', balanceId: 'balance-two' })));
  fireEvent.click((await screen.findAllByText(/PN-02, Gạch mẫu, LOT-01, 5 Hộp, Còn 2 Hộp/)).at(-1)!);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Đơn vị nhập phần 2' }));
  fireEvent.click(await screen.findByText('Hộp', { exact: true }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng phần 2' }), { target: { value: '1' } });
  await waitFor(() => expect(screen.getByRole('table')).toHaveTextContent('Quy đổi 4 Viên'));
  fireEvent.change(screen.getByRole('textbox', { name: 'Lý do / ghi chú chung' }), { target: { value: 'Trả hàng thử' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo đề nghị' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Xác nhận gửi' }));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledOnce());
  expect(state.mutate.mock.calls[0][0].body).toMatchObject({
    supplierId: 'supplier', lines: [{ originLineId: 'PN-01', balanceId: 'balance', qtyBase: '2' },
      { originLineId: 'PN-02', balanceId: 'balance-two', qtyBase: '4' }],
  });
});
it('does not silently propose scrapping or prefill an observed defect quantity', () => {
  render(<MemoryRouter><WorkflowCreatePage resource="defects" /></MemoryRouter>);
  expect(screen.queryByRole('combobox', { name: 'Hướng xử lý đề xuất' })).not.toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'Số lượng nghi lỗi' })).toHaveValue('');
  expect(state.mutate).not.toHaveBeenCalled();
});
it('splits a customer source into independent blank parts while enforcing the combined source limit', async () => {
  render(<MemoryRouter><WorkflowCreatePage resource="customer-returns" /></MemoryRouter>);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho xử lý' }));
  fireEvent.click(await screen.findByText('K01, Kho 1'));
  await chooseFirst('dòng nguồn');
  fireEvent.change(screen.getByRole('textbox', { name: 'Tên khách hàng' }), { target: { value: 'Khách từ phiếu xuất' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng phần 1' }), { target: { value: '4' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Chia thêm phần' }));
  expect(screen.getByRole('textbox', { name: 'Số lượng phần 2' })).toHaveValue('');
  await waitFor(() => expect(screen.getAllByText('Còn đề nghị 2 Viên')).toHaveLength(2));
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng phần 2' }), { target: { value: '3' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Lý do / ghi chú chung' }), { target: { value: 'Chia phần kiểm hàng' } });
  expect(await screen.findAllByText('Tổng các phần vượt lượng còn được đề nghị.')).toHaveLength(2);
  expect(screen.getByRole('button', { name: 'Tạo đề nghị' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Lưu nháp' })).toBeDisabled();
  expect(state.mutate).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng phần 2' }), { target: { value: '2' } });
  await waitFor(() => expect(screen.getAllByText('Còn đề nghị 0 Viên')).toHaveLength(2));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Tạo đề nghị' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Tạo đề nghị' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Xác nhận gửi' }));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledOnce());
  expect(state.mutate.mock.calls[0][0].body.lines.map((line: Record<string, string>) => [line.salesIssueLineId, line.qtyBase])).toEqual([['source', '4'], ['source', '2']]);
});
it('blocks a saved customer draft edit that exceeds the combined source allowance', async () => {
  const draft: WorkflowDocument = {
    _id: 'return-draft', documentNo: 'CR-DRAFT', documentKind: 'CUSTOMER_RETURN', workflowStatus: 'DRAFT', version: 1,
    lines: ['a', 'b'].map(_id => ({
      _id, productId: 'p', productNameSnapshot: 'Gạch mẫu', qtyBase: '3', baseUnitSnapshot: 'Viên',
      details: { originalIssueLineId: 'shared-source', reason: 'Khách trả' },
    })),
  };
  render(<MemoryRouter><ReturnDraftEditor doc={draft} resource="customer-returns" warehouse="Kho mẫu" onSaved={vi.fn()} /></MemoryRouter>);
  const quantities = screen.getAllByRole('textbox', { name: 'Số lượng đề nghị' });
  fireEvent.change(quantities[1], { target: { value: '4' } });
  expect(await screen.findAllByText('Tổng các phần vượt lượng còn được đề nghị.')).toHaveLength(2);
  expect(screen.getByRole('button', { name: 'Lưu chỉnh sửa' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Gửi đề nghị' })).toBeDisabled();
  expect(state.mutate).not.toHaveBeenCalled();
  fireEvent.change(quantities[0], { target: { value: '2' } });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Lưu chỉnh sửa' })).toBeEnabled());
});
it('lets Sales allocate one return request across the lots recorded on a Goods Issue', async () => {
  state.sourceRows = [{ _id: 'source', documentNo: 'PX-01', name: 'Gạch mẫu', qtyBase: '10', availableQty: '4', unit: 'Viên', sourceLots: [
    { lotId: 'lot1', manufacturerLot: 'LOT-01', quantityBase: '4', claimedQty: '0', availableQty: '4' },
    { lotId: 'lot2', manufacturerLot: 'LOT-02', quantityBase: '3', claimedQty: '1', availableQty: '2' },
  ] }];
  render(<MemoryRouter><WorkflowCreatePage resource="customer-returns" /></MemoryRouter>);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho xử lý' }));
  fireEvent.click(await screen.findByText('K01, Kho 1'));
  await chooseFirst('dòng nguồn');
  expect(screen.queryByLabelText('Hạn mức lô đã chọn')).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox', { name: 'Tên khách hàng' }), { target: { value: 'Multi lot customer' } });
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Lô hàng khách trả' }));
  fireEvent.click(await screen.findByText('LOT-01 · còn 4 Viên'));
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng phần 1' }), { target: { value: '2' } });
  await waitFor(() => expect(screen.getByRole('table')).toHaveTextContent('LOT-01'));
  fireEvent.click(screen.getByRole('button', { name: 'Thêm dòng hàng' }));
  await chooseFirst('dòng nguồn', 1);
  fireEvent.mouseDown(screen.getAllByRole('combobox', { name: 'Lô hàng khách trả' })[1]);
  fireEvent.click((await screen.findAllByText('LOT-02 · còn 2 Viên')).at(-1)!);
  expect(screen.getAllByLabelText('Hạn mức lô đã chọn')[1]).toHaveTextContent(/Đã xuất theo lô\s*3 Viên.*Còn theo lô\s*2 Viên/);
  await waitFor(() => expect(screen.getAllByText('Còn đề nghị 2 Viên')).toHaveLength(2));
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng phần 1' }), { target: { value: '3' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng phần 2' }), { target: { value: '2' } });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Tạo đề nghị' })).toBeDisabled());
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng phần 2' }), { target: { value: '1' } });
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Số lượng phần 2' })).toHaveValue('1'));
  fireEvent.change(screen.getByRole('textbox', { name: 'Lý do / ghi chú chung' }), { target: { value: 'Verified batch labels' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo đề nghị' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Xác nhận gửi' }));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledOnce());
  expect(state.mutate.mock.calls[0][0].body.lines.map((line: Record<string, string>) => [line.salesIssueLineId, line.lotId, line.qtyBase])).toEqual([
    ['source', 'lot1', '3'], ['source', 'lot2', '1'],
  ]);
});
const doc: WorkflowDocument = { _id: 'return', documentNo: 'SR-01', documentKind: 'SUPPLIER_RETURN', workflowStatus: 'ACKNOWLEDGED', version: 1, header: { warehouseId: 'w1' }, lines: [{ _id: 'line', productId: 'p', productNameSnapshot: 'Gạch mẫu', qtyBase: '10', baseUnitSnapshot: 'Viên' }], evidence: [] };
const options = { locations: [] } as unknown as WorkflowOptions;
it('resumes an older approved defect plan when the newest plan has already been executed', () => {
  render(<CommandForm resource="defects" action="execute" o={options} onDone={vi.fn()} doc={{...doc,dispositions:[
    {document:{...doc,_id:'new',workflowStatus:'APPROVED'},lines:[{_id:'finished',productId:'p',productNameSnapshot:'Phần đã xử lý',qtyBase:'4',remainingQtyBase:'0'}]},
    {document:{...doc,_id:'old',workflowStatus:'APPROVED'},lines:[{_id:'pending',productId:'p',productNameSnapshot:'Phần chưa xử lý',qtyBase:'4',remainingQtyBase:'2'}]},
  ]}} />);
  expect(screen.getByText('Phần chưa xử lý')).toBeInTheDocument();
  expect(screen.queryByText('Phần đã xử lý')).not.toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'Số lượng thực tế (đơn vị gốc)' })).toHaveValue('');
});
it('shows an approval quantity only for acceptance and sets rejection quantity to zero', async () => {
  const defectDoc: WorkflowDocument = {
    ...doc,
    _id: 'defect',
    documentNo: 'BCH-01',
    documentKind: 'DEFECT',
    dispositions: [{ document: doc, lines: [{ _id: 'defect-line', productId: 'p', productNameSnapshot: 'Gạch mẫu', qtyBase: '4', baseUnitSnapshot: 'Viên' }] }],
  };
  render(<CommandForm resource="defects" doc={defectDoc} action="decision" o={options} onDone={vi.fn()} />);
  expect(screen.getByRole('textbox', { name: 'Số lượng chấp nhận' })).toHaveValue('4');
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Quyết định' }));
  fireEvent.click(await screen.findByText('Từ chối'));
  await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Số lượng chấp nhận' })).not.toBeInTheDocument());
  expect(screen.getByText(/Số lượng chấp nhận: 0 Viên/)).toBeInTheDocument();
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Quyết định' }));
  fireEvent.click(await screen.findByText('Chấp nhận'));
  expect(await screen.findByRole('textbox', { name: 'Số lượng chấp nhận' })).toHaveValue('4');
});
it('reviews supplier closure and submits only fields accepted by the close API', async () => {
  render(<CommandForm resource="supplier-returns" doc={doc} action="close" o={options} onDone={vi.fn()} />);
  await user().type(screen.getByRole('textbox', { name: 'Lý do / ghi chú' }), 'Đã đối chiếu đầy đủ');
  await user().click(screen.getByRole('button', { name: 'Kiểm tra trước khi xác nhận' }));
  expect(state.mutate).not.toHaveBeenCalled();
  await user().click(await screen.findByRole('button', { name: 'Xác nhận thực hiện' }));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledOnce());
  const request = state.mutate.mock.calls[0][0];
  expect(request.path).toBe('supplier-returns/return/close');
  expect(request.body).toEqual({ expectedVersion: 1, idempotencyKey: expect.any(String), note: 'Đã đối chiếu đầy đủ' });
});
it('requires an explicit quantity on every supplier agreement row, including zero for refusal', async () => {
  render(<CommandForm resource="supplier-returns" doc={{ ...doc, lines: [
    { _id: 'a', productId: 'p', productNameSnapshot: 'Gạch A', qtyBase: '4', baseUnitSnapshot: 'Viên' },
    { _id: 'b', productId: 'p', productNameSnapshot: 'Gạch B', qtyBase: '5', baseUnitSnapshot: 'Viên' },
  ], evidence: [{ _id: 'evidence', mediaType: 'image/png' }] }} action="agreement" o={options} onDone={vi.fn()} />);
  expect(screen.getByRole('columnheader', { name: 'NCC đồng ý nhận' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Bỏ dòng khỏi lần xử lý này' })).not.toBeInTheDocument();
  const quantities = screen.getAllByRole('textbox', { name: 'Số lượng thực tế (Viên)' });
  fireEvent.change(quantities[0], { target: { value: '3' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Số / nội dung thỏa thuận NCC' }), { target: { value: 'Thỏa thuận' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Lý do / ghi chú' }), { target: { value: 'NCC từ chối dòng B' } });
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Chứng cứ (tùy chọn)' }));
  fireEvent.click((await screen.findAllByText(/^Ảnh 1,/)).at(-1)!);
  fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra trước khi xác nhận' }));
  expect(await screen.findByText('Vui lòng nhập thông tin này')).toBeInTheDocument();
  fireEvent.change(quantities[1], { target: { value: '0' } });
  fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra trước khi xác nhận' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Xác nhận thực hiện' }));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledOnce());
  expect(state.mutate.mock.calls[0][0].body.lines).toEqual([
    expect.objectContaining({ lineId: 'a', qtyBase: '3' }),
    expect.objectContaining({ lineId: 'b', qtyBase: '0' }),
  ]);
});
it('shows each posted supplier dispatch line in a compact acknowledgement row', async () => {
  const dispatch = (id: string, workflowStatus: string) => ({
    relationCode: 'SUPPLIER_RETURN_DISPATCH',
    document: { ...doc, _id: id, documentNo: id, workflowStatus },
    lines: [{ _id: id + '-line', productId: 'p', productNameSnapshot: 'Gạch mẫu', productImageUrl: '/tile.png', qtyBase: '4', baseUnitSnapshot: 'Viên' }],
  });
  render(<CommandForm resource="supplier-returns" doc={{ ...doc, linkedDocuments: [
    dispatch('PXNCC-01', 'POSTED'), dispatch('PXNCC-02', 'POSTED'), dispatch('PXNCC-NHAP', 'DRAFT'),
  ] }} action="acknowledgement" o={options} onDone={vi.fn()} />);
  expect(screen.getByRole('columnheader', { name: 'Kết quả NCC' })).toBeVisible();
  expect(screen.queryByText('PXNCC-NHAP')).not.toBeInTheDocument();
  expect(screen.queryByRole('combobox', { name: 'Đính chính biên nhận trước' })).not.toBeInTheDocument();
  const first = screen.getByRole('row', { name: /PXNCC-01/ });
  expect(first.querySelector('img')).toHaveAttribute('src', '/tile.png');
  await user().click(within(first).getByRole('button', { name: 'Bỏ dòng khỏi lần xử lý này' }));
  expect(screen.queryByRole('row', { name: /PXNCC-01/ })).not.toBeInTheDocument();
  expect(within(screen.getByRole('row', { name: /PXNCC-02/ })).getByRole('combobox', { name: 'Kết quả NCC thực nhận' })).toBeVisible();
});
it('shows the catalog thumbnail after Sales picks a return source', async () => {
  state.sourceRows[0].productImageUrl = '/catalog-tile.png';
  render(<MemoryRouter><WorkflowCreatePage resource="customer-returns" /></MemoryRouter>);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho xử lý' }));
  fireEvent.click(await screen.findByText('K01, Kho 1'));
  await chooseFirst('dòng nguồn');
  expect(screen.getByRole('table').querySelector('img')).toHaveAttribute('src', '/catalog-tile.png');
});
it('keeps actual quantities blank and preserves work when uploaded evidence refreshes the document', async () => {
  const props = { resource: 'supplier-returns' as const, doc, action: 'dispatch' as const, o: options, onDone: vi.fn() };
  const view = render(<CommandForm {...props} />);
  const quantity = screen.getByRole('textbox', { name: 'Số lượng thực tế (Viên)' });
  expect(quantity).toHaveValue(''); await user().type(quantity, '2');
  view.rerender(<CommandForm {...props} doc={{ ...doc, version: 2, evidence: [{ _id: 'proof', mediaType: 'image/png' }] }} />);
  expect(screen.getByRole('textbox', { name: 'Số lượng thực tế (Viên)' })).toHaveValue('2');
});
it('retains each line identity when a middle line is removed from a partial operation', async () => {
  const lines = [1, 2, 3].map(i => ({ _id: `line${i}`, productId: `p${i}`, productNameSnapshot: `Sản phẩm ${i}`, qtyBase: '10' }));
  render(<CommandForm resource="supplier-returns" doc={{ ...doc, lines }} action="dispatch" o={options} onDone={vi.fn()} />);
  await user().click(screen.getAllByRole('button', { name: 'Bỏ dòng khỏi lần xử lý này' })[1]);
  expect(screen.queryByText('Sản phẩm 2')).not.toBeInTheDocument();
  expect(screen.getByText('Sản phẩm 3')).toBeInTheDocument();
});
it('validates decimal quantities without accepting unit text or rounding a large amount', () => {
  expect(quantityError('2 viên')).toBeDefined(); expect(quantityError('-1')).toBeDefined();
  expect(quantityError('0')).toBeDefined(); expect(quantityError('0', undefined, true)).toBeUndefined();
  expect(quantityError('99999999999999.000002', '99999999999999.000001')).toBeDefined();
  expect(quantityError('0.000001', '0.000001')).toBeUndefined();
  expect(quantityError('0.5', '6', false, true)).toBeDefined();
  expect(quantityError('0.5', '6', false, false)).toBeUndefined();
});
it('loads trace sections separately and resets pagination when changing section', async () => {
  render(<MemoryRouter><WorkflowTracePage /></MemoryRouter>);
  expect(state.calls.at(-1)).toMatchObject({ section: 'documents', page: 1 });
  fireEvent.click(screen.getByTitle('2'));
  expect(state.calls.at(-1)).toMatchObject({ section: 'documents', page: 2 });
  fireEvent.click(screen.getByRole('tab', { name: 'Biến động thực tế' }));
  expect(state.calls.at(-1)).toMatchObject({ section: 'movements', page: 1 });
});

it('keeps long defect notes inside a non-resizable field', () => {
  render(<MemoryRouter><WorkflowCreatePage resource="defects" /></MemoryRouter>);
  const notes = screen.getByRole('textbox', { name: 'Lý do / ghi chú chung' });
  expect(notes).toHaveStyle({ resize: 'none' });
  const text = Array.from({ length: 40 }, (_, index) => `Dòng ${index + 1}`).join('\n');
  fireEvent.change(notes, { target: { value: text } });
  expect(notes).toHaveValue(text);
});
