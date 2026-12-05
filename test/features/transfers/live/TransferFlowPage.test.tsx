import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TransferFlowPage } from '@features/transfers/live/TransferFlowPage';
vi.mock('@features/warehouse-stock/api', () => ({
  useWarehouseDetailQuery: () => ({currentData:{layout3dApplied:{zones:[]},locations:mocks.locations}}),
}));
vi.mock('@features/warehouse-3d/Scene', () => ({
  Scene: ({onSelectSlot}:{onSelectSlot:(zone:string,slot:string,id:string)=>void}) =>
    <button onClick={()=>onSelectSlot('zone','slot','rack')}>Ô kệ trên sơ đồ</button>,
}));
vi.mock('@shared/components/ExcelExportButton', async () => {
  const { Button } = await import('@shared/ui');
  return { ExcelExportButton: () => null, ExcelDocumentExportButton: () => <Button>Xuất Excel</Button> };
});

const defaultTransfer = {
  id: 'one',
  documentNo: 'TR-001',
  status: 'COMPLETED',
  version: 2,
  sourceWarehouseId: 'src',
  destinationWarehouseId: 'dst',
  sourceWarehouseName: 'Kho nguồn',
  destinationWarehouseName: 'Kho đích',
  lines: [],
  dispatches: [{ id: 'dispatch', documentNo: 'PX-1', status: 'POSTED', version: 1, lines: [] }],
  receipts: [],
  tasks: [],
  internalRequirements: [],
};

const mocks = vi.hoisted(() => ({
  transfer: {} as Record<string, unknown>,
  options:vi.fn(),
  canUpdate:true,
  warehouses:['src','dst'] as string[],
  assigned: null as string[] | null,
  review: vi.fn(),
  cancel: vi.fn(),
  cancelDispatch: vi.fn(),
  confirmTask: vi.fn(),
  locations: [] as Record<string, unknown>[],
  putawayTask: undefined as Record<string, unknown> | undefined,
}));

vi.mock('@features/receipts/create/SourceReceiptForm', () => ({ SourceReceiptForm: ({ id, onCancel }: { id: string; onCancel?: () => void }) => <div><p>Form nhận hàng inline {id}</p><button type="button" onClick={onCancel}>Hủy nhận</button></div> }));
vi.mock('@features/transfers/live/TransferIssueForm', () => ({ TransferIssueForm: ({ id }: { id: string }) => <p>Form tạo phiếu xuất inline {id}</p> }));
vi.mock('@shared/hooks', () => ({ getCurrentUser: () => ({ id: 'viewer',warehouseIds:mocks.assigned ?? mocks.warehouses }), useHasPermission: (permission:string) => permission==='stock_transfer:approve_variance'?false:permission==='stock_transfer:update' ? mocks.canUpdate : true }));
vi.mock('@features/transfers/live/api', () => ({
  useLiveTransferQuery: () => ({ data: mocks.transfer, refetch: vi.fn() }),
  useLiveTransfersQuery: () => ({}),
  useTransferOptionsQuery: (...args:unknown[]) => {mocks.options(...args);const data = { sourceWarehouseIds: mocks.warehouses, warehouses: [], locations: mocks.locations, balances: [], holdingPoints: [], batches: [], products: [] };return { data, currentData: data };},
  useReviewTransferMutation: () => [mocks.review, { isLoading: false }],
  useCancelTransferMutation: () => [mocks.cancel, { isLoading: false }],
  useCancelDraftDispatchMutation: () => [mocks.cancelDispatch, { isLoading: false }],
  useConfirmTransferTaskMutation: () => [mocks.confirmTask, { isLoading: false }],
  useTransferPutawayTaskQuery: () => ({ currentData: mocks.putawayTask, isError: false }),
  ...Object.fromEntries(['useCreateDispatchMutation', 'useCreateRequirementMutation', 'useReceiveTransferMutation', 'useCloseTransferMutation', 'useClosePartialTransferMutation', 'useProposeTransferDifferenceMutation', 'useReviewTransferDifferenceMutation'].map(name => [name, () => [vi.fn(), { isLoading: false }]])),
}));

