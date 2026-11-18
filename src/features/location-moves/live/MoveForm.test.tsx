import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MoveForm } from './MoveForm';
import { presentMove } from './presentation';

const mocks = vi.hoisted(() => ({ create: vi.fn(), edit:vi.fn(), loading: false, qty:'8', packaging: undefined as {sealedCartons:string;openQtyBase:string;looseQtyBase:string}|undefined }));
vi.mock('./api', () => ({
  useGetLocationMoveOptionsQuery: (warehouseId?: string) => {
    const data = {
      warehouses: [{ id: 'wh', code: 'K1', name: 'Kho 1' }],
      locations: [
        { id: 'src', code: 'A' },
        { id: 'dst', code: 'B' },
      ],
      balances: ['one', 'two'].map((id, i) => ({
        id,
        version: 2,
        locationId: 'src',
        locationCode: 'A',
        productName: i ? 'Gạch trắng' : 'Gạch xanh',
        productSku: i ? 'SP02' : 'SP01',
        manufacturerLot: 'L1',
        qtyBase: mocks.qty,
        baseUnit: 'Viên',
        piecesPerCarton: '4',
        sealedOnly: true,
        qualityCode: 'GOOD',
        ownerType: 'STORE',
        packaging: mocks.packaging,
        units: [
          { unit: 'Viên', basePerUnit: '1', isCarton: false },
          { unit: 'BOX', basePerUnit: '4', isCarton: true },
        ],
      })),
    };
    if (warehouseId && mocks.loading) return { isFetching: true };
    return { data, currentData: data };
  },
  useCreateLiveLocationMoveMutation: () => [mocks.create, { isLoading: false }],
  useEditLiveLocationMoveMutation: () => [mocks.edit, { isLoading: false }],
}));

afterEach(cleanup);
beforeEach(() => {
  mocks.loading = false;
  mocks.packaging = undefined;
  mocks.qty = '8';
  mocks.edit.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({ id: 'edited' }) });
  mocks.create.mockReset().mockReturnValue({ unwrap: () => Promise.resolve({ id: 'new' }) });
});

it('selects the available receipt balance once after the options load', async () => {
  mocks.loading = true;
  const done = vi.fn();
  const form = <MoveForm
    onDone={done}
    onClose={vi.fn()}
    prefill={{ warehouseId: 'wh', fromLocationId: 'src', balanceIds: ['one', 'missing'], reason: 'Cất hàng phiếu GR-1' }}
  />;
  const view = render(form);
  expect(screen.queryByLabelText('Chọn SP01 L1')).not.toBeInTheDocument();
  mocks.loading = false;
  view.rerender(<MoveForm {...form.props} />);
  expect(screen.getByLabelText('Lý do chuyển')).toHaveValue('Cất hàng phiếu GR-1');
  expect(screen.getByLabelText('Chọn SP01 L1')).toBeChecked();
  expect(screen.getByLabelText('Chọn SP02 L1')).not.toBeChecked();
  await selectOption('Vị trí đích', 'B');
  fireEvent.click(screen.getByRole('button', { name: 'Lưu lệnh chuyển' }));
  await waitFor(() => expect(done).toHaveBeenCalledWith('new'));
  expect(mocks.create.mock.calls[0][0]).toMatchObject({
    warehouseId: 'wh',
    lines: [{ sourceBalanceId: 'one', toLocationId: 'dst', enteredUnit: 'BOX', enteredQty: '2' }],
  });
  fireEvent.click(screen.getByLabelText('Chọn SP01 L1'));
  view.rerender(<MoveForm {...form.props} />);
  expect(screen.getByLabelText('Chọn SP01 L1')).not.toBeChecked();
});

async function selectOption(label: string, optionText: string) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  const matches = await screen.findAllByText(optionText);
  fireEvent.click(matches[matches.length - 1]);
}

async function setup() {
  const done = vi.fn();
  render(<MoveForm onDone={done} onClose={vi.fn()} />);
  await selectOption('Kho', 'Kho 1');
  await selectOption('Vị trí nguồn', 'A');
  await selectOption('Vị trí đích', 'B');
  fireEvent.change(screen.getByLabelText('Lý do chuyển'), { target: { value: 'Sắp xếp kho' } });
  return done;
}

it('shows source packaging quantities without adding another column or changing command quantities',async()=>{
 mocks.packaging={sealedCartons:'1',openQtyBase:'3',looseQtyBase:'1'};
 const done=await setup();
 expect(screen.getAllByText('Thùng nguyên:')).toHaveLength(2);
 expect(screen.getAllByText('1 thùng')).toHaveLength(2);
 expect(screen.getAllByText('Trong thùng mở:')).toHaveLength(2);
 expect(screen.getAllByText('3 Viên')).toHaveLength(2);
 expect(screen.getAllByText('Hàng rời:')).toHaveLength(2);
 expect(screen.getAllByRole('columnheader')).toHaveLength(7);
 fireEvent.click(screen.getByLabelText('Chọn SP01 L1'));
 fireEvent.change(screen.getByLabelText('Số lượng one'),{target:{value:'1'}});
 fireEvent.click(screen.getByRole('button',{name:'Lưu lệnh chuyển'}));
 await waitFor(()=>expect(done).toHaveBeenCalledWith('new'));
 expect(mocks.create.mock.calls[0][0].lines).toEqual([{sourceBalanceId:'one',sourceBalanceVersion:2,toLocationId:'dst',enteredUnit:'BOX',enteredQty:'1'}]);
});

