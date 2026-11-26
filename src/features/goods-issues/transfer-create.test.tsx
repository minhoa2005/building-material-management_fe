import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GoodsIssueCreatePage } from './GoodsIssueCreatePage';

const mocks=vi.hoisted(()=>({permissions:['goods_issue:create','stock_transfer:dispatch'],status:'APPROVED',planned:'none',dispatch:vi.fn(),requirement:vi.fn(),options:vi.fn(),catalogue:vi.fn()}));
vi.mock('@shared/hooks',()=>({useHasPermission:(permission:string)=>mocks.permissions.includes(permission),useDebounce:(value:string)=>value}));
vi.mock('./api',()=>({useGoodsIssueOptionsQuery:(...args:unknown[])=>{mocks.catalogue(...args);return {currentData:{salesOnly:false}};},useCreateGoodsIssueMutation:()=>[vi.fn(),{}]}));
vi.mock('@features/return-workflows/api',()=>({useWorkflowListQuery:()=>({}),useWorkflowDetailQuery:()=>({}),useWorkflowOptionsQuery:()=>({})}));
vi.mock('@features/transfers/live/api',()=>({
  useLiveTransfersQuery:()=>({currentData:{items:[{id:'request',documentNo:'YCĐC-1'}],total:1}}),
  useLiveTransferQuery:()=>({currentData:{id:'request',documentNo:'YCĐC-1',version:5,status:mocks.status,sourceWarehouseId:'src',sourceWarehouseName:'Kho nguồn',destinationWarehouseName:'Kho đích',
    lines:[{id:'line',productId:'product',productName:'Gạch',qtyBase:'12',approvedQtyBase:'12',baseUnit:'Viên',...(mocks.planned !== 'none' && {lotId:'batch',sourceLocations:[
      {sourceBalanceId:'balance2',locationCode:'B-02',qtyBase:'6'},{sourceBalanceId:'balance3',locationCode:'C-03',qtyBase:mocks.planned === 'partial' ? '2' : '6'},
    ]})}],lineProgress:[{lineId:'line',dispatchedQtyBase:'4'}],
    dispatches:mocks.planned !== 'none' ? [{status:'POSTED',lines:[{requestLineId:'line',sourceBalanceId:'balance2',qtyBase:'4'}]}] : []}}),
  useTransferOptionsQuery:(...args:unknown[])=>{mocks.options(...args);return {currentData:{
    products:[{id:'product',baseUnit:'Viên'}],batches:[{id:'batch',productId:'product',manufacturerLot:'LOT-01',piecesPerCarton:4}],
    locations:[{id:'storage',code:'A-01',locationType:'STORAGE'},{id:'storage2',code:'B-02',locationType:'STORAGE'},{id:'storage3',code:'C-03',locationType:'STORAGE'},{id:'stage',locationType:'STAGING',isActive:true}],
    holdingPoints:[{id:'point',locationId:'storage'},{id:'point2',locationId:'storage2'},{id:'point3',locationId:'storage3'}],
    balances:[{id:'balance',batchId:'batch',holdingPointId:'point',qualityStatus:'GOOD',ownerType:'STORE',quantityBase:'8',availableQtyBase:'8'},
      {id:'balance2',batchId:'batch',holdingPointId:'point2',qualityStatus:'GOOD',ownerType:'STORE',quantityBase:'8',availableQtyBase:'8'},
      {id:'balance3',batchId:'batch',holdingPointId:'point3',qualityStatus:'GOOD',ownerType:'STORE',quantityBase:'8',availableQtyBase:'8'}],
  }};},
  useCreateDispatchMutation:()=>[mocks.dispatch,{isLoading:false}],
  useCreateRequirementMutation:()=>[mocks.requirement.mockReturnValue({unwrap:()=>Promise.resolve()}),{isLoading:false}],
}));
beforeEach(()=>{mocks.permissions=['goods_issue:create','stock_transfer:dispatch'];mocks.status='APPROVED';mocks.planned='none';mocks.options.mockClear();mocks.catalogue.mockClear();mocks.dispatch.mockReset().mockReturnValue({unwrap:()=>Promise.resolve({id:'dispatch'})});});
afterEach(cleanup);
function setup(url='/goods-issues/create?reason=TRANSFER&transferId=request') {
  render(<MemoryRouter initialEntries={[url]}><Routes><Route path="/goods-issues/create" element={<GoodsIssueCreatePage />} /><Route path="/transfers/request" element={<p>Đơn chuyển chứa phiếu xuất</p>} /></Routes></MemoryRouter>);
}
it('preselects the approved request, converts cartons and returns to its child dispatch list',async()=>{
  setup();expect(screen.getByText('Xuất theo YCĐC-1')).toBeInTheDocument();
  expect(mocks.catalogue).toHaveBeenCalledWith({}, {skip:true});
  fireEvent.change(screen.getByLabelText('Lượng xuất Gạch - số Thùng'),{target:{value:'2'}});
  fireEvent.click(screen.getByRole('button',{name:'Tạo phiếu xuất điều chuyển'}));
  await screen.findByText('Đơn chuyển chứa phiếu xuất');
  expect(mocks.dispatch.mock.calls[0][0]).toMatchObject({id:'request',body:{expectedVersion:5,lines:[{requestLineId:'line',sourceBalanceId:'balance',stagingLocationId:'stage',qtyBase:'8'}]}});
});
it('freezes reason and source when the result is uncertain and retries the original command',async()=>{
  mocks.dispatch.mockReturnValueOnce({unwrap:()=>Promise.reject({status:'FETCH_ERROR'})});setup();
  fireEvent.change(screen.getByLabelText('Lượng xuất Gạch - số Thùng'),{target:{value:'1'}});
  fireEvent.click(screen.getByRole('button',{name:'Tạo phiếu xuất điều chuyển'}));
  await screen.findByRole('button',{name:'Kiểm tra / thử lại'});
  expect(screen.getByRole('combobox',{name:'Lý do xuất'})).toBeDisabled();
  expect(screen.getByRole('combobox',{name:'Chứng từ nguồn'})).toBeDisabled();
  expect(screen.getByLabelText('Lượng xuất Gạch - số Thùng')).toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:'Kiểm tra / thử lại'}));await screen.findByText('Đơn chuyển chứa phiếu xuất');
  expect(mocks.dispatch.mock.calls[1][0]).toEqual(mocks.dispatch.mock.calls[0][0]);
});