beforeEach(() => {
  mocks.transfer = defaultTransfer;
  mocks.options.mockClear();
  mocks.canUpdate=true;
  mocks.warehouses=['src','dst'];
  mocks.assigned=null;
  mocks.locations=[];
  mocks.putawayTask=undefined;
  mocks.cancelDispatch.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({ id: 'draft' }) });
  mocks.cancel.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({ id: 'one' }) });
  mocks.review.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({ id: 'one' }) });
  mocks.confirmTask.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({ id: 'task' }) });
});
afterEach(cleanup);

it('labels request and operational quantities with their own units and places date below destination', () => {
  mocks.transfer={...defaultTransfer,status:'PENDING_APPROVAL',createdAt:'2026-11-17T03:00:00Z',reason:'Bổ sung hàng',lines:[{id:'line',lineNo:1,productId:'p',productName:'Gạch',enteredUnit:'Hộp',enteredQty:'2',baseUnit:'Viên',qtyBase:'8',approvedQtyBase:'8',sourceLocations:[{sourceBalanceId:'a',locationCode:'A-01',qtyBase:'3'},{sourceBalanceId:'b',locationCode:'B-02',qtyBase:'5'}]}],
    lineProgress:[{lineId:'line',dispatchedQtyBase:'4',receivedGoodQtyBase:'4',receivedDamagedQtyBase:'0',transitQtyBase:'0'}]};
  render(<MemoryRouter initialEntries={['/transfers/one']}><Routes><Route path="/transfers/:id" element={<TransferFlowPage />} /></Routes></MemoryRouter>);
  expect(screen.getByText('2 Hộp')).toBeInTheDocument();
  expect(screen.getByText('8 Viên')).toBeInTheDocument();
  expect(screen.getByRole('list', { name: 'Vị trí lấy hàng' })).toHaveTextContent('A-01, 3 ViênB-02, 5 Viên');
  expect(screen.getAllByText('4 Viên')).toHaveLength(2);
  expect(screen.getByText('Ngày tạo').closest('dl')?.className).toContain('md:grid-cols-2');
  expect(Array.from(screen.getByText('Ngày tạo').closest('dl')!.querySelectorAll('dt')).map(node=>node.textContent)).toEqual(['Kho nguồn','Kho đích','Lý do chuyển','Ngày tạo']);
});

const pending = { ...defaultTransfer, status: 'PENDING_APPROVAL', lines: [{ id: 'line', lineNo: 1, productId: 'p', productName: 'Gạch', enteredUnit: 'Hộp', enteredQty: '30', baseUnit: 'Viên', baseUnitsPerUnit: '6', qtyBase: '180', approvedQtyBase: null }] };
const renderDetail = () => render(<MemoryRouter initialEntries={['/transfers/one']}><Routes><Route path="/transfers/:id" element={<TransferFlowPage />} /></Routes></MemoryRouter>);

