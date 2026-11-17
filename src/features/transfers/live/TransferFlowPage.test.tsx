import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TransferFlowPage } from './TransferFlowPage';
vi.mock('@shared/components/ExcelExportButton', () => ({ ExcelExportButton: () => null, ExcelDocumentExportButton: () => <button>Xuất Excel</button> }));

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
}));

vi.mock('@shared/hooks', () => ({ getCurrentUser: () => ({ id: 'viewer' }), useHasPermission: (permission:string) => permission==='stock_transfer:update' ? mocks.canUpdate : true }));
vi.mock('./api', () => ({
  useLiveTransferQuery: () => ({ data: mocks.transfer, refetch: vi.fn() }),
  useLiveTransfersQuery: () => ({}),
  useTransferOptionsQuery: (...args:unknown[]) => {mocks.options(...args);return { data: { sourceWarehouseIds: ['src', 'dst'], warehouses: [], locations: [], balances: [], holdingPoints: [], batches: [], products: [] } };},
  ...Object.fromEntries(['useReviewTransferMutation', 'useCreateDispatchMutation', 'useCreateRequirementMutation', 'useConfirmTransferTaskMutation', 'useReceiveTransferMutation', 'useCancelDraftDispatchMutation', 'useCloseTransferMutation', 'useClosePartialTransferMutation', 'useCancelTransferMutation', 'useProposeTransferDifferenceMutation', 'useReviewTransferDifferenceMutation'].map(name => [name, () => [vi.fn(), { isLoading: false }]])),
}));

beforeEach(() => {
  mocks.transfer = defaultTransfer;
  mocks.options.mockClear();
  mocks.canUpdate=true;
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
  expect(mocks.options).toHaveBeenCalledWith({warehouseId:'dst',mode:'locations'},{skip:true});
});

it('links receivable transfer dispatches and auto-created receipts to /receipts via Xem', () => {
  mocks.transfer = {
    ...defaultTransfer,
    status: 'APPROVED',
    progress: [{ dispatchId: 'dispatch', lines: [{ lineId: 'l1', dispatchedQtyBase: '8', receivedQtyBase: '0', remainingQtyBase: '8' }] }],
    receipts: [{ id: 'rcpt-1', documentNo: 'MWTR-001', status: 'DRAFT', version: 1, dispatchId: 'dispatch', lines: [] }],
  };
  render(<MemoryRouter initialEntries={['/transfers/one']}><Routes><Route path="/transfers/:id" element={<TransferFlowPage />} /></Routes></MemoryRouter>);
  expect(screen.getByText(/Phiếu nhập kho MWTR-001 đã được tạo sẵn/)).toBeInTheDocument();
  const viewLinks = screen.getAllByRole('link', { name: 'Xem' });
  expect(viewLinks.length).toBeGreaterThanOrEqual(1);
  for (const link of viewLinks) {
    expect(link).toHaveAttribute('href', '/receipts');
  }
});
it('labels request and operational quantities with their own units and places date below destination', () => {
  mocks.transfer={...defaultTransfer,status:'PENDING_APPROVAL',createdAt:'2026-11-17T03:00:00Z',reason:'Bổ sung hàng',lines:[{id:'line',lineNo:1,productId:'p',productName:'Gạch',enteredUnit:'Thùng',enteredQty:'2',baseUnit:'Viên',qtyBase:'8',approvedQtyBase:'8'}],
    lineProgress:[{lineId:'line',dispatchedQtyBase:'4',receivedGoodQtyBase:'4',receivedDamagedQtyBase:'0',transitQtyBase:'0'}]};
  render(<MemoryRouter initialEntries={['/transfers/one']}><Routes><Route path="/transfers/:id" element={<TransferFlowPage />} /></Routes></MemoryRouter>);
  expect(screen.getByText('2 Thùng')).toBeInTheDocument();
  expect(screen.getByText('8 Viên')).toBeInTheDocument();
  expect(screen.getAllByText('4 Viên')).toHaveLength(2);
  expect(screen.getByText('Ngày tạo').closest('dl')?.className).toContain('md:grid-cols-2');
  expect(Array.from(screen.getByText('Ngày tạo').closest('dl')!.querySelectorAll('dt')).map(node=>node.textContent)).toEqual(['Kho nguồn','Kho đích','Lý do chuyển','Ngày tạo']);
});
it('does not offer request editing without update permission', () => {
  mocks.transfer={...defaultTransfer,status:'PENDING_APPROVAL',createdBy:'viewer'};mocks.canUpdate=false;
  render(<MemoryRouter initialEntries={['/transfers/one']}><Routes><Route path="/transfers/:id" element={<TransferFlowPage />} /></Routes></MemoryRouter>);
  expect(screen.queryByRole('link',{name:/Cập nhật yêu cầu/})).not.toBeInTheDocument();
});
it('keeps child dispatches but opens the separate create page without inline stock loading', () => {
  mocks.transfer={...defaultTransfer,status:'APPROVED',lines:[{id:'line',productName:'Gạch',qtyBase:'8',approvedQtyBase:'8',enteredQty:'2',enteredUnit:'Thùng',baseUnit:'Viên'}]};
  function CreatePage() { const location=useLocation();return <p>Trang tạo phiếu xuất{location.search}</p>; }
  render(<MemoryRouter initialEntries={['/transfers/one']}><Routes><Route path="/transfers/:id" element={<TransferFlowPage />} /><Route path="/goods-issues/create" element={<CreatePage />} /></Routes></MemoryRouter>);
  expect(screen.getByText('PX-1')).toBeInTheDocument();
  expect(screen.queryByRole('heading',{name:'Tạo phiếu xuất'})).not.toBeInTheDocument();
  expect(screen.queryByPlaceholderText('Số lượng xuất đợt này')).not.toBeInTheDocument();
  expect(mocks.options.mock.calls.some(args=>args[0]==='src')).toBe(false);
  fireEvent.click(screen.getByRole('button',{name:'Mở tạo phiếu xuất kho'}));
  expect(screen.getByText('Trang tạo phiếu xuất?reason=TRANSFER&transferId=one')).toBeInTheDocument();
});
