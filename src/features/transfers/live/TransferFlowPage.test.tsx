import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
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
}));

vi.mock('@shared/hooks', () => ({ getCurrentUser: () => ({ id: 'viewer' }), useHasPermission: () => true }));
vi.mock('./api', () => ({
  useLiveTransferQuery: () => ({ data: mocks.transfer, refetch: vi.fn() }),
  useLiveTransfersQuery: () => ({}),
  useTransferOptionsQuery: (...args:unknown[]) => {mocks.options(...args);return { data: { sourceWarehouseIds: ['src', 'dst'], warehouses: [], locations: [], balances: [], holdingPoints: [], batches: [], products: [] } };},
  ...Object.fromEntries(['useReviewTransferMutation', 'useCreateDispatchMutation', 'useCreateRequirementMutation', 'useConfirmTransferTaskMutation', 'useReceiveTransferMutation', 'useCancelDraftDispatchMutation', 'useCloseTransferMutation', 'useClosePartialTransferMutation', 'useCancelTransferMutation', 'useProposeTransferDifferenceMutation', 'useReviewTransferDifferenceMutation'].map(name => [name, () => [vi.fn(), { isLoading: false }]])),
}));

beforeEach(() => {
  mocks.transfer = defaultTransfer;
  mocks.options.mockClear();
});
afterEach(cleanup);

it('shows completed transfer details without offering more stock operations', () => {
  render(<MemoryRouter initialEntries={['/transfers/one']}><Routes><Route path="/transfers/:id" element={<TransferFlowPage />} /></Routes></MemoryRouter>);
  expect(screen.getByRole('heading', { name: 'TR-001' })).toBeInTheDocument();
  expect(screen.getAllByText('Đã hoàn thành').length).toBeGreaterThanOrEqual(1);
  expect(screen.getByRole('heading', { name: 'Thông tin chung' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Ghi nhận nhận hàng' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Hoàn tất đơn chuyển kho' })).not.toBeInTheDocument();
  expect(mocks.options).toHaveBeenCalledWith('src',{skip:true});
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
