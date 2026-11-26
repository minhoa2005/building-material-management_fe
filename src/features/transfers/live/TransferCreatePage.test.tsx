import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TransferCreatePage } from './TransferCreatePage';
import type { TransferDetail } from './api';

const mocks = vi.hoisted(() => ({ create: vi.fn(), permission: true, loading: false, stale: false, initial: undefined as TransferDetail | undefined }));
vi.mock('@shared/hooks', () => ({ getCurrentUser: () => ({ id: 'me' }), useHasPermission: () => mocks.permission }));
vi.mock('./api', () => ({
  useLiveTransferQuery: () => ({currentData:mocks.initial}),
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
      locations: [
        {id:'loc',code:'A-01',warehouseId:'source',locationType:'STORAGE',isActive:true},
        {id:'loc2',code:'B-02',warehouseId:'source',locationType:'STORAGE',isActive:true},
      ],
      holdingPoints: [{id:'point',locationId:'loc'},{id:'point2',locationId:'loc2'}],
      balances: [
        {id:'balance',holdingPointId:'point',batchId:'lot',quantityBase:'120',availableQtyBase:'7',qualityStatus:'GOOD',ownerType:'STORE'},
        {id:'balance2',holdingPointId:'point2',batchId:'lot',quantityBase:'120',availableQtyBase:'185',qualityStatus:'GOOD',ownerType:'STORE'},
      ],
      batches: [{id:'lot',productId:'product',manufacturerLot:'L1',piecesPerCarton:4}],
      units: [{code:'CARTON',name:'Thùng',isCarton:true}],
      conversions: [{productId:'product',productBatchId:null,uom:{code:'PALLET',name:'Pallet'},basePerUnit:'48'},
        {productId:'product',productBatchId:null,uom:{code:'CARTON',name:'Thùng'},basePerUnit:'4'}],
    },
  }),
  useCreateTransferMutation: () => [mocks.create, { isLoading: false }],
}));

afterEach(cleanup);
beforeEach(() => {
  mocks.permission = true;
  mocks.loading = false;
  mocks.stale = false;
  mocks.initial = undefined;
  mocks.create.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({ id: 'saved' }) });
});

function setup(path = '/transfers/create') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/transfers/create" element={<TransferCreatePage />} />
        <Route path="/transfers/:id/edit" element={<TransferCreatePage />} />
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
  await selectOption('Sản phẩm', 'SP1, Gạch');
  await selectOption('Lô hàng', 'L1');
  fireEvent.change(screen.getByLabelText('Số lượng yêu cầu (PIECE)'), { target: { value: '160' } });
  await selectOption('Vị trí lấy hàng', 'B-02');
  fireEvent.change(screen.getByRole('textbox', { name: 'Số lượng ô B-02 (PIECE)' }), { target: { value: '40' } });
  expect(screen.getByText('Tổng phân bổ 40 / 160 PIECE, Còn 120 PIECE chưa phân bổ.')).toBeInTheDocument();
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
    lines: [{ productId: 'product', lotId: 'lot', enteredUnit: 'PIECE', enteredQty: '160', sourceLocations: [{ sourceBalanceId: 'balance2', qtyBase: '40' }] }],
  });
});

