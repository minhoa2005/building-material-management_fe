import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { WorkflowDocument } from '@features/return-workflows/api';
import { GoodsIssueCreatePage } from '@features/goods-issues/GoodsIssueCreatePage';

const state = vi.hoisted(() => ({ allowed: true, document: undefined as WorkflowDocument | undefined, command: vi.fn() }));
vi.mock('@shared/hooks', () => ({
  useHasPermission: (permission: string) => permission === 'goods_issue:create' || (permission === 'supplier_return:dispatch' && state.allowed),
  useDebounce: (value: string) => value,
}));
vi.mock('@features/goods-issues/api', () => ({ useGoodsIssueOptionsQuery: () => ({ data: { salesOnly: false } }), useCreateGoodsIssueMutation: () => [vi.fn(), {}] }));
vi.mock('@features/transfers/live/api', () => ({ useLiveTransfersQuery: () => ({}) }));
vi.mock('@features/return-workflows/api', () => ({
  useWorkflowListQuery: () => ({ currentData: { items: [state.document], total: 1 } }),
  useWorkflowDetailQuery: ({ id }: { id: string }) => ({ currentData: id ? state.document : undefined }),
  useWorkflowOptionsQuery: () => ({ data: {} }),
  useWorkflowCommandMutation: () => [state.command, { isLoading: false }],
  useWorkflowLookupQuery: () => ({}),
}));

afterEach(cleanup);
beforeEach(() => {
  state.allowed = true;
  state.command.mockReset();
  state.document = {
    _id: 'return', documentNo: 'ĐTNCC-01', documentKind: 'SUPPLIER_RETURN', workflowStatus: 'READY', version: 2,
    warehouseName: 'Kho gạch trung tâm', counterpartyName: 'Nhà cung cấp mẫu', header: { inspectionRequired: 'true' },
    lines: [{ _id: 'line', qtyBase: '4', productId: 'product', productNameSnapshot: 'Gạch AP6601', lotCode: 'LOT-01',
      sourceBinCode: 'STORAGE-02', baseUnitSnapshot: 'Viên', progress: { requested: '4', remaining: '4' } }],
    preDispatchInspections: [{ _id: 'check', status: 'CONFIRMED', evidenceIds: [], note: 'Đã kiểm',
      lines: [{ itemId: 'line', qtyBase: '4', condition: 'Hàng tốt' }] }],
  };
});

async function chooseSupplierReturn() {
  render(<MemoryRouter><GoodsIssueCreatePage /></MemoryRouter>);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Lý do xuất' }));
  fireEvent.click(await screen.findByText('Trả nhà cung cấp'));
}

async function chooseSource() {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Chứng từ nguồn' }));
  fireEvent.click(await screen.findByText('ĐTNCC-01'));
}

it.each(['STORAGE-02', 'CUSTODY-05'])('shows the checked quantity and source lot at %s in the posting layout', async sourceBinCode => {
  state.document!.lines![0].sourceBinCode = sourceBinCode;
  await chooseSupplierReturn();
  await chooseSource();
  expect(await screen.findByText('Kho gạch trung tâm')).toBeVisible();
  expect(screen.getByText('Nhà cung cấp mẫu')).toBeVisible();
  const table = screen.getByRole('table');
  expect(within(table).getByText('LOT-01')).toBeVisible();
  expect(within(table).getByText(sourceBinCode)).toBeVisible();
  expect(within(table).getByText('4 Viên')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Xuất kho' })).toBeEnabled();
  expect(screen.getByRole('textbox', { name: 'Người thực nhận bàn giao' })).toBeVisible();
  expect(state.command).not.toHaveBeenCalled();
});

it('directs Warehouse to inspection before exposing a posting form for an unchecked request', async () => {
  state.document!.preDispatchInspections = [];
  await chooseSupplierReturn();
  await chooseSource();
  expect(await screen.findByRole('link', { name: 'Mở phiếu kiểm' })).toHaveAttribute('href', '/supplier-returns/return?inspection=supplier');
  expect(screen.queryByRole('button', { name: 'Xuất kho' })).not.toBeInTheDocument();
});

it('does not offer supplier dispatch without its permission', async () => {
  state.allowed = false;
  render(<MemoryRouter><GoodsIssueCreatePage /></MemoryRouter>);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Lý do xuất' }));
  expect(await screen.findByText('Xuất bán hàng')).toBeInTheDocument();
  expect(screen.queryByText('Trả nhà cung cấp')).not.toBeInTheDocument();
});