it('reviews in the item table: Duyệt warns until the approved quantity is entered, then approves', async () => {
  mocks.transfer = pending;
  renderDetail();
  expect(screen.getByText('30 Hộp')).toBeInTheDocument();
  expect(screen.getByText('180 Viên')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Duyệt yêu cầu' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Duyệt/ }));
  expect(await screen.findByText('Nhập số lượng duyệt cho Gạch trước khi duyệt.')).toBeInTheDocument();
  expect(mocks.review).not.toHaveBeenCalled();
  expect(screen.queryByLabelText(/Lượng duyệt Gạch - số Viên lẻ/)).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Lượng duyệt Gạch - số Hộp'), { target: { value: '20' } });
  fireEvent.click(screen.getByRole('button', { name: /Duyệt/ }));
  await waitFor(() => expect(mocks.review).toHaveBeenCalledWith({ id: 'one', body: expect.objectContaining({ decision: 'APPROVE', lines: [{ lineId: 'line', approvedQtyBase: '120' }] }) }));
});

// 01/12/2026 (user request): the source availability under "SL duyệt" is shown in cartons, like the approved quantity.
it('shows source availability in cartons and warns in cartons when the approval exceeds it', async () => {
  const check = (free: string) => [{ lineId: 'line', sourceFreeQtyBase: free, destinationQtyBase: '0', sourceLots: [] }];
  mocks.transfer = { ...pending, stockCheck: check('186') };
  const view = renderDetail();
  expect(screen.getByText('Khả dụng kho nguồn: 31 Hộp')).toBeInTheDocument();
  view.unmount();
  mocks.transfer = { ...pending, stockCheck: check('100') };
  renderDetail();
  expect(screen.getByText('Khả dụng kho nguồn: 16 Hộp + 4 Viên')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Lượng duyệt Gạch - số Hộp'), { target: { value: '17' } });
  fireEvent.click(screen.getByRole('button', { name: /Duyệt/ }));
  expect(await screen.findByText('Gạch chỉ còn 16 Hộp + 4 Viên khả dụng tại kho nguồn.')).toBeInTheDocument();
  expect(mocks.review).not.toHaveBeenCalled();
});

it('rejects only after a reason is entered in the dialog', async () => {
  mocks.transfer = pending;
  renderDetail();
  fireEvent.click(screen.getByRole('button', { name: /Từ chối/ }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: /Từ chối/ }));
  expect(await within(dialog).findByText('Nhập lý do từ chối.')).toBeInTheDocument();
  expect(mocks.review).not.toHaveBeenCalled();
  fireEvent.change(within(dialog).getByLabelText(/Lý do từ chối/), { target: { value: 'Kho đích đã đủ hàng' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /Từ chối/ }));
  await waitFor(() => expect(mocks.review).toHaveBeenCalledWith({ id: 'one', body: expect.objectContaining({ decision: 'REJECT', reason: 'Kho đích đã đủ hàng' }) }));
});

it('shows progress quantities as packs with pieces underneath', () => {
  mocks.transfer = { ...pending, status: 'APPROVED', lines: [{ ...pending.lines[0], approvedQtyBase: '120' }],
    lineProgress: [{ lineId: 'line', dispatchedQtyBase: '60', receivedGoodQtyBase: '0', receivedDamagedQtyBase: '0', transitQtyBase: '60', unresolvedQtyBase: '0' }] };
  renderDetail();
  expect(screen.getByText('20 Hộp')).toBeInTheDocument();
  expect(screen.getByText('120 Viên')).toBeInTheDocument();
  expect(screen.getAllByText('10 Hộp')).toHaveLength(2);
  expect(screen.getAllByText('60 Viên')).toHaveLength(2);
});

it('cancels the request from the bottom-right "Hủy yêu cầu" button after a reason is entered', async () => {
  mocks.transfer = { ...pending, createdBy: 'viewer', dispatches: [] };
  renderDetail();
  expect(screen.queryByText('Hủy yêu cầu điều chuyển', { selector: 'summary' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /^Hủy yêu cầu$/ }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: /^Hủy yêu cầu$/ }));
  expect(await within(dialog).findByText('Nhập lý do hủy yêu cầu.')).toBeInTheDocument();
  fireEvent.change(within(dialog).getByLabelText(/Lý do hủy/), { target: { value: 'Không cần nữa' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /^Hủy yêu cầu$/ }));
  await waitFor(() => expect(mocks.cancel).toHaveBeenCalledWith({ id: 'one', body: expect.objectContaining({ reason: 'Không cần nữa' }) }));
});

