import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TransferCreatePage } from './TransferCreatePage';

const mocks = vi.hoisted(() => ({ create: vi.fn(), permission: true, loading: false, stale: false }));
vi.mock('@shared/hooks', () => ({ getCurrentUser: () => ({ id: 'me' }), useHasPermission: () => mocks.permission }));
vi.mock('./api', () => ({
  useLiveTransferQuery: () => ({}),
  useUpdateTransferMutation: () => [mocks.create, { isLoading: false }],
  useTransferOptionsQuery: (warehouseId?: string) => ({
    data: {
      warehouses: [
        { id: 'source', code: 'K1', name: 'Kho nguồn' },
        { id: 'destination', code: 'K2', name: 'Kho đích' },
      ],
      sourceWarehouseIds: ['source', 'destination'],
    },
    isFetching: !!warehouseId && mocks.loading,
    currentData: warehouseId && mocks.stale ? undefined : {
      products: [{ id: 'product', sku: 'SP1', name: 'Gạch', baseUnit: 'PIECE' }],
      locations: [{id:'loc',warehouseId:'source',locationType:'STORAGE',isActive:true}],
      holdingPoints: [{id:'point',locationId:'loc'}],
      balances: [{id:'balance',holdingPointId:'point',batchId:'lot',quantityBase:'240',availableQtyBase:'192',qualityStatus:'GOOD',ownerType:'STORE'}],
      batches: [{id:'lot',productId:'product',manufacturerLot:'L1',piecesPerCarton:4}],
      units: [{code:'CARTON',name:'Thùng',isCarton:true}],
      conversions: [{productId:'product',productBatchId:null,uom:{code:'PALLET',name:'Pallet'},basePerUnit:'48'}],
    },
  }),
  useCreateTransferMutation: () => [mocks.create, { isLoading: false }],
}));

afterEach(cleanup);
beforeEach(() => {
  mocks.permission = true;
  mocks.loading = false;
  mocks.stale = false;
  mocks.create.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({ id: 'saved' }) });
});

function setup() {
  render(
    <MemoryRouter initialEntries={['/transfers/create']}>
      <Routes>
        <Route path="/transfers/create" element={<TransferCreatePage />} />
        <Route path="/transfers/:id" element={<p>Chi tiết đơn đã lưu</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

async function selectOption(label: string, optionText: string) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  const matches = await screen.findAllByText(optionText);
  fireEvent.click(matches[matches.length - 1]);
}

async function fill() {
  await selectOption('Kho nguồn', 'Kho nguồn');
  await selectOption('Kho đích', 'Kho đích');
  await selectOption('Sản phẩm', 'SP1 · Gạch');
  fireEvent.change(screen.getByLabelText('Số lượng (PIECE)'), { target: { value: '8' } });
  fireEvent.click(screen.getByRole('button', { name: 'Thêm dòng hàng' }));
  fireEvent.change(screen.getByLabelText('Lý do'), { target: { value: 'Bổ sung hàng cho kho đích' } });
}

it('creates from its own route and navigates to the saved document', async () => {
  setup();
  expect(mocks.create).not.toHaveBeenCalled();
  await fill();
  fireEvent.click(screen.getByRole('button', { name: 'Tạo đơn chuyển kho' }));
  await screen.findByText('Chi tiết đơn đã lưu');
  expect(mocks.create.mock.calls[0][0]).toMatchObject({
    sourceWarehouseId: 'source',
    destinationWarehouseId: 'destination',
    lines: [{ productId: 'product', enteredUnit: 'PIECE', enteredQty: '8' }],
  });
});

it('preserves the original payload and operation key when retrying an uncertain result', async () => {
  mocks.create.mockReturnValueOnce({ unwrap: () => Promise.reject({ status: 'FETCH_ERROR' }) });
  setup();
  await fill();
  fireEvent.click(screen.getByRole('button', { name: 'Tạo đơn chuyển kho' }));
  await screen.findByRole('button', { name: 'Kiểm tra / thử lại' });
  expect(screen.getByLabelText('Lý do')).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra / thử lại' }));
  await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(2));
  expect(mocks.create.mock.calls[1][0]).toEqual(mocks.create.mock.calls[0][0]);
});

it('blocks the editor when the create permission is absent', () => {
  mocks.permission = false;
  setup();
  expect(screen.getByRole('alert')).toHaveTextContent('không có quyền');
  expect(screen.queryByRole('button', { name: 'Tạo đơn chuyển kho' })).not.toBeInTheDocument();
});

it('shows source stock in pieces, cartons and equivalent pallets when selecting a product and lot', async () => {
  setup();
  await selectOption('Kho nguồn', 'Kho nguồn');
  await selectOption('Sản phẩm', 'SP1 · Gạch');
  const stock = screen.getByRole('region', {name:'Tồn kho nguồn'});
  expect(stock).toHaveTextContent('Viên240192');
  expect(stock).toHaveTextContent('Thùng6048');
  expect(stock).toHaveTextContent('Pallet54');
  await selectOption('Lô hàng', 'L1');
  expect(stock).toHaveTextContent('Lô L1');
  expect(mocks.create).not.toHaveBeenCalled();
});

it('does not expose stale stock while a warehouse selection is loading', async () => {
  mocks.loading = true;
  mocks.stale = true;
  setup();
  await selectOption('Kho nguồn', 'Kho nguồn');
  expect(screen.getByRole('combobox', {name:'Sản phẩm'})).toBeDisabled();
  expect(screen.queryByRole('region', {name:'Tồn kho nguồn'})).not.toBeInTheDocument();
  expect(screen.getByText('Đang tải tồn kho nguồn…')).toBeInTheDocument();
});
