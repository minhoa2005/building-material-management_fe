import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TransferCreatePage } from '@features/transfers/live/TransferCreatePage';
import type { TransferDetail } from '@features/transfers/live/api';

const mocks = vi.hoisted(() => ({ create: vi.fn(), permission: true, loading: false, stale: false, initial: undefined as TransferDetail | undefined, mine: ['source', 'destination'] }));
vi.mock('@shared/hooks', () => ({ getCurrentUser: () => ({ id: 'me' }), useHasPermission: () => mocks.permission }));
vi.mock('@features/transfers/live/api', () => ({
  useLiveTransferQuery: () => ({currentData:mocks.initial}),
  useUpdateTransferMutation: () => [mocks.create, { isLoading: false }],
  useTransferOptionsQuery: (warehouseId?: string) => ({
    data: {
      warehouses: [
        { id: 'source', code: 'K1', name: 'Kho nguồn' },
        { id: 'destination', code: 'K2', name: 'Kho đích' },
        { id: 'other', code: 'K3', name: 'Kho khác' },
      ],
      sourceWarehouseIds: mocks.mine,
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
  mocks.mine = ['source', 'destination'];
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

// 01/12/2026 (user decision): no "Chiều yêu cầu" select; the source lists only the warehouses the user is in charge of,
// and the destination any other warehouse.
it('has no direction select, offers only my warehouses as the source and any other as the destination', async () => {
  mocks.mine = ['source'];
  setup();
  expect(screen.queryByRole('combobox', { name: 'Chiều yêu cầu' })).not.toBeInTheDocument();
  const offered = async (label: string, shown: string) => {
    fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
    await screen.findAllByText(shown);
    const dropdowns = document.querySelectorAll('.ant-select-dropdown');
    return [...dropdowns[dropdowns.length - 1].querySelectorAll('.ant-select-item-option')].map(option => option.getAttribute('title'));
  };
  expect(await offered('Kho nguồn', 'Kho nguồn')).toEqual(['Kho nguồn']);
  await selectOption('Kho nguồn', 'Kho nguồn');
  expect(await offered('Kho đích', 'Kho khác')).toEqual(['Kho đích', 'Kho khác']);
});

it('shows bin stock after the lot is selected and validates each quantity and the converted total as it is entered', async () => {
  setup();
  await selectOption('Kho nguồn', 'Kho nguồn');
  await selectOption('Kho đích', 'Kho đích');
  await selectOption('Sản phẩm', 'SP1, Gạch');
  expect(screen.queryByRole('combobox', { name: 'Vị trí lấy hàng' })).not.toBeInTheDocument();
  await selectOption('Lô hàng', 'L1');
  // 01/12/2026 (user request): no source stock summary table.
  expect(screen.queryByRole('region', { name: 'Tồn kho nguồn' })).not.toBeInTheDocument();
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

function editRequest(): TransferDetail {
  return {id:'request',documentNo:'TR-1',status:'PENDING_APPROVAL',version:4,createdBy:'me',sourceWarehouseId:'source',destinationWarehouseId:'destination',sourceWarehouseName:'Kho nguồn',destinationWarehouseName:'Kho đích',reason:'Bổ sung hàng',
    lines:[{id:'line',lineNo:1,productId:'product',productName:'Gạch',lotId:'lot',enteredUnit:'CARTON',enteredQty:'2',baseUnit:'PIECE',qtyBase:'8',approvedQtyBase:null}],dispatches:[],receipts:[],tasks:[],internalRequirements:[]};
}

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