it('opens the dispatch form from the bottom-right button instead of the documents panel', async () => {
  mocks.transfer = { ...pending, status: 'APPROVED', dispatches: [], lines: [{ ...pending.lines[0], approvedQtyBase: '180' }] };
  renderDetail();
  fireEvent.click(screen.getByRole('button', { name: /Đơn phiếu/ }));
  expect(within(await screen.findByRole('dialog')).queryByRole('button', { name: /Tạo phiếu xuất kho/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getAllByRole('button', { name: /Tạo phiếu xuất kho/ })[0]);
  expect(await screen.findByText('Form tạo phiếu xuất inline one')).toBeInTheDocument();
});

// 01/12/2026 (user request): "Tạo phiếu xuất kho" is hidden once every approved quantity is on a dispatch (draft or posted).
it('hides "Tạo phiếu xuất kho" when the approved quantity is fully issued and shows it while some is left', () => {
  const approved = [{ ...pending.lines[0], approvedQtyBase: '180' }];
  const dispatch = (qtyBase: string, status = 'DRAFT') => [{ id: 'PXĐC-1', documentNo: 'PXĐC-1', status, version: 2, lines: [{ id: 'dl', requestLineId: 'line', qtyBase }] }];
  mocks.transfer = { ...pending, status: 'APPROVED', lines: approved, dispatches: dispatch('180') };
  const full = renderDetail();
  expect(screen.queryByRole('button', { name: /Tạo phiếu xuất kho/ })).not.toBeInTheDocument();
  full.unmount();
  mocks.transfer = { ...pending, status: 'APPROVED', lines: approved, dispatches: dispatch('120') };
  const partial = renderDetail();
  expect(screen.getByRole('button', { name: /Tạo phiếu xuất kho/ })).toBeInTheDocument();
  partial.unmount();
  mocks.transfer = { ...pending, status: 'APPROVED', lines: approved, dispatches: dispatch('180', 'CANCELLED') };
  renderDetail();
  expect(screen.getByRole('button', { name: /Tạo phiếu xuất kho/ })).toBeInTheDocument();
});

it('cancels a draft dispatch from the documents panel, where its number links to the dispatch detail', async () => {
  mocks.transfer = { ...pending, status: 'APPROVED', lines: [{ ...pending.lines[0], approvedQtyBase: '180' }],
    dispatches: [{ id: 'PXĐC-1', documentNo: 'PXĐC-1', status: 'DRAFT', version: 2, lines: [] }] };
  renderDetail();
  expect(screen.queryByText(/Hủy phiếu xuất nháp/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Nhiệm vụ/ }));
  expect(within(await screen.findByRole('dialog')).queryByRole('button', { name: /Hủy đơn/ })).not.toBeInTheDocument();
  cleanup();
  renderDetail();
  fireEvent.click(screen.getByRole('button', { name: /Đơn phiếu/ }));
  const panel = await screen.findByRole('dialog');
  expect(within(panel).getByRole('link', { name: 'PXĐC-1' })).toHaveAttribute('href', '/goods-issues/PX%C4%90C-1?kind=TRANSFER');
  fireEvent.click(within(panel).getByRole('button', { name: /Hủy đơn/ }));
  const dialog = (await screen.findAllByRole('dialog')).find(node => node.textContent?.includes('Hủy phiếu PXĐC-1?'))!;
  fireEvent.click(within(dialog).getByRole('button', { name: /^Hủy đơn$/ }));
  expect(await within(dialog).findByText('Nhập lý do hủy phiếu.')).toBeInTheDocument();
  fireEvent.change(within(dialog).getByLabelText(/Lý do hủy/), { target: { value: 'Lập nhầm' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /^Hủy đơn$/ }));
  await waitFor(() => expect(mocks.cancelDispatch).toHaveBeenCalledWith({ id: 'PXĐC-1', body: expect.objectContaining({ expectedVersion: 2, reason: 'Lập nhầm' }) }));
});

it('hands over an open pick task from the bottom-right "Bàn giao" button after recipient, plate and phone are entered', async () => {
  mocks.transfer = { ...pending, status: 'APPROVED', lines: [{ ...pending.lines[0], approvedQtyBase: '180' }],
    dispatches: [{ id: 'PXĐC-1', documentNo: 'PXĐC-1', status: 'DRAFT', version: 2, lines: [] }],
    tasks: [{ id: 'TO-1', documentNo: 'TO-1', taskKind: 'PICK', status: 'OPEN', version: 4, lines: [] }] };
  renderDetail();
  fireEvent.click(screen.getByRole('button', { name: /^Bàn giao$/ }));
  const dialog = (await screen.findAllByRole('dialog')).find(node => node.textContent?.includes('Bàn giao hàng'))!;
  fireEvent.click(within(dialog).getByRole('button', { name: /^Xác nhận$/ }));
  expect(await within(dialog).findByText('Nhập tên người lấy hàng & bàn giao.')).toBeInTheDocument();
  expect(within(dialog).getByText('Nhập biển số xe.')).toBeInTheDocument();
  expect(within(dialog).getByText('Nhập số điện thoại.')).toBeInTheDocument();
  fireEvent.change(within(dialog).getByLabelText('Người lấy hàng & bàn giao'), { target: { value: 'Nguyễn Văn An' } });
  fireEvent.change(within(dialog).getByLabelText('Biển số xe'), { target: { value: '29C-123.45' } });
  fireEvent.change(within(dialog).getByLabelText('Số điện thoại'), { target: { value: '12345' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /^Xác nhận$/ }));
  expect(await within(dialog).findByText('Số điện thoại không hợp lệ.')).toBeInTheDocument();
  expect(mocks.confirmTask).not.toHaveBeenCalled();
  fireEvent.change(within(dialog).getByLabelText('Số điện thoại'), { target: { value: '0912 345 678' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /^Xác nhận$/ }));
  await waitFor(() => expect(mocks.confirmTask).toHaveBeenCalledWith({ id: 'TO-1', body: expect.objectContaining({
    expectedVersion: 4, recipientName: 'Nguyễn Văn An', vehiclePlate: '29C-123.45', driverPhone: '0912 345 678' }) }));
  // Success is a green toast at the top right, never the red page alert.
  const toast = await waitFor(() => { const node = [...document.querySelectorAll('.ant-notification-notice-success')].find(n => n.textContent?.includes('Đã bàn giao hàng')); expect(node).toBeDefined(); return node!; });
  expect(toast).toHaveTextContent('Đã bàn giao hàng');
  expect(document.querySelector('.ant-notification-topRight')).not.toBeNull();
  expect(screen.queryByRole('alert', { name: /Đã bàn giao hàng/ })).not.toBeInTheDocument();
});

// 01/12/2026 (user request): "Bàn giao" re-confirms the real picked quantity per bin; a short pick needs a reason.
it('confirms the real picked quantity in the handover dialog and sends the changed bins with the short reason', async () => {
  mocks.transfer = { ...pending, status: 'APPROVED', lines: [{ ...pending.lines[0], approvedQtyBase: '180' }],
    dispatches: [{ id: 'PXĐC-1', documentNo: 'PXĐC-1', status: 'DRAFT', version: 2, lines: [] }],
    tasks: [{ id: 'TO-1', documentNo: 'TO-1', taskKind: 'PICK', status: 'OPEN', version: 4, lines: [],
      pickPlan: [{ requestLineId: 'line', productName: 'Gạch', baseUnit: 'Viên', plannedQtyBase: '180',
        rows: [{ taskLineId: 'tl', sourceBalanceId: 'b1', qtyBase: '180' }], bins: [{ sourceBalanceId: 'b1', locationCode: 'A-01', availableQtyBase: '200' }] }] }] };
  renderDetail();
  fireEvent.click(screen.getByRole('button', { name: /^Bàn giao$/ }));
  const dialog = (await screen.findAllByRole('dialog')).find(node => node.textContent?.includes('Bàn giao hàng'))!;
  expect(within(dialog).getByText('Số lượng hàng thực tế')).toBeInTheDocument();
  fireEvent.change(within(dialog).getByLabelText('Người lấy hàng & bàn giao'), { target: { value: 'Nguyễn Văn An' } });
  fireEvent.change(within(dialog).getByLabelText('Biển số xe'), { target: { value: '29C-123.45' } });
  fireEvent.change(within(dialog).getByLabelText('Số điện thoại'), { target: { value: '0912345678' } });
  fireEvent.change(within(dialog).getByLabelText('Lấy ở ô A-01 (Hộp)'), { target: { value: '29' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /^Xác nhận$/ }));
  expect(await within(dialog).findByText('Nhập lý do lấy thiếu.')).toBeInTheDocument();
  expect(mocks.confirmTask).not.toHaveBeenCalled();
  fireEvent.change(within(dialog).getByLabelText('Lý do lấy thiếu'), { target: { value: 'Vỡ 1 hộp' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /^Xác nhận$/ }));
  await waitFor(() => expect(mocks.confirmTask).toHaveBeenCalledWith({ id: 'TO-1', body: expect.objectContaining({
    expectedVersion: 4, recipientName: 'Nguyễn Văn An', shortReason: 'Vỡ 1 hộp',
    allocations: [{ requestLineId: 'line', sourceBalanceId: 'b1', qtyBase: '174' }] }) }));
});

it('shows no "Bàn giao" button without an open pick task', () => {
  mocks.transfer = { ...pending, status: 'APPROVED', lines: [{ ...pending.lines[0], approvedQtyBase: '180' }], tasks: [] };
  renderDetail();
  expect(screen.queryByRole('button', { name: /^Bàn giao$/ })).not.toBeInTheDocument();
});

it('after the handover ticks "Xuất kho nguồn", moves to "Đang vận chuyển" and shows the transfer as in transit', () => {
  mocks.transfer = { ...pending, status: 'APPROVED', lines: [{ ...pending.lines[0], approvedQtyBase: '180' }],
    lineProgress: [{ lineId: 'line', dispatchedQtyBase: '180', receivedGoodQtyBase: '0', receivedDamagedQtyBase: '0', transitQtyBase: '180', unresolvedQtyBase: '0' }] };
  renderDetail();
  const step = (title: string) => screen.getByText(title, { selector: '.ant-steps-item-title, .ant-steps-item-title *' }).closest('.ant-steps-item');
  expect(step('Xuất kho nguồn')).toHaveClass('ant-steps-item-finish');
  expect(step('Đang vận chuyển')).toHaveClass('ant-steps-item-process');
  expect(step('Nhận & cất hàng')).toHaveClass('ant-steps-item-wait');
  expect(screen.getAllByText('Đang vận chuyển').length).toBeGreaterThan(1);
  expect(screen.queryByText('Đã duyệt, Chờ thực hiện')).not.toBeInTheDocument();
});

const sentTransfer = {
  ...pending, status: 'APPROVED', lines: [{ ...pending.lines[0], approvedQtyBase: '180' }],
  dispatches: [{ id: 'PXĐC-1', documentNo: 'PXĐC-1', status: 'POSTED', version: 3, lines: [
    { id: 'd1', lineNo: 1, productId: 'p', productName: 'Gạch', lotId: null, enteredUnit: 'Viên', enteredQty: '114', baseUnit: 'Viên', qtyBase: '114', approvedQtyBase: null, requestLineId: 'line' },
    { id: 'd2', lineNo: 2, productId: 'p', productName: 'Gạch', lotId: null, enteredUnit: 'Viên', enteredQty: '66', baseUnit: 'Viên', qtyBase: '66', approvedQtyBase: null, requestLineId: 'line' }] }],
  receipts: [{ id: 'PNĐC-1', documentNo: 'PNĐC-1', status: 'DRAFT', version: 1, lines: [
    { id: 'r1', lineNo: 1, productId: 'p', productName: 'Gạch', lotId: null, enteredUnit: 'Viên', enteredQty: '114', baseUnit: 'Viên', qtyBase: '114', approvedQtyBase: null, dispatchLineId: 'd1' }] }],
  progress: [{ dispatchId: 'PXĐC-1', lines: [{ lineId: 'd1', remainingQtyBase: '114' }] }],
};

// 01/12/2026 (user request): "Thông tin người giao" sits under the goods table once the goods are handed over.
it('shows the handover person, plate, phone and time under the goods table', () => {
  mocks.transfer = { ...pending, status: 'APPROVED' };
  const view = renderDetail();
  expect(screen.queryByRole('region', { name: 'Thông tin người giao' })).not.toBeInTheDocument();
  view.unmount();
  mocks.transfer = { ...sentTransfer, dispatches: [{ ...sentTransfer.dispatches[0], handovers: [{ id: 'h1', documentNo: 'HO-1',
    recipientName: 'Nguyễn Văn A', vehiclePlate: '29C-12345', driverPhone: '0912345678', handedOverAt: '2026-12-01T03:00:00Z' }] }] };
  renderDetail();
  const info = within(screen.getByRole('region', { name: 'Thông tin người giao' }));
  const value = (label: string) => info.getByText(label).nextElementSibling?.textContent;
  expect(value('Người giao hàng')).toBe('Nguyễn Văn A');
  expect(value('Biển số xe')).toBe('29C-12345');
  expect(value('Số điện thoại')).toBe('0912345678');
  expect(value('Bàn giao lúc')).toBe(new Date('2026-12-01T03:00:00Z').toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }));
  expect(value('Phiếu bàn giao')).toBe('HO-1');
  expect(info.queryByText(/Phiếu xuất/)).not.toBeInTheDocument();
});

