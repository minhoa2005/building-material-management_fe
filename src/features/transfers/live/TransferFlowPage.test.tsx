import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { TransferFlowPage } from './TransferFlowPage';
vi.mock('@shared/hooks', () => ({ getCurrentUser:()=>({id:'viewer'}), useHasPermission: () => true }));
vi.mock('./api', () => ({
  useLiveTransferQuery: () => ({ data: { id: 'one', documentNo: 'TR-001', status: 'COMPLETED', version: 2, sourceWarehouseId: 'src', destinationWarehouseId: 'dst', sourceWarehouseName: 'Kho nguồn', destinationWarehouseName: 'Kho đích', lines: [], dispatches: [{ id: 'dispatch', documentNo: 'PX-1', status: 'POSTED', version: 1, lines: [] }], receipts: [], tasks: [], internalRequirements: [] } }),
  useLiveTransfersQuery: () => ({}),
  useTransferOptionsQuery: () => ({ data: { sourceWarehouseIds: ['src', 'dst'], warehouses: [], locations: [], balances: [], holdingPoints: [], batches: [], products: [] } }),
  ...Object.fromEntries(['useReviewTransferMutation', 'useCreateDispatchMutation', 'useCreateRequirementMutation', 'useConfirmTransferTaskMutation', 'useReceiveTransferMutation', 'useCancelDraftDispatchMutation','useCloseTransferMutation','useClosePartialTransferMutation','useCancelTransferMutation', 'useProposeTransferDifferenceMutation', 'useReviewTransferDifferenceMutation'].map(name => [name, () => [vi.fn()]])),
}));
afterEach(cleanup);
it('shows completed transfer details without offering more stock operations', () => {
  render(<MemoryRouter initialEntries={['/transfers/one']}><Routes><Route path="/transfers/:id" element={<TransferFlowPage />} /></Routes></MemoryRouter>);
  expect(screen.getByRole('heading', { name: 'TR-001' })).toBeInTheDocument();
  expect(screen.getAllByText('Đã hoàn thành').length).toBeGreaterThanOrEqual(1);
  expect(screen.getByRole('heading', { name: 'Thông tin chung' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Ghi nhận nhận hàng' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Hoàn tất đơn chuyển kho' })).not.toBeInTheDocument();
});
