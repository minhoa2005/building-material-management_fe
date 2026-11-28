import { cleanup, render, screen } from '@testing-library/react';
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