it('shows dispatch and receipt lines in the documents panel in cartons, not pieces', async () => {
  mocks.transfer = sentTransfer;
  renderDetail();
  fireEvent.click(screen.getByRole('button', { name: /Đơn phiếu/ }));
  const panel = await screen.findByRole('dialog');
  expect(within(panel).getAllByText('19 Hộp')).toHaveLength(2);
  expect(within(panel).getByText('11 Hộp')).toBeInTheDocument();
  expect(within(panel).queryByText(/114 Viên/)).not.toBeInTheDocument();
});

it('shows "Nhận hàng" only to staff assigned to the destination warehouse', () => {
  mocks.transfer = sentTransfer;
  mocks.warehouses = ['src', 'dst'];
  renderDetail();
  expect(screen.getByRole('button', { name: /Nhận hàng/ })).toBeInTheDocument();
  cleanup();
  // The catalogue still lists the destination (as for an owner), but this user is not assigned to it.
  mocks.assigned = ['src'];
  renderDetail();
  expect(screen.queryByRole('button', { name: /Nhận hàng/ })).not.toBeInTheDocument();
});

// 30/11/2026: after the receipt the transfer shows "Đã nhập kho" and putaway runs from a bottom-right "Cất hàng" dialog.
const receivedTransfer = () => ({ ...sentTransfer, progress: [],
  receipts: [{ ...sentTransfer.receipts[0], status: 'POSTED' }],
  tasks: [{ id: 'TO-PUT', documentNo: 'TO-PUT', taskKind: 'PUTAWAY', status: 'OPEN', version: 2, warehouseId: 'dst', lines: [] }] });
