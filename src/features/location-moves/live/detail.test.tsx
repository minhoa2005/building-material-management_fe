import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LiveLocationMoveDetailPage } from './pages';
import type { LocationMoveDetail } from './api';
vi.mock('@shared/components/ExcelExportButton', async () => {
  const { Button } = await import('@shared/ui');
  return { ExcelExportButton: () => null, ExcelDocumentExportButton: () => <Button>Xuất Excel</Button> };
});

const doc: LocationMoveDetail = {
  id: 'lm-1',
  documentNo: 'LCV-01',
  warehouseId: 'wh-1',
  warehouseName: 'Kho Trung Tâm',
  workflowStatus: 'PARTIAL',
  version: 2,
  reason: 'Dồn lô cùng màu',
  createdBy: 'me',
  createdAt: '2026-11-17T02:30:00.000Z',
  operations: [],
  postings: [
    {
      id: 'p-1',
      postedAt: '2026-11-17T03:15:00.000Z',
      operation: 'RELOCATE',
      performedByName: 'Nguyễn Văn A',
      movements: [{ lineId: 'line-1', qtyBase: '4' }],
    },
  ],
  lines: [
    {
      id: 'line-1',
      lineNo: 1,
      productName: 'Gạch men 60x60',
      lot: { manufacturerLot: 'LOT-01' },
      fromLocationId: 'loc-a',
      fromLocationCode: 'A1',
      toLocationCode: 'B2',
      fromLocationLabel: 'Kệ A1',
      toLocationLabel: 'Kệ B2',
      sourceBalanceId: 'bal-1',
      sourceBalanceVersion: 1,
      toLocationId: 'loc-b',
      enteredUnit: 'Viên',
      enteredQty: '10',
      enteredUomCode: 'Viên',
      baseUnit: 'Viên',
      plannedQtyBase: '10',
      actualQtyBase: '4',
      remainingQtyBase: '6',
    },
  ],
};

const mocks = vi.hoisted(() => ({
  doc: null as unknown as LocationMoveDetail,
}));

vi.mock('@shared/hooks', () => ({
  getCurrentUser: () => ({ id: 'me' }),
  useHasPermission: () => true,
}));
vi.mock('@shared/hooks/useMovementFilters', () => ({
  useMovementFilters: () => ({ filters: { page: 1, q: '', status: '', sort: 'createdAt:desc', from: '', to: '' }, query: {}, update: vi.fn(), reset: vi.fn(), invalidDates: false }),
}));
vi.mock('./api', () => ({
  useGetLiveLocationMoveQuery: () => ({ data: mocks.doc, isLoading: false, error: undefined, refetch: vi.fn() }),
  useGetLiveLocationMovesQuery: () => ({}),
  useConfirmLiveLocationMoveMutation: () => [vi.fn(), { isLoading: false }],
  useCancelLiveLocationMoveMutation: () => [vi.fn(), { isLoading: false }],
}));

beforeEach(() => {
  mocks.doc = doc;
});
afterEach(cleanup);

function setup() {
  render(
    <MemoryRouter initialEntries={['/location-moves/lm-1']}>
      <Routes>
        <Route path="/location-moves/:id" element={<LiveLocationMoveDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

it('combines general info with move lines without refresh or subtitle and opens modals via the action buttons', async () => {
  setup();
  expect(screen.queryByRole('button', { name: 'Làm mới' })).not.toBeInTheDocument();
  expect(screen.queryByText(/Xem vị trí ô và xác nhận số lượng thực chuyển/)).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Thông tin chung' })).toBeInTheDocument();
  expect(screen.getByText('Kho Trung Tâm')).toBeInTheDocument();
  expect(screen.getByText('Gạch men 60x60')).toBeInTheDocument();
  expect(screen.getByText('Kệ A1')).toBeInTheDocument();
  expect(screen.getByText('Kệ B2')).toBeInTheDocument();
  expect(screen.queryByText(/Số dòng hàng/)).not.toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận số lượng chuyển' }));
  const confirmDialog = await screen.findByRole('dialog');
  expect(within(confirmDialog).getByText('Xác nhận lượng chuyển · LCV-01')).toBeInTheDocument();
  expect(within(confirmDialog).getByRole('button', { name: 'Đóng' })).toBeInTheDocument();
  expect(within(confirmDialog).getByRole('button', { name: 'Xác nhận lượng vừa chuyển' })).toBeInTheDocument();
  fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Đóng' }));

  fireEvent.click(screen.getByRole('button', { name: 'Lịch sử chuyển hàng' }));
  const historyTitle = await screen.findByText('Lịch sử lần chuyển · LCV-01');
  const historyDialog = historyTitle.closest('[role="dialog"]') as HTMLElement;
  expect(historyDialog).toBeInTheDocument();
  expect(within(historyDialog).getByText(/Nguyễn Văn A/)).toBeInTheDocument();
  expect(within(historyDialog).getByRole('button', { name: 'Đóng' })).toBeInTheDocument();
});

it('renders action row buttons in the requested order on OPEN moves', () => {
  mocks.doc = { ...doc, workflowStatus: 'OPEN' };
  setup();
  const listLink = screen.getByRole('link', { name: 'Danh sách đơn' });
  const historyBtn = screen.getByRole('button', { name: 'Lịch sử chuyển hàng' });
  const editLink = screen.getByRole('link', { name: 'Cập nhật đơn' });
  const confirmBtn = screen.getByRole('button', { name: 'Xác nhận số lượng chuyển' });
  const row = listLink.parentElement!;
  const items = Array.from(row.children);
  expect(items.map((el) => el.textContent?.trim())).toEqual([
    'Danh sách đơn',
    'Lịch sử chuyển hàng',
    'Cập nhật đơn',
    'Xác nhận số lượng chuyển',
  ]);
  expect(row).toContainElement(historyBtn);
  expect(row).toContainElement(editLink);
  expect(row).toContainElement(confirmBtn);
});

it('aligns history button to the right when only Danh sách đơn and Lịch sử chuyển hàng remain on CONFIRMED moves', () => {
  mocks.doc = { ...doc, workflowStatus: 'CONFIRMED' };
  setup();
  const listLink = screen.getByRole('link', { name: 'Danh sách đơn' });
  const historyBtn = screen.getByRole('button', { name: 'Lịch sử chuyển hàng' });
  const row = listLink.parentElement!;
  expect(Array.from(row.children).map((el) => el.textContent?.trim())).toEqual([
    'Danh sách đơn',
    'Lịch sử chuyển hàng',
  ]);
  expect(historyBtn.className).toContain('sm:ml-auto');
  expect(screen.queryByRole('link', { name: 'Cập nhật đơn' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Xác nhận số lượng chuyển' })).not.toBeInTheDocument();
});
