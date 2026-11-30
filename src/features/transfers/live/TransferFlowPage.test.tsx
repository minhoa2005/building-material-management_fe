import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TransferFlowPage } from './TransferFlowPage';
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
  review: vi.fn(),
  cancel: vi.fn(),
  cancelDispatch: vi.fn(),
  confirmTask: vi.fn(),
}));

vi.mock('@features/receipts/create/SourceReceiptForm', () => ({ SourceReceiptForm: ({ id, onCancel }: { id: string; onCancel?: () => void }) => <div><p>Form nhận hàng inline {id}</p><button type="button" onClick={onCancel}>Hủy nhận</button></div> }));
vi.mock('@features/goods-issues/NativeIssueForm', () => ({ TransferIssueForm: ({ id }: { id: string }) => <p>Form tạo phiếu xuất inline {id}</p> }));
vi.mock('@shared/hooks', () => ({ getCurrentUser: () => ({ id: 'viewer',warehouseIds:mocks.warehouses }), useHasPermission: (permission:string) => permission==='stock_transfer:approve_variance'?false:permission==='stock_transfer:update' ? mocks.canUpdate : true }));
vi.mock('./api', () => ({
  useLiveTransferQuery: () => ({ data: mocks.transfer, refetch: vi.fn() }),
  useLiveTransfersQuery: () => ({}),
  useTransferOptionsQuery: (...args:unknown[]) => {mocks.options(...args);return { data: { sourceWarehouseIds: mocks.warehouses, warehouses: [], locations: [], balances: [], holdingPoints: [], batches: [], products: [] } };},
  useReviewTransferMutation: () => [mocks.review, { isLoading: false }],
  useCancelTransferMutation: () => [mocks.cancel, { isLoading: false }],
  useCancelDraftDispatchMutation: () => [mocks.cancelDispatch, { isLoading: false }],
  useConfirmTransferTaskMutation: () => [mocks.confirmTask, { isLoading: false }],
  ...Object.fromEntries(['useCreateDispatchMutation', 'useCreateRequirementMutation', 'useReceiveTransferMutation', 'useCloseTransferMutation', 'useClosePartialTransferMutation', 'useProposeTransferDifferenceMutation', 'useReviewTransferDifferenceMutation'].map(name => [name, () => [vi.fn(), { isLoading: false }]])),
}));

beforeEach(() => {
  mocks.transfer = defaultTransfer;
  mocks.options.mockClear();
  mocks.canUpdate=true;
  mocks.warehouses=['src','dst'];
  mocks.cancelDispatch.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({ id: 'draft' }) });
  mocks.cancel.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({ id: 'one' }) });
  mocks.review.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({ id: 'one' }) });
  mocks.confirmTask.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({ id: 'task' }) });
});
afterEach(cleanup);

it('labels request and operational quantities with their own units and places date below destination', () => {
  mocks.transfer={...defaultTransfer,status:'PENDING_APPROVAL',createdAt:'2026-11-17T03:00:00Z',reason:'Bổ sung hàng',lines:[{id:'line',lineNo:1,productId:'p',productName:'Gạch',enteredUnit:'Thùng',enteredQty:'2',baseUnit:'Viên',qtyBase:'8',approvedQtyBase:'8',sourceLocations:[{sourceBalanceId:'a',locationCode:'A-01',qtyBase:'3'},{sourceBalanceId:'b',locationCode:'B-02',qtyBase:'5'}]}],
    lineProgress:[{lineId:'line',dispatchedQtyBase:'4',receivedGoodQtyBase:'4',receivedDamagedQtyBase:'0',transitQtyBase:'0'}]};
  render(<MemoryRouter initialEntries={['/transfers/one']}><Routes><Route path="/transfers/:id" element={<TransferFlowPage />} /></Routes></MemoryRouter>);
  expect(screen.getByText('2 Thùng')).toBeInTheDocument();
  expect(screen.getByText('8 Viên')).toBeInTheDocument();
  expect(screen.getByRole('list', { name: 'Vị trí lấy hàng' })).toHaveTextContent('A-01, 3 ViênB-02, 5 Viên');
  expect(screen.getAllByText('4 Viên')).toHaveLength(2);
  expect(screen.getByText('Ngày tạo').closest('dl')?.className).toContain('md:grid-cols-2');
  expect(Array.from(screen.getByText('Ngày tạo').closest('dl')!.querySelectorAll('dt')).map(node=>node.textContent)).toEqual(['Kho nguồn','Kho đích','Lý do chuyển','Ngày tạo']);
});

