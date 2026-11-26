import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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
}));

vi.mock('@features/receipts/create/SourceReceiptForm', () => ({ SourceReceiptForm: ({ id, onCancel }: { id: string; onCancel?: () => void }) => <div><p>Form nhận hàng inline {id}</p><button type="button" onClick={onCancel}>Hủy nhận</button></div> }));
vi.mock('@features/goods-issues/NativeIssueForm', () => ({ TransferIssueForm: ({ id }: { id: string }) => <p>Form tạo phiếu xuất inline {id}</p> }));
vi.mock('@shared/hooks', () => ({ getCurrentUser: () => ({ id: 'viewer',warehouseIds:mocks.warehouses }), useHasPermission: (permission:string) => permission==='stock_transfer:approve_variance'?false:permission==='stock_transfer:update' ? mocks.canUpdate : true }));
vi.mock('./api', () => ({
  useLiveTransferQuery: () => ({ data: mocks.transfer, refetch: vi.fn() }),
  useLiveTransfersQuery: () => ({}),
  useTransferOptionsQuery: (...args:unknown[]) => {mocks.options(...args);return { data: { sourceWarehouseIds: mocks.warehouses, warehouses: [], locations: [], balances: [], holdingPoints: [], batches: [], products: [] } };},
  ...Object.fromEntries(['useReviewTransferMutation', 'useCreateDispatchMutation', 'useCreateRequirementMutation', 'useConfirmTransferTaskMutation', 'useReceiveTransferMutation', 'useCancelDraftDispatchMutation', 'useCloseTransferMutation', 'useClosePartialTransferMutation', 'useCancelTransferMutation', 'useProposeTransferDifferenceMutation', 'useReviewTransferDifferenceMutation'].map(name => [name, () => [vi.fn(), { isLoading: false }]])),
}));

beforeEach(() => {
  mocks.transfer = defaultTransfer;
  mocks.options.mockClear();
  mocks.canUpdate=true;
  mocks.warehouses=['src','dst'];
});
afterEach(cleanup);

it('shows completed transfer details without offering more stock operations', () => {
  render(<MemoryRouter initialEntries={['/transfers/one']}><Routes><Route path="/transfers/:id" element={<TransferFlowPage />} /></Routes></MemoryRouter>);
  expect(screen.getByRole('heading', { name: 'TR-001' })).toBeInTheDocument();
  expect(screen.getAllByText('Đã hoàn thành').length).toBeGreaterThanOrEqual(1);
  expect(screen.getByRole('heading', { name: 'Thông tin chung' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Ghi nhận nhận hàng' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Hoàn tất đơn chuyển kho' })).not.toBeInTheDocument();
  expect(mocks.options.mock.calls.some(args => args[0] === 'src')).toBe(false);
  expect(mocks.options.mock.calls.every(args=>args[0]===undefined)).toBe(true);
});