const putawayLine = (receiptLineId: string, qtyBase: string) => ({ receiptLineId, productId: 'p', lotId: 'lot', receivingLocationId: 'in',
  productName: 'Gạch', lotLabel: 'L-01', fromLocationLabel: 'IN', qtyBase, baseUnit: 'Viên', piecesPerCarton: '6', toLocationId: null, toLocationLabel: null });
const openPutaway = async () => {
  mocks.transfer = receivedTransfer();
  mocks.locations = [{ id: 'bin', code: 'S-01', warehouseId: 'dst', locationType: 'STORAGE', isActive: true },
    { id: 'bin2', code: 'S-02', warehouseId: 'dst', locationType: 'STORAGE', isActive: true }];
  mocks.putawayTask = { id: 'TO-PUT', documentNo: 'TO-PUT', status: 'OPEN', version: 2, warehouseId: 'dst', warehouseLabel: 'Kho đích',
    requestId: 'one', requestStatus: 'APPROVED', receiptId: 'PNĐC-1', receiptNo: 'PNĐC-1', lines: [putawayLine('r1', '114'), putawayLine('r2', '66')] };
  renderDetail();
  fireEvent.click(screen.getByRole('button', { name: /Cất hàng/ }));
  return screen.findByRole('dialog');
};
const pick = async (dialog: HTMLElement, label: string, option: string) => {
  fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: label }));
  const options = await screen.findAllByTitle(option);
  fireEvent.click(options[options.length - 1]);
};