it('shows bin stock after the lot is selected and validates each quantity and the converted total as it is entered', async () => {
  setup();
  await selectOption('Kho nguồn', 'Kho nguồn');
  await selectOption('Kho đích', 'Kho đích');
  await selectOption('Sản phẩm', 'SP1, Gạch');
  expect(screen.queryByRole('combobox', { name: 'Vị trí lấy hàng' })).not.toBeInTheDocument();
  await selectOption('Lô hàng', 'L1');
  await selectOption('Đơn vị', 'Thùng (CARTON)');
  fireEvent.change(screen.getByLabelText('Số lượng yêu cầu (CARTON)'), { target: { value: '2' } });
  await selectOption('Vị trí lấy hàng', 'A-01');
  fireEvent.click(await screen.findByText('B-02'));
  const first = screen.getByRole('textbox', { name: 'Số lượng ô A-01 (Thùng)' });
  const second = screen.getByRole('textbox', { name: 'Số lượng ô B-02 (Thùng)' });
  const add = screen.getByRole('button', { name: 'Thêm dòng hàng' });
  expect(first).toHaveAccessibleDescription('Khả dụng 1.75 Thùng');
  fireEvent.change(first, { target: { value: '2' } });
  expect(first).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByText('Số lượng vượt tồn khả dụng tại ô này.')).toBeInTheDocument();
  expect(add).toBeDisabled();
  fireEvent.change(first, { target: { value: '0.75' } });
  expect(screen.getByText(/0.75 \/ 2 Thùng, Còn 1.25 Thùng chưa phân bổ/)).toBeInTheDocument();
  fireEvent.change(second, { target: { value: '1.5' } });
  expect(screen.getByText(/2.25 \/ 2 Thùng, Vượt/)).toBeInTheDocument();
  expect(add).toBeDisabled();
  fireEvent.change(second, { target: { value: '1' } });
  expect(screen.getByText(/1.75 \/ 2 Thùng, Còn 0.25 Thùng chưa phân bổ/)).toHaveClass('text-text-main');
  expect(add).toBeEnabled();
  fireEvent.click(add);
  expect(screen.getByRole('textbox', { name: 'Số lượng ô A-01 (Thùng)' })).toHaveValue('0.75');
  expect(screen.getByRole('textbox', { name: 'Số lượng ô B-02 (Thùng)' })).toHaveValue('1');
  fireEvent.change(screen.getByLabelText('Lý do'), { target: { value: 'Bổ sung hàng' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo đơn chuyển kho' }));
  await screen.findByText('Chi tiết đơn đã lưu');
  expect(mocks.create.mock.calls[0][0].lines[0]).toMatchObject({ enteredQty: '2', enteredUnit: 'CARTON', sourceLocations: [
    { sourceBalanceId: 'balance', qtyBase: '3' }, { sourceBalanceId: 'balance2', qtyBase: '4' },
  ] });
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
  await selectOption('Sản phẩm', 'SP1, Gạch');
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

function editRequest(): TransferDetail {
  return {id:'request',documentNo:'TR-1',status:'PENDING_APPROVAL',version:4,createdBy:'me',sourceWarehouseId:'source',destinationWarehouseId:'destination',sourceWarehouseName:'Kho nguồn',destinationWarehouseName:'Kho đích',reason:'Bổ sung hàng',
    lines:[{id:'line',lineNo:1,productId:'product',productName:'Gạch',lotId:'lot',enteredUnit:'CARTON',enteredQty:'2',baseUnit:'PIECE',qtyBase:'8',approvedQtyBase:null}],dispatches:[],receipts:[],tasks:[],internalRequirements:[]};
}
it('edits existing quantities and units in place and sends the original version with the update', async () => {
  mocks.initial = editRequest();setup('/transfers/request/edit');
  expect(screen.getByLabelText('Số lượng Gạch')).toHaveValue('2');
  fireEvent.change(screen.getByLabelText('Số lượng Gạch'),{target:{value:'3'}});
  await selectOption('Đơn vị Gạch','Pallet (PALLET)');
  fireEvent.click(screen.getByRole('button',{name:'Lưu và gửi duyệt lại'}));
  await screen.findByText('Chi tiết đơn đã lưu');
  expect(mocks.create.mock.calls[0][0]).toMatchObject({id:'request',body:{expectedVersion:4,sourceWarehouseId:'source',destinationWarehouseId:'destination',lines:[{productId:'product',lotId:'lot',enteredUnit:'PALLET',enteredQty:'3'}]}});
});

it('reopens an allocated line and persists changes to the selected bins', async () => {
  mocks.initial = editRequest();
  mocks.initial.lines[0].sourceLocations = [{ sourceBalanceId: 'balance2', locationCode: 'B-02', qtyBase: '8' }];
  setup('/transfers/request/edit');
  const quantity = screen.getByRole('textbox', { name: 'Số lượng ô B-02 (Thùng)' });
  expect(quantity).toHaveValue('2');
  fireEvent.change(quantity, { target: { value: '3' } });
  fireEvent.change(screen.getByLabelText('Số lượng Gạch'), { target: { value: '3' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu và gửi duyệt lại' }));
  await screen.findByText('Chi tiết đơn đã lưu');
  expect(mocks.create.mock.calls[0][0].body.lines[0].sourceLocations).toEqual([{ sourceBalanceId: 'balance2', qtyBase: '12' }]);
});
it('preserves invalid row input and blocks saving zero quantity or an approved request', () => {
  mocks.initial = editRequest();setup('/transfers/request/edit');
  fireEvent.change(screen.getByLabelText('Số lượng Gạch'),{target:{value:'0'}});
  fireEvent.click(screen.getByRole('button',{name:'Lưu và gửi duyệt lại'}));
  expect(screen.getByRole('alert')).toHaveTextContent('số lượng lớn hơn 0');
  expect(screen.getByLabelText('Số lượng Gạch')).toHaveValue('0');
  expect(mocks.create).not.toHaveBeenCalled();
  cleanup();mocks.initial.status='APPROVED';setup('/transfers/request/edit');
  expect(screen.getByRole('alert')).toHaveTextContent('không còn được phép cập nhật');
  expect(screen.queryByLabelText('Số lượng Gạch')).not.toBeInTheDocument();
});

it('enters, shows and validates bin quantities in the chosen unit and stores base units', async () => {
  setup();
  await selectOption('Kho nguồn', 'Kho nguồn');
  await selectOption('Kho đích', 'Kho đích');
  await selectOption('Sản phẩm', 'SP1, Gạch');
  await selectOption('Lô hàng', 'L1');
  await selectOption('Vị trí lấy hàng', 'B-02');
  expect(screen.getByRole('textbox', { name: 'Số lượng ô B-02 (PIECE)' })).toHaveAccessibleDescription('Khả dụng 185 PIECE');
  await selectOption('Đơn vị', 'Thùng (CARTON)');
  const cell = screen.getByRole('textbox', { name: 'Số lượng ô B-02 (Thùng)' });
  expect(cell).toHaveAccessibleDescription('Khả dụng 46.25 Thùng');
  fireEvent.change(cell, { target: { value: '10' } });
  expect(cell).toHaveValue('10');
  expect(screen.getByText(/Tổng phân bổ 10 Thùng/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Số lượng yêu cầu (CARTON)'), { target: { value: '10' } });
  fireEvent.click(screen.getByRole('button', { name: 'Thêm dòng hàng' }));
  expect(screen.getByRole('textbox', { name: 'Số lượng ô B-02 (Thùng)' })).toHaveValue('10');
});