it('labels missing packaging without guessing its breakdown',async()=>{
 await setup();
 expect(screen.getAllByText('Chưa đủ dữ liệu đóng gói')).toHaveLength(2);
 expect(screen.queryByText('0 thùng')).not.toBeInTheDocument();
});

it('creates 10 sealed cartons plus 1 existing loose piece as separately tracked packaging parts',async()=>{
 mocks.qty='62';mocks.packaging={sealedCartons:'15',openQtyBase:'0',looseQtyBase:'2'};
 const done=await setup();fireEvent.click(screen.getByLabelText('Chọn SP01 L1'));
 await selectOption('Đơn vị one','Thùng nguyên + viên rời');
 fireEvent.change(screen.getByLabelText('Thùng nguyên one'),{target:{value:'10'}});
 fireEvent.change(screen.getByLabelText('Viên rời one'),{target:{value:'1'}});
 expect(screen.getByText('Tổng: 41 Viên')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Lưu lệnh chuyển'}));
 await waitFor(()=>expect(done).toHaveBeenCalledWith('new'));
 expect(mocks.create.mock.calls[0][0].lines).toEqual([
  {sourceBalanceId:'one',sourceBalanceVersion:2,toLocationId:'dst',enteredUnit:'Viên',enteredQty:'40',packagingState:'SEALED'},
  {sourceBalanceId:'one',sourceBalanceVersion:2,toLocationId:'dst',enteredUnit:'Viên',enteredQty:'1',packagingState:'LOOSE'},
 ]);
});

it('does not substitute sealed cartons for missing loose pieces or exceed the sealed count',async()=>{
 mocks.qty='62';mocks.packaging={sealedCartons:'15',openQtyBase:'0',looseQtyBase:'2'};
 await setup();fireEvent.click(screen.getByLabelText('Chọn SP01 L1'));await selectOption('Đơn vị one','Thùng nguyên + viên rời');
 fireEvent.change(screen.getByLabelText('Thùng nguyên one'),{target:{value:'10'}});
 fireEvent.change(screen.getByLabelText('Viên rời one'),{target:{value:'3'}});
 fireEvent.click(screen.getByRole('button',{name:'Lưu lệnh chuyển'}));await screen.findByText(/vượt hàng rời/);
 fireEvent.change(screen.getByLabelText('Viên rời one'),{target:{value:'1'}});
 fireEvent.change(screen.getByLabelText('Thùng nguyên one'),{target:{value:'16'}});
 fireEvent.click(screen.getByRole('button',{name:'Lưu lệnh chuyển'}));await screen.findByText(/vượt số thùng nguyên/);
 expect(mocks.create).not.toHaveBeenCalled();
});

it('allows a loose-only optional selection and never submits a zero carton line',async()=>{
 mocks.qty='62';mocks.packaging={sealedCartons:'15',openQtyBase:'0',looseQtyBase:'2'};
 await setup();fireEvent.click(screen.getByLabelText('Chọn SP01 L1'));await selectOption('Đơn vị one','Thùng nguyên + viên rời');
 fireEvent.change(screen.getByLabelText('Thùng nguyên one'),{target:{value:'0'}});
 fireEvent.change(screen.getByLabelText('Viên rời one'),{target:{value:'1'}});
 fireEvent.click(screen.getByRole('button',{name:'Lưu lệnh chuyển'}));
 await waitFor(()=>expect(mocks.create).toHaveBeenCalled());
 expect(mocks.create.mock.calls[0][0].lines).toHaveLength(1);
 expect(mocks.create.mock.calls[0][0].lines[0]).toMatchObject({packagingState:'LOOSE',enteredQty:'1'});
});

it('reopens mixed plan parts as one editable row and preserves their packaging intent', async () => {
 mocks.qty='62';mocks.packaging={sealedCartons:'15',openQtyBase:'0',looseQtyBase:'2'};
 const initial=presentMove({id:'doc',_id:'doc',documentNo:'LCV-1',workflowStatus:'OPEN',version:3,createdBy:'me',createdAt:'2026-11-18',header:{warehouseId:'wh',reason:'Move mixed'},items:[
  { _id:'sealed',lineNo:1,productNameSnapshot:'Gạch xanh',lotId:'lot',qtyBase:'40',enteredUnit:'Viên',enteredQty:'40',packagingSnapshot:{baseUnitsPerPackage:'4'},details:{sourceBalanceId:'one',sourceBalanceVersion:2,fromLocationId:'src',toLocationId:'dst',packagingState:'SEALED'} },
  { _id:'loose',lineNo:2,productNameSnapshot:'Gạch xanh',lotId:'lot',qtyBase:'1',enteredUnit:'Viên',enteredQty:'1',details:{sourceBalanceId:'one',sourceBalanceVersion:2,fromLocationId:'src',toLocationId:'dst',packagingState:'LOOSE'} },
 ]});
 const done=vi.fn();render(<MoveForm initial={initial} onDone={done} onClose={vi.fn()}/>);
 expect(screen.getByLabelText('Thùng nguyên one')).toHaveValue('10');
 expect(screen.getByLabelText('Viên rời one')).toHaveValue('1');
 fireEvent.click(screen.getByRole('button',{name:'Lưu lệnh chuyển'}));
 await waitFor(()=>expect(done).toHaveBeenCalledWith('edited'));
 expect(mocks.edit.mock.calls[0][0].body).toMatchObject({expectedVersion:3,lines:[{packagingState:'SEALED',enteredQty:'40'},{packagingState:'LOOSE',enteredQty:'1'}]});
});

it('searches within the source and moves all rows even after filtering', async () => {
  const done = await setup();
  fireEvent.change(screen.getByLabelText('Tìm hàng theo tên hoặc mã'), { target: { value: 'SP01' } });
  expect(screen.queryByText('SP02')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Chuyển toàn bộ vị trí nguồn/ }));
  expect(screen.getByText('SP02')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Lưu lệnh chuyển' }));
  await waitFor(() => expect(done).toHaveBeenCalledWith('new'));
  expect(mocks.create.mock.calls[0][0].lines).toEqual(
    ['one', 'two'].map((sourceBalanceId) => ({
      sourceBalanceId,
      sourceBalanceVersion: 2,
      toLocationId: 'dst',
      enteredUnit: 'BOX',
      enteredQty: '2',
    })),
  );
});