it('shows a received transfer as "Đã nhập kho" and puts the merged lot row away in one bin', async () => {
  const dialog = await openPutaway();
  expect(screen.getAllByText('Đã nhập kho').length).toBeGreaterThan(0);
  expect(screen.queryByText('Đã duyệt, Chờ thực hiện')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Nhận hàng/ })).not.toBeInTheDocument();
  // Two receipt lines of the same product, lot and receiving bin are one row: 114 + 66 pieces = 30 cartons.
  expect(within(dialog).getAllByText('L-01')).toHaveLength(1);
  expect(within(dialog).getByText('30 Hộp')).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: /Xác nhận cất hàng/ }));
  expect(await within(dialog).findByText('Chọn vị trí cất cho Gạch.')).toBeInTheDocument();
  expect(mocks.confirmTask).not.toHaveBeenCalled();

  await pick(dialog, 'Vị trí cất Gạch 1', 'S-01');
  fireEvent.click(within(dialog).getByRole('button', { name: /Xác nhận cất hàng/ }));
  await waitFor(() => expect(mocks.confirmTask).toHaveBeenCalledWith(expect.objectContaining({ id: 'TO-PUT',
    body: expect.objectContaining({ expectedVersion: 2, destinations: [
      { receiptLineId: 'r1', locationId: 'bin', qtyBase: '114' }, { receiptLineId: 'r2', locationId: 'bin', qtyBase: '66' }] }) })));
  await waitFor(() => expect([...document.querySelectorAll('.ant-notification-notice-success')].some(n => n.textContent?.includes('Đã cất hàng'))).toBe(true));
});

