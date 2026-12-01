import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GoodsIssueDetailPage } from '@features/goods-issues/GoodsIssueDetailPage';

const mocks = vi.hoisted(() => ({ cancel: vi.fn(), update: vi.fn(), issue: vi.fn(), status: 'DRAFT', canDispatch: true }));
vi.mock('@shared/hooks', () => ({ getCurrentUser: () => ({ id: 'creator' }), useHasPermission: (permission: string) => permission === 'stock_transfer:dispatch' ? mocks.canDispatch : true }));
vi.mock('@features/goods-issues/api', () => ({
  useGoodsIssueQuery: (...args: unknown[]) => { mocks.issue(...args); return {}; },
  useUpdateGoodsIssueMutation: () => [vi.fn(), {}], useGoodsIssueCommandMutation: () => [vi.fn(), {}], useConfirmIssuePickingMutation: () => [vi.fn(), {}],
}));
vi.mock('@features/transfers/live/api', () => ({
  useDispatchReceiptSourceQuery: () => ({ currentData: { _id: 'PXĐC-1', documentNo: 'PXĐC-1', workflowStatus: mocks.status, version: 3, createdBy: 'creator', header: { requestId: 'YCĐC-1' }, transferRequest: { id: 'YCĐC-1', documentNo: 'YCĐC-1' },
    sourceWarehouse: { name: 'Kho A' }, destinationWarehouse: { name: 'Kho B' }, items: [{ _id: 'i', productNameSnapshot: 'Gạch', lotLabel: 'TV4401-A', piecesPerCarton: '6', sourceLocationCode: 'G-10-1', qtyBase: '24', baseUnitSnapshot: 'Viên' }] }, refetch: vi.fn() }),
  useCancelDraftDispatchMutation: () => [mocks.cancel, { isLoading: false }],
  useUpdateDraftDispatchMutation: () => [mocks.update, { isLoading: false }],
}));
afterEach(cleanup);
beforeEach(() => { mocks.status = 'DRAFT'; mocks.canDispatch = true; mocks.cancel.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({}) }); mocks.update.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({}) }); });

const renderPage = () => render(<MemoryRouter initialEntries={['/goods-issues/PX%C4%90C-1?kind=TRANSFER']}><Routes><Route path="/goods-issues/:id" element={<GoodsIssueDetailPage />} /></Routes></MemoryRouter>);

it('opens a transfer dispatch from Phiếu xuất kho and cancels the draft with a reason', async () => {
  renderPage();
  expect(screen.getByRole('heading', { name: /PXĐC-1/ })).toBeInTheDocument();
  expect(mocks.issue).toHaveBeenCalledWith('PXĐC-1', expect.objectContaining({ skip: true }));
  expect(screen.getByText('TV4401-A')).toBeInTheDocument();
  expect(screen.getByText('G-10-1')).toBeInTheDocument();
  expect(screen.getByText('4 Thùng')).toBeInTheDocument();
  expect(screen.getByText('24 Viên')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'YCĐC-1' })).toHaveAttribute('href', '/transfers/YC%C4%90C-1');
  fireEvent.click(screen.getByRole('button', { name: /Hủy phiếu/ }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText(/Lý do hủy/), { target: { value: 'Đổi kế hoạch' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /^Hủy đơn$/ }));
  await waitFor(() => expect(mocks.cancel).toHaveBeenCalledWith({ id: 'PXĐC-1', body: expect.objectContaining({ expectedVersion: 3, reason: 'Đổi kế hoạch' }) }));
});

it('offers no cancel once the dispatch is posted or without dispatch permission', () => {
  mocks.status = 'POSTED';
  renderPage();
  expect(screen.queryByRole('button', { name: /Hủy phiếu/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Sửa số lượng/ })).not.toBeInTheDocument();
  cleanup();
  mocks.status = 'DRAFT'; mocks.canDispatch = false;
  renderPage();
  expect(screen.queryByRole('button', { name: /Hủy phiếu/ })).not.toBeInTheDocument();
});

it('lets the creator change a draft quantity in cartons and saves every line', async () => {
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: /Sửa số lượng/ }));
  expect(screen.queryByLabelText(/Số lượng xuất Gạch tại G-10-1 - số Viên lẻ/)).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Số lượng xuất Gạch tại G-10-1 - số Thùng'), { target: { value: '3' } });
  fireEvent.click(screen.getByRole('button', { name: /Lưu số lượng/ }));
  await waitFor(() => expect(mocks.update).toHaveBeenCalledWith({ id: 'PXĐC-1', body: expect.objectContaining({ expectedVersion: 3, lines: [{ lineId: 'i', qtyBase: '18' }] }) }));
  expect(await screen.findByText(/Đã cập nhật số lượng phiếu xuất/)).toBeInTheDocument();
});

it('refuses to save when every line is 0', async () => {
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: /Sửa số lượng/ }));
  fireEvent.change(screen.getByLabelText('Số lượng xuất Gạch tại G-10-1 - số Thùng'), { target: { value: '0' } });
  fireEvent.click(screen.getByRole('button', { name: /Lưu số lượng/ }));
  expect(await screen.findByText(/ít nhất một dòng lớn hơn 0/)).toBeInTheDocument();
  expect(mocks.update).not.toHaveBeenCalled();
});
