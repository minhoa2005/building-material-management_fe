import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GoodsIssueCreatePage } from '@features/goods-issues/GoodsIssueCreatePage';

const mocks=vi.hoisted(()=>({permissions:['goods_issue:create','stock_transfer:dispatch'],status:'APPROVED',planned:'none',dispatch:vi.fn(),requirement:vi.fn(),options:vi.fn(),catalogue:vi.fn()}));
vi.mock('@shared/hooks',()=>({useHasPermission:(permission:string)=>mocks.permissions.includes(permission),useDebounce:(value:string)=>value}));
vi.mock('@features/goods-issues/api',()=>({useGoodsIssueOptionsQuery:(...args:unknown[])=>{mocks.catalogue(...args);return {currentData:{salesOnly:false}};},useCreateGoodsIssueMutation:()=>[vi.fn(),{}]}));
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

it('takes the quantity typed for each planned location, in cartons, with the 5th column holding the locations', async () => {
  mocks.planned = 'full';
  setup();
  expect(screen.getAllByRole('columnheader').map(cell => cell.textContent)).toEqual(['Sản phẩm', 'Được duyệt', 'Đã xuất', 'Lô xuất', 'Vị trí lấy hàng', 'Số lượng đợt này']);
  expect(screen.getByText('B-02, 1 Thùng 2 Viên')).toBeInTheDocument();
  expect(screen.getByText('LOT-01')).toBeInTheDocument();
  expect(screen.queryByLabelText(/Lượng xuất Gạch tại B-02 - số Viên lẻ/)).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Lượng xuất Gạch tại B-02 - số Thùng'), { target: { value: '1' } });
  fireEvent.change(screen.getByLabelText('Lượng xuất Gạch tại C-03 - số Thùng'), { target: { value: '1' } });
  expect(screen.getByText('2 Thùng')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Tạo phiếu xuất điều chuyển' }));
  await screen.findByText('Đơn chuyển chứa phiếu xuất');
  expect(mocks.dispatch.mock.calls[0][0].body.lines).toEqual([
    { requestLineId: 'line', sourceBalanceId: 'balance2', stagingLocationId: 'stage', qtyBase: '4' },
    { requestLineId: 'line', sourceBalanceId: 'balance3', stagingLocationId: 'stage', qtyBase: '4' },
  ]);
});

it('refuses a location quantity above what that location still holds', async () => {
  mocks.planned = 'partial';
  setup();
  fireEvent.change(screen.getByLabelText('Lượng xuất Gạch tại C-03 - số Thùng'), { target: { value: '3' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tạo phiếu xuất điều chuyển' }));
  expect(await screen.findByText(/C-03 chỉ còn 8 Viên khả dụng|chỉ còn 8 đơn vị được phép xuất/)).toBeInTheDocument();
  expect(mocks.dispatch).not.toHaveBeenCalled();
});