it('dispatches only from allocated bins and subtracts the quantity from earlier dispatches', async () => {
  mocks.planned = 'full';
  setup();
  expect(screen.getByText('B-02, 6 Viên')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Lượng xuất Gạch - số Thùng'), { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo phiếu xuất điều chuyển' }));
  await screen.findByText('Đơn chuyển chứa phiếu xuất');
  expect(mocks.dispatch.mock.calls[0][0].body.lines).toEqual([
    { requestLineId: 'line', sourceBalanceId: 'balance2', stagingLocationId: 'stage', qtyBase: '2' },
    { requestLineId: 'line', sourceBalanceId: 'balance3', stagingLocationId: 'stage', qtyBase: '6' },
  ]);
});

it('fills the unallocated part from other available bins after using the plan', async () => {
  mocks.planned = 'partial';
  setup();
  fireEvent.change(screen.getByLabelText('Lượng xuất Gạch - số Thùng'), { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo phiếu xuất điều chuyển' }));
  await screen.findByText('Đơn chuyển chứa phiếu xuất');
  expect(mocks.dispatch.mock.calls[0][0].body.lines).toEqual([
    { requestLineId: 'line', sourceBalanceId: 'balance2', stagingLocationId: 'stage', qtyBase: '2' },
    { requestLineId: 'line', sourceBalanceId: 'balance3', stagingLocationId: 'stage', qtyBase: '2' },
    { requestLineId: 'line', sourceBalanceId: 'balance', stagingLocationId: 'stage', qtyBase: '4' },
  ]);
});
it('uses the existing transfer permission for transfer-only accounts and rejects unapproved sources',()=>{
  mocks.permissions=['stock_transfer:dispatch'];mocks.status='PENDING_APPROVAL';setup();
  expect(screen.getByRole('alert')).toHaveTextContent('đã được duyệt');
  expect(screen.queryByRole('option', { name: 'Xuất bán' })).not.toBeInTheDocument();
  expect(mocks.options).toHaveBeenCalledWith('src',{skip:true});
  expect(mocks.dispatch).not.toHaveBeenCalled();
});
it('cannot force the transfer form using URL parameters without dispatch permission',()=>{
  mocks.permissions=['goods_issue:create'];setup();
  expect(screen.getByRole('textbox', { name: 'Nội dung lý do xuất khác' })).toBeInTheDocument();
  expect(screen.queryByRole('button',{name:'Tạo phiếu xuất điều chuyển'})).not.toBeInTheDocument();
});
it('denies the create page when neither creation permission is present',()=>{
  mocks.permissions=[];setup();
  expect(screen.getByRole('alert')).toHaveTextContent('không có quyền');
  expect(mocks.dispatch).not.toHaveBeenCalled();
});

it('sends the typed picker name with the pick task', async () => {
  mocks.requirement.mockClear();
  mocks.dispatch.mockReturnValue({ unwrap: () => Promise.resolve({ id: 'draft', version: 1 }) });
  setup();
  fireEvent.change(screen.getByLabelText('Lượng xuất Gạch - số Thùng'), { target: { value: '2' } });
  fireEvent.change(screen.getByLabelText('Người lấy hàng và bàn giao'), { target: { value: '  Nguyễn Văn An ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo phiếu xuất điều chuyển' }));
  await screen.findByText('Đơn chuyển chứa phiếu xuất');
  expect(mocks.requirement.mock.calls[0][0]).toMatchObject({ id: 'draft', body: { expectedVersion: 1, pickerName: 'Nguyễn Văn An' } });
  expect(mocks.requirement.mock.calls[0][0].body).not.toHaveProperty('assigneeId');
});