it('opens linked receipts from the documents dialog', () => {
  mocks.transfer = {
    ...defaultTransfer,
    status: 'APPROVED',
    progress: [{ dispatchId: 'dispatch', lines: [{ lineId: 'l1', dispatchedQtyBase: '8', receivedQtyBase: '0', remainingQtyBase: '8' }] }],
    receipts: [{ id: 'rcpt-1', documentNo: 'MWTR-001', status: 'DRAFT', version: 1, dispatchId: 'dispatch', lines: [] }],
  };
  render(<MemoryRouter initialEntries={['/transfers/one']}><Routes><Route path="/transfers/:id" element={<TransferFlowPage />} /><Route path="/receipts/:id" element={<p>Chi tiết phiếu nhận</p>} /></Routes></MemoryRouter>);
  expect(screen.queryByText('MWTR-001')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:/Đơn phiếu/}));
  expect(screen.getByText('MWTR-001')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Xem'}));
  expect(screen.getByText('Chi tiết phiếu nhận')).toBeInTheDocument();
});
it('creates the transfer receipt inside the detail page without navigating', () => {
  mocks.transfer = { ...defaultTransfer, status: 'APPROVED',
    progress: [{ dispatchId: 'dispatch', lines: [{ lineId: 'l1', dispatchedQtyBase: '8', receivedQtyBase: '0', remainingQtyBase: '8' }] }] };
  render(<MemoryRouter initialEntries={['/transfers/one']}><Routes><Route path="/transfers/:id" element={<TransferFlowPage />} /><Route path="/receipts/create" element={<p>Trang tạo phiếu nhập</p>} /></Routes></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: /Nhận hàng/ }));
  expect(screen.getByText('Form nhận hàng inline dispatch')).toBeInTheDocument();
  expect(screen.queryByText('Trang tạo phiếu nhập')).not.toBeInTheDocument();
});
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
it('does not offer request editing without update permission', () => {
  mocks.transfer={...defaultTransfer,status:'PENDING_APPROVAL',createdBy:'viewer'};mocks.canUpdate=false;
  render(<MemoryRouter initialEntries={['/transfers/one']}><Routes><Route path="/transfers/:id" element={<TransferFlowPage />} /></Routes></MemoryRouter>);
  expect(screen.queryByRole('link',{name:/Cập nhật yêu cầu/})).not.toBeInTheDocument();
});
it('keeps child dispatches and opens the dispatch form inline without leaving the detail page', () => {
  mocks.transfer={...defaultTransfer,status:'APPROVED',lines:[{id:'line',productName:'Gạch',qtyBase:'8',approvedQtyBase:'8',enteredQty:'2',enteredUnit:'Thùng',baseUnit:'Viên'}]};
  render(<MemoryRouter initialEntries={['/transfers/one']}><Routes><Route path="/transfers/:id" element={<TransferFlowPage />} /></Routes></MemoryRouter>);
  fireEvent.click(screen.getByRole('button',{name:/Đơn phiếu/}));
  expect(screen.getByText('PX-1')).toBeInTheDocument();
  expect(screen.queryByText('Form tạo phiếu xuất inline one')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Tạo phiếu xuất kho'}));
  expect(screen.getByText('Form tạo phiếu xuất inline one')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Đóng form tạo phiếu'}));
  expect(screen.queryByText('Form tạo phiếu xuất inline one')).not.toBeInTheDocument();
});
it('allows reporting only from the assigned destination warehouse',()=>{
  mocks.warehouses=['src'];mocks.transfer={...defaultTransfer,status:'APPROVED'};
  const view=()=>render(<MemoryRouter initialEntries={['/transfers/one']}><Routes><Route path="/transfers/:id" element={<TransferFlowPage />} /></Routes></MemoryRouter>);
  view();expect(screen.queryByRole('button',{name:'Báo cáo'})).not.toBeInTheDocument();
  cleanup();mocks.warehouses=['dst'];view();
  fireEvent.click(screen.getByRole('button',{name:'Báo cáo'}));
  expect(screen.getByRole('button',{name:'Ghi nhận chênh lệch'})).toBeInTheDocument();
});
it('moves putaway planning to the task page and offers no manual full-completion button',()=>{
  mocks.warehouses=['dst'];mocks.transfer={...defaultTransfer,status:'APPROVED',tasks:[{id:'task',documentNo:'TO-1',status:'OPEN',taskKind:'PUTAWAY',warehouseId:'dst',version:1}]};
  render(<MemoryRouter initialEntries={['/transfers/one']}><Routes><Route path="/transfers/:id" element={<TransferFlowPage />} /><Route path="/transfer-tasks/task" element={<p>Trang chọn vị trí đích</p>} /></Routes></MemoryRouter>);
  expect(screen.queryByRole('button',{name:'Hoàn tất đơn chuyển kho'})).not.toBeInTheDocument();
  expect(screen.queryByText('TO-1')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:/Nhiệm vụ/}));
  expect(screen.getByText('TO-1')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Chọn vị trí đích'}));
  expect(screen.getByText('Trang chọn vị trí đích')).toBeInTheDocument();
});