it('splits one putaway row across two bins in cartons and checks the total', async () => {
  const dialog = await openPutaway();
  fireEvent.click(within(dialog).getByRole('button', { name: /Chia thêm vị trí/ }));
  await pick(dialog, 'Vị trí cất Gạch 1', 'S-01');
  await pick(dialog, 'Vị trí cất Gạch 2', 'S-02');
  fireEvent.change(within(dialog).getByLabelText('SL cất Gạch 1 - số Hộp'), { target: { value: '20' } });
  fireEvent.change(within(dialog).getByLabelText('SL cất Gạch 2 - số Hộp'), { target: { value: '5' } });
  expect(within(dialog).getByText('Còn 5 Hộp chưa chia')).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: /Xác nhận cất hàng/ }));
  expect(await within(dialog).findByText('Gạch, Tổng số lượng cất phải bằng 30 Hộp.')).toBeInTheDocument();
  expect(mocks.confirmTask).not.toHaveBeenCalled();

  fireEvent.change(within(dialog).getByLabelText('SL cất Gạch 2 - số Hộp'), { target: { value: '10' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /Xác nhận cất hàng/ }));
  // 20 cartons (120) fill line r1 (114) and 6 pieces of r2; the other 10 cartons (60) finish r2.
  await waitFor(() => expect(mocks.confirmTask).toHaveBeenCalledWith(expect.objectContaining({
    body: expect.objectContaining({ destinations: [
      { receiptLineId: 'r1', locationId: 'bin', qtyBase: '114' },
      { receiptLineId: 'r2', locationId: 'bin', qtyBase: '6' },
      { receiptLineId: 'r2', locationId: 'bin2', qtyBase: '60' }] }) })));
});

// 30/11/2026: a completed transfer shows no 'Bước hiện tại' box.
it('hides the current-step box once the transfer is completed', () => {
  renderDetail();
  expect(screen.queryByText(/Bước hiện tại/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Đã hoàn thành, Xem chứng từ/)).not.toBeInTheDocument();
});

it('shows a 1 mm putaway deficit once and accepts the matching server warning', async () => {
  mocks.transfer = receivedTransfer();
  mocks.locations = [{ id: 'rack', code: 'K04-T01-O01', warehouseId:'dst', locationType:'STORAGE', isActive:true,
    usableLengthMm:'1400', usableWidthMm:'1400', rack:{heightMm:'369', liftMm:'120'} }];
  mocks.putawayTask = { id:'TO-PUT', documentNo:'TO-PUT', status:'OPEN', version:2, warehouseId:'dst', requestStatus:'APPROVED',
    lines:[{...putawayLine('r1','48'),stacking:{cartonsPerLayer:4,maxLayers:2,lengthMm:'1240',widthMm:'1240',baseHeightMm:'150',layerHeightMm:'50'}}] };
  mocks.confirmTask.mockReturnValueOnce({unwrap:async () => {throw {status:400,data:{code:'RACK_FIT_WARNING',
    message:'Ô K04-T01-O01: pallet 1240 × 1240 × 250 mm; ô 1400 × 1400 mm, cao khả dụng 249 mm sau khi trừ khoảng nâng.',details:{token:'checked'}}};}});
  renderDetail();
  fireEvent.click(screen.getByRole('button',{name:/Cất hàng/}));
  const dialog = await screen.findByRole('dialog');
  expect(screen.queryByText('Ô kệ trên sơ đồ')).not.toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button',{name:'Chọn vị trí bằng bản đồ 3D'}));
  fireEvent.click(await screen.findByRole('button',{name:'Ô kệ trên sơ đồ'}));
  await waitFor(()=>expect(screen.queryByText('Ô kệ trên sơ đồ')).not.toBeInTheDocument());
  expect(within(dialog).getAllByText(/thiếu 1 mm khoảng nâng/)).toHaveLength(1);
  fireEvent.click(within(dialog).getByRole('button',{name:'Bỏ qua cảnh báo và cất hàng'}));
  await waitFor(()=>expect(mocks.confirmTask).toHaveBeenCalledWith(expect.objectContaining({body:expect.objectContaining({acceptedRackFit:'checked'})})));
});
