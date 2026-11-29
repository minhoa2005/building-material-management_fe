import { cleanup, fireEvent, render as renderUi, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { ConfigProvider } from '@shared/ui';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { RecordPicker } from './RecordPicker';
import { WorkflowCreatePage } from './create';
import { CommandForm } from './command';
import { WorkflowTracePage } from './trace';
import { quantityError, receiptPortions } from './quantity';
import type { LookupRow, WorkflowDocument, WorkflowOptions } from './api';

const state = vi.hoisted(() => ({ calls: [] as Record<string, unknown>[], mutate: vi.fn(), rows: [] as LookupRow[], sourceRows: [] as LookupRow[] }));
vi.mock('./api', () => ({
  useWorkflowOptionsQuery: () => ({ data: { warehouses: [{ _id: 'w1', code: 'K01', name: 'Kho 1' }, { _id: 'w2', code: 'K02', name: 'Kho 2' }], permissions: ['customer_return:create', 'defect:create', 'supplier_return:create'], locations: [] }, refetch: vi.fn() }),
  useWorkflowCommandMutation: () => [state.mutate, { isLoading: false }],
  useLazyWorkflowTraceEvidenceQuery: () => [vi.fn()],
  useWorkflowTraceRecordsQuery: (query: Record<string, unknown>) => { state.calls.push(query); return { data: { lot: { manufacturerLot: 'LOT-01' } }, currentData: { items: [{ _id: 'record', documentNo: 'DOC-01', quantityBase: '4' }], total: 21 }, refetch: vi.fn() }; },
  useWorkflowLookupQuery: (query: Record<string, unknown>, options: { skip: boolean }) => {
    if (!options.skip) state.calls.push(query);
    const all = query.kind === 'sources' ? state.sourceRows.filter(row => (!query.withoutSalesOrder || !row.salesOrderId) && (!query.salesOrderId || row.salesOrderId === query.salesOrderId) && (!query.search || [row.documentNo, row.referenceNo, row.name, row.manufacturerLot].some(value => value?.toLocaleLowerCase().includes(String(query.search).toLocaleLowerCase())))) : state.rows.filter(row => !query.search || row.code?.includes(String(query.search)));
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
  fireEvent.click((await screen.findAllByText(/^PX-01, (?:Mã ngoài [^,]+, )?Gạch mẫu, 10 Viên, Còn 6 Viên$/)).at(-1)!);
}
it('omits packaging portions when customer inspection records that no goods arrived', () => {
  expect(receiptPortions('OPEN', '0.0', '500')).toBeUndefined();
  expect(receiptPortions('LOOSE', '1', '500')).toEqual([{ packagingState: 'LOOSE', quantityBase: '1', measuredVolumeMm3: '500' }]);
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
  expect(screen.getByRole('textbox', { name: 'Số điện thoại khách (không bắt buộc)' })).toHaveValue('0900000000');
  expect(screen.getByRole('textbox', { name: 'Số điện thoại khách (không bắt buộc)' })).toBeDisabled();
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
  await waitFor(() => expect(screen.getByRole('table')).toHaveTextContent('PX-01, Gạch mẫu'));
  expect(screen.getByRole('textbox', { name: 'Số lượng phần 1' })).toHaveValue('4');
  expect(state.mutate).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole('textbox', { name: 'Lý do / ghi chú chung' }), { target: { value: 'Khách trả hàng' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo đề nghị' }));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledOnce());
  const { body } = state.mutate.mock.calls[0][0];
  expect(body).toMatchObject({ customerName: 'Khách từ phiếu xuất', lines: [{ salesIssueLineId: 'source', qtyBase: '4', reason: 'Khách trả hàng' }] });
  expect(body).not.toHaveProperty('salesOrderReference');
  expect(body).not.toHaveProperty('salesOrderId');
});
it('stages a carton and loose pieces within the delivered quantity', async () => {
  state.sourceRows = [{ _id: 'source', documentNo: 'PX-01', name: 'Gạch mẫu', documentKind: 'GI_SALE', unit: 'Viên', qtyBase: '8',
    availableQty: '6', baseUnitsPerPackage: '4', customerName: 'Khách mẫu',
    sourceLots: [{ lotId: 'lot', manufacturerLot: 'LOT-01', quantityBase: '8', availableQty: '8' }] }];
  render(<MemoryRouter><WorkflowCreatePage resource="customer-returns" /></MemoryRouter>);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho xử lý' }));
  fireEvent.click(await screen.findByText('K01, Kho 1'));
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Dòng nguồn' })).toBeEnabled());
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Dòng nguồn' }));
  fireEvent.click(await screen.findByText('PX-01, Gạch mẫu, 2 Thùng, Còn 1 Thùng + 2 Viên'));
  const cartons = await screen.findByRole('textbox', { name: 'Số lượng phần 1 - số Thùng' });
  expect(screen.getByText('1 thùng = 4 viên')).toBeInTheDocument();
  fireEvent.change(cartons, { target: { value: '2' } });
  await screen.findByText(/Số lượng vượt mức 6/);
  fireEvent.change(cartons, { target: { value: '1' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng phần 1 - số Viên lẻ' }), { target: { value: '2' } });
  await waitFor(() => expect(screen.getByRole('table')).toHaveTextContent('LOT-01'));
  fireEvent.change(screen.getByRole('textbox', { name: 'Lý do / ghi chú chung' }), { target: { value: 'Trả hàng' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo đề nghị' }));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledOnce());
  expect(state.mutate.mock.calls[0][0].body.lines).toMatchObject([{ lotId: 'lot', qtyBase: '6' }]);
});
it('submits two goods issues under the selected purchase request', async () => {
  state.rows = [{ _id: 'order', documentNo: 'ĐBH-01' }];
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
  await waitFor(() => expect(state.mutate).toHaveBeenCalledOnce());
  const { body } = state.mutate.mock.calls[0][0];
  expect(body).toMatchObject({ salesOrderId: 'order', lines: [{salesIssueLineId:'PX-01-line'}, {salesIssueLineId:'PX-02-line'}] });
  expect(body).not.toHaveProperty('salesOrderReference');
});
it('edits and removes store-stock return rows before submitting', async () => {
  state.rows = [{ _id: 'supplier', code: 'NCC-01', name: 'Nhà cung cấp mẫu' },
    { _id: 'balance', code: 'BIN-01', name: 'Gạch mẫu', ownerType: 'STORE', lotId: 'lot', locationCode: 'TRUNG-STOCK' }];
  state.sourceRows = ['PN-01', 'PN-02'].map(documentNo => ({
    _id: documentNo, documentNo, documentKind: 'PURCHASE', name: 'Gạch mẫu', manufacturerLot: 'LOT-01',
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
  fireEvent.click(await screen.findByText(/PN-01, Gạch mẫu, LOT-01, 5 Thùng, Còn 2 Thùng/));
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng phần 1 - số Thùng' }), { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Thêm dòng hàng' }));
  fireEvent.mouseDown(screen.getAllByRole('combobox', { name: 'Dòng nguồn' })[1]);
  fireEvent.click((await screen.findAllByText(/PN-02, Gạch mẫu, LOT-01, 5 Thùng, Còn 2 Thùng/)).at(-1)!);
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng phần 2 - số Thùng' }), { target: { value: '1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Xóa dòng 1' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng phần 1 - số Viên lẻ' }), { target: { value: '1' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Lý do / ghi chú chung' }), { target: { value: 'Trả hàng thử' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo đề nghị' }));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledOnce());
  expect(state.mutate.mock.calls[0][0].body).toMatchObject({
    supplierId: 'supplier', lines: [{ originLineId: 'PN-02', balanceId: 'balance', qtyBase: '5' }],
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
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng phần 2' }), { target: { value: '3' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Lý do / ghi chú chung' }), { target: { value: 'Chia phần kiểm hàng' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo đề nghị' }));
  expect(await screen.findByText('Tổng các phần vượt lượng nguồn còn được đề nghị.')).toBeInTheDocument();
  expect(state.mutate).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng phần 2' }), { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo đề nghị' }));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledOnce());
  expect(state.mutate.mock.calls[0][0].body.lines.map((line: Record<string, string>) => [line.salesIssueLineId, line.qtyBase])).toEqual([['source', '4'], ['source', '2']]);
});
it('lets Sales allocate one return request across the lots recorded on a Goods Issue', async () => {
  state.sourceRows = [{ _id: 'source', documentNo: 'PX-01', name: 'Gạch mẫu', qtyBase: '10', availableQty: '6', unit: 'Viên', sourceLots: [
    { lotId: 'lot1', manufacturerLot: 'LOT-01', quantityBase: '4', availableQty: '4' },
    { lotId: 'lot2', manufacturerLot: 'LOT-02', quantityBase: '2', availableQty: '2' },
  ] }];
  render(<MemoryRouter><WorkflowCreatePage resource="customer-returns" /></MemoryRouter>);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Kho xử lý' }));
  fireEvent.click(await screen.findByText('K01, Kho 1'));
  await chooseFirst('dòng nguồn');
  fireEvent.change(screen.getByRole('textbox', { name: 'Tên khách hàng' }), { target: { value: 'Multi lot customer' } });
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Lô hàng khách trả' }));
  fireEvent.click(await screen.findByText('LOT-01 · còn 4 Viên'));
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng phần 1' }), { target: { value: '2' } });
  await waitFor(() => expect(screen.getByRole('table')).toHaveTextContent('LOT-01'));
  fireEvent.click(screen.getByRole('button', { name: 'Thêm dòng hàng' }));
  await chooseFirst('dòng nguồn', 1);
  fireEvent.mouseDown(screen.getAllByRole('combobox', { name: 'Lô hàng khách trả' })[1]);
  fireEvent.click((await screen.findAllByText('LOT-02 · còn 2 Viên')).at(-1)!);
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng phần 2' }), { target: { value: '1' } });
  await waitFor(() => expect(screen.getByRole('textbox', { name: 'Số lượng phần 2' })).toHaveValue('1'));
  fireEvent.change(screen.getByRole('textbox', { name: 'Lý do / ghi chú chung' }), { target: { value: 'Verified batch labels' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo đề nghị' }));
  await waitFor(() => expect(state.mutate).toHaveBeenCalledOnce());
  expect(state.mutate.mock.calls[0][0].body.lines.map((line: Record<string, string>) => [line.salesIssueLineId, line.lotId, line.qtyBase])).toEqual([
    ['source', 'lot1', '2'], ['source', 'lot2', '1'],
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
