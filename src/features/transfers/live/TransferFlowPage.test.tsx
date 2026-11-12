import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { TransferFlowPage } from './TransferFlowPage';
const state = vi.hoisted(() => ({ status: 'COMPLETED', remaining: '2', dispatchedBy: 'sender' }));

vi.mock('@shared/hooks', () => ({ getCurrentUser:()=>({id:'viewer'}), useHasPermission: () => true }));
vi.mock('./api', () => ({
  useLiveTransferQuery: () => ({ data: { id: 'one', documentNo: 'TR-001', status: state.status, version: 2, sourceWarehouseId: 'src', destinationWarehouseId: 'dst', sourceWarehouseName: 'Kho nguồn', destinationWarehouseName: 'Kho đích', lines: [], dispatches: [{ id: 'dispatch', documentNo: 'PX-1', status: 'POSTED', dispatchedBy: state.dispatchedBy, version: 1, lines: [] }], progress: [{ dispatchId: 'dispatch', lines: [{ remainingQtyBase: state.remaining }] }], receipts: [], tasks: [], internalRequirements: [] } }),
  useLiveTransfersQuery: () => ({}),
  useTransferOptionsQuery: () => ({ data: { sourceWarehouseIds: ['src', 'dst'], warehouses: [], locations: [], balances: [], holdingPoints: [], batches: [], products: [] } }),
  ...Object.fromEntries(['useReviewTransferMutation', 'useCreateDispatchMutation', 'useCreateRequirementMutation', 'useConfirmTransferTaskMutation', 'useReceiveTransferMutation', 'useCancelDraftDispatchMutation','useCloseTransferMutation', 'useProposeTransferDifferenceMutation', 'useReviewTransferDifferenceMutation'].map(name => [name, () => [vi.fn(), { isLoading: false }]])),
}));
afterEach(() => {
  cleanup();
  state.status = 'COMPLETED';
  state.remaining = '2';
  state.dispatchedBy = 'sender';
});
it('shows completed transfer details without offering more stock operations', () => {
  render(<MemoryRouter initialEntries={['/transfers/one']}><Routes><Route path="/transfers/:id" element={<TransferFlowPage />} /></Routes></MemoryRouter>);
  expect(screen.getByRole('heading', { name: 'TR-001' })).toBeInTheDocument();
  expect(screen.getByText('Đã hoàn thành')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Thông tin chung' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Lập phiếu nhập' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Hoàn tất đơn chuyển kho' })).not.toBeInTheDocument();
});

it.each([
  { remaining: '2', dispatchedBy: 'sender', eligible: true },
  { remaining: '0', dispatchedBy: 'sender', eligible: false },
  { remaining: '2', dispatchedBy: 'viewer', eligible: false },
])('offers receipt based on remaining quantity and receiver separation (%j)', ({ remaining, dispatchedBy, eligible }) => {
  Object.assign(state, { status: 'APPROVED', remaining, dispatchedBy });
  render(
    <MemoryRouter initialEntries={['/transfers/one']}>
      <Routes><Route path="/transfers/:id" element={<TransferFlowPage />} /></Routes>
    </MemoryRouter>,
  );
  const link = screen.queryByRole('link', { name: 'Lập phiếu nhập' });
  if (eligible) {
    expect(link).toHaveAttribute('href', '/receipts/create?kind=TRANSFER&sourceId=dispatch');
  } else {
    expect(link).not.toBeInTheDocument();
  }
});