const pending = { ...defaultTransfer, status: 'PENDING_APPROVAL', lines: [{ id: 'line', lineNo: 1, productId: 'p', productName: 'Gạch', enteredUnit: 'Thùng', enteredQty: '30', baseUnit: 'Viên', baseUnitsPerUnit: '6', qtyBase: '180', approvedQtyBase: null }] };
const renderDetail = () => render(<MemoryRouter initialEntries={['/transfers/one']}><Routes><Route path="/transfers/:id" element={<TransferFlowPage />} /></Routes></MemoryRouter>);

it('reviews in the item table: Duyệt warns until the approved quantity is entered, then approves', async () => {
  mocks.transfer = pending;
  renderDetail();
  expect(screen.getByText('30 Thùng')).toBeInTheDocument();
  expect(screen.getByText('180 Viên')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Duyệt yêu cầu' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Duyệt/ }));
  expect(await screen.findByText('Nhập số lượng duyệt cho Gạch trước khi duyệt.')).toBeInTheDocument();
  expect(mocks.review).not.toHaveBeenCalled();
  expect(screen.queryByLabelText(/Lượng duyệt Gạch - số Viên lẻ/)).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Lượng duyệt Gạch - số Thùng'), { target: { value: '20' } });
  fireEvent.click(screen.getByRole('button', { name: /Duyệt/ }));
  await waitFor(() => expect(mocks.review).toHaveBeenCalledWith({ id: 'one', body: expect.objectContaining({ decision: 'APPROVE', lines: [{ lineId: 'line', approvedQtyBase: '120' }] }) }));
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
  expect(screen.getByText('20 Thùng')).toBeInTheDocument();
  expect(screen.getByText('120 Viên')).toBeInTheDocument();
  expect(screen.getAllByText('10 Thùng')).toHaveLength(2);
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
  expect(await within(dialog).findByText('Nhập tên người nhận hàng.')).toBeInTheDocument();
  expect(within(dialog).getByText('Nhập biển số xe.')).toBeInTheDocument();
  expect(within(dialog).getByText('Nhập số điện thoại.')).toBeInTheDocument();
  fireEvent.change(within(dialog).getByLabelText('Tên người nhận hàng'), { target: { value: 'Nguyễn Văn An' } });
  fireEvent.change(within(dialog).getByLabelText('Biển số xe'), { target: { value: '29C-123.45' } });
  fireEvent.change(within(dialog).getByLabelText('Số điện thoại'), { target: { value: '12345' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /^Xác nhận$/ }));
  expect(await within(dialog).findByText('Số điện thoại không hợp lệ.')).toBeInTheDocument();
  expect(mocks.confirmTask).not.toHaveBeenCalled();
  fireEvent.change(within(dialog).getByLabelText('Số điện thoại'), { target: { value: '0912 345 678' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /^Xác nhận$/ }));
  await waitFor(() => expect(mocks.confirmTask).toHaveBeenCalledWith({ id: 'TO-1', body: expect.objectContaining({
    expectedVersion: 4, recipientName: 'Nguyễn Văn An', vehiclePlate: '29C-123.45', driverPhone: '0912 345 678' }) }));
});

it('shows no "Bàn giao" button without an open pick task', () => {
  mocks.transfer = { ...pending, status: 'APPROVED', lines: [{ ...pending.lines[0], approvedQtyBase: '180' }], tasks: [] };
  renderDetail();
  expect(screen.queryByRole('button', { name: /^Bàn giao$/ })).not.toBeInTheDocument();
});