it('rejects breaking a sealed carton and refuses decimal input', async () => {
  await setup();
  fireEvent.click(screen.getByLabelText('Chọn SP01 L1'));
  await selectOption('Đơn vị one', 'Viên');
  fireEvent.change(screen.getByLabelText('Số lượng one'), { target: { value: '1.5' } });
  expect((screen.getByLabelText('Số lượng one') as HTMLInputElement).value).toBe('');
  fireEvent.change(screen.getByLabelText('Số lượng one'), { target: { value: '1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu lệnh chuyển' }));
  await screen.findByText(/chỉ chuyển nguyên thùng/);
  expect(mocks.create).not.toHaveBeenCalled();
});

it('edits using source location ID even when the screen displays its code and name', () => {
  const initial = presentMove({
    id: 'doc',
    _id: 'doc',
    documentNo: 'LCV-1',
    workflowStatus: 'OPEN',
    version: 1,
    createdBy: 'user',
    createdAt: '2026-11-11',
    warehouse: { id: 'wh', code: 'K1', name: 'Kho 1' },
    header: { warehouseId: 'wh', reason: 'move' },
    items: [
      {
        _id: 'line',
        lineNo: 1,
        productNameSnapshot: 'Gạch xanh',
        lotId: 'lot',
        fromLocation: { id: 'src', code: 'SOURCE-CODE', name: 'Ô nguồn' },
        toLocation: { id: 'dst', code: 'DEST-CODE', name: 'Ô đích' },
        enteredUnit: 'BOX',
        enteredQty: '2',
        qtyBase: '8',
        details: { sourceBalanceId: 'one', sourceBalanceVersion: 2, fromLocationId: 'src', toLocationId: 'dst' },
      },
    ],
  });
  render(<MoveForm initial={initial} onDone={vi.fn()} onClose={vi.fn()} />);
  expect(screen.getByText('A')).toBeTruthy();
  expect(screen.getByText('B')).toBeTruthy();
  expect(screen.getByText('SP01')).toBeTruthy();
});

it('shows specific missing-field error messages in order when submitting incomplete data', async () => {
  render(<MoveForm onDone={vi.fn()} onClose={vi.fn()} />);

  const submitBtn = screen.getByRole('button', { name: 'Lưu lệnh chuyển' });

  fireEvent.click(submitBtn);
  await screen.findByText('Vui lòng chọn kho.');

  await selectOption('Kho', 'Kho 1');
  fireEvent.click(submitBtn);
  await screen.findByText('Vui lòng chọn vị trí nguồn.');

  await selectOption('Vị trí nguồn', 'A');
  fireEvent.click(submitBtn);
  await screen.findByText('Vui lòng chọn vị trí đích.');

  await selectOption('Vị trí đích', 'B');
  fireEvent.click(submitBtn);
  await screen.findByText('Vui lòng chọn ít nhất 1 dòng hàng cần chuyển.');

  fireEvent.click(screen.getByLabelText('Chọn SP01 L1'));
  fireEvent.click(submitBtn);
  await screen.findByText('Vui lòng nhập lý do chuyển.');

  fireEvent.change(screen.getByLabelText('Lý do chuyển'), { target: { value: 'Sắp xếp kho' } });
  await selectOption('Đơn vị one', 'Viên');
  fireEvent.click(submitBtn);
  await screen.findByText('Vui lòng nhập số lượng chuyển cho mã hàng SP01.');

  expect(mocks.create).not.toHaveBeenCalled();
});
