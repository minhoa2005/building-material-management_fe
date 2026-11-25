vi.mock('@shared/components/ExcelExportButton', () => ({ ExcelDocumentExportButton: () => null, ExcelExportButton: () => null }));
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useSearchParams } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NativeInventoryPage, NativeBalancePage, NativeLocationEditor, NativeLocationPage, NativeMovementsPage, NativeWarehousesPage, NativeWarehouseDetailPage, NativeWarehouseEditor } from './pages';

const mocks=vi.hoisted(()=>({allowed:true,role:'warehouse',error:undefined as unknown,save:vi.fn(),inventory:vi.fn(),movements:vi.fn(),locations:vi.fn(),inventoryItems:[] as unknown[],balance:undefined as unknown,locationItems:[] as unknown[],locationDetail:undefined as unknown}));
vi.mock('@shared/hooks',()=>({useHasPermission:()=>mocks.allowed,useCurrentRole:()=>mocks.role}));
vi.mock('./api',()=>({
 useWarehouseOptionsQuery:()=>({data:{warehouses:[{id:'wh',code:'K1',name:'Kho thật',clearHeightMm:'3250.00'}],products:[{id:'product',sku:'SKU',name:'Gạch thật'}],batches:[{id:'lot',productId:'product',manufacturerLot:'LOT-01'}],locations:[{id:'loc',warehouseId:'wh',code:'A1',name:'Ô A1'}],operations:['TRANSFER_RECEIPT']}}),
 useWarehouseCatalogueQuery:()=>({error:mocks.error,data:{items:[{id:'wh',code:'K1',name:'Kho thật',address:'',description:'',lengthMm:'10000',widthMm:'8000',clearHeightMm:'3000',isActive:true,updatedAt:'2026-11-12T00:00:00.000Z',locationCount:1,activeLocationCount:1}],total:1}}),
 useWarehouseDetailQuery:()=>({currentData:{id:'wh',name:'Kho thật',updatedAt:'2026-11-18T00:00:00.000Z',layout3d:{zones:[{name:'Khu A',slots:[{id:'slot1',name:'Ô 1',length:2,width:1.25}]}]}},data:{id:'wh',code:'K1',name:'Kho thật',locations:[]},refetch:vi.fn()}),useSaveWarehouseMutation:()=>[mocks.save,{isLoading:false}],
 useNativeLocationsQuery:(query:unknown)=>{mocks.locations(query);return {error:mocks.error,currentData:{items:mocks.locationItems,total:mocks.locationItems.length},refetch:vi.fn()};},
 useNativeLocationQuery:()=>({data:mocks.locationDetail,refetch:vi.fn()}),
 useSaveNativeLocationMutation:()=>[mocks.save,{isLoading:false}],
 useNativeInventoryQuery:(query:unknown)=>{mocks.inventory(query);return {error:mocks.error,currentData:{items:mocks.inventoryItems,total:mocks.inventoryItems.length}};},
 useNativeBalanceQuery:()=>({error:mocks.error,currentData:mocks.balance,refetch:vi.fn()}),
 useNativeMovementsQuery:(query:unknown,options:unknown)=>{mocks.movements(query,options);return {currentData:{items:[],total:0}};},
}));
afterEach(cleanup);
beforeEach(()=>{mocks.allowed=true;mocks.role='warehouse';mocks.error=undefined;mocks.inventoryItems=[];mocks.balance=undefined;mocks.locationItems=[];mocks.locationDetail=undefined;mocks.save.mockReset().mockReturnValue({unwrap:()=>Promise.resolve({id:'saved'})});mocks.inventory.mockClear();mocks.movements.mockClear();mocks.locations.mockClear();});
it('shows API failure without populating a demo location list',()=>{
 mocks.error={data:{message:'Máy chủ chưa sẵn sàng'}};
 render(<MemoryRouter><NativeWarehousesPage/></MemoryRouter>);
 expect(screen.getByRole('alert')).toHaveTextContent('Máy chủ chưa sẵn sàng');
 expect(screen.queryByRole('table')).not.toBeInTheDocument();
});
// Filters use the shared Select (25/11/2026): open the combobox and click the option.
const pick=async(label:string,option:RegExp)=>{fireEvent.mouseDown(screen.getByRole('combobox',{name:label}));const found=await screen.findAllByText(option);fireEvent.click(found[found.length-1]);};
it('sends product, lot and location filters to the inventory API',async()=>{
 render(<MemoryRouter><NativeInventoryPage/></MemoryRouter>);
 await pick('Sản phẩm',/^SKU/);
 await pick('Lô hàng',/^LOT-01$/);
 await pick('Vị trí',/^A1/);
 expect(mocks.inventory.mock.lastCall?.[0]).toMatchObject({productId:'product',batchId:'lot',locationId:'loc',page:1});
});
const stockRow={id:'balance',product:'Gạch thật',sku:'SKU',batch:'LOT-01',warehouse:'Kho thật',location:'A1',unit:'Viên',quality:'GOOD',ownerType:'STORE',physicalQtyBase:'100',availableQtyBase:'72',reservedQtyBase:'8',heldQtyBase:'3',pendingQtyBase:'17',usableQtyBase:'97',custodyQtyBase:'0',transitQtyBase:'0',frozen:false};
it('keeps seven overview columns and opens full quantities on the detail page',()=>{
 mocks.inventoryItems=[stockRow];mocks.balance=stockRow;
 render(<MemoryRouter initialEntries={['/inventory']}><Routes><Route path="/inventory" element={<NativeInventoryPage/>}/><Route path="/inventory/:id" element={<NativeBalancePage/>}/></Routes></MemoryRouter>);
 expect(screen.getAllByRole('columnheader')).toHaveLength(7);
 expect(screen.getByText('100 Viên')).toBeInTheDocument();
 expect(screen.getByText('72 Viên')).toBeInTheDocument();
 expect(screen.queryByText('Đã giữ')).not.toBeInTheDocument();
 expect(screen.queryByText('Bị chặn')).not.toBeInTheDocument();
 expect(mocks.movements).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('link',{name:'Xem chi tiết SKU, LOT-01'}));
 expect(screen.getByRole('heading',{name:'Chi tiết số dư tồn kho'})).toBeInTheDocument();
 expect(screen.getByText('8 Viên')).toBeInTheDocument();
 expect(screen.getByText('3 Viên')).toBeInTheDocument();
 expect(screen.getByText('17 Viên')).toBeInTheDocument();
 expect(mocks.movements.mock.lastCall?.[1]).toEqual({skip:true});
 fireEvent.click(screen.getByRole('button',{name:'Xem lịch sử biến động'}));
 expect(mocks.movements.mock.lastCall).toEqual([{balanceId:'balance',page:1,limit:20},{skip:false}]);
});
it('does not load history before the balance succeeds or without history permission',()=>{
 mocks.error={data:{message:'Không có quyền truy cập'}};
 const view=render(<MemoryRouter><NativeBalancePage/></MemoryRouter>);
 expect(screen.getByRole('alert')).toHaveTextContent('Không có quyền truy cập');
 expect(mocks.movements).not.toHaveBeenCalled();
 view.unmount();mocks.error=undefined;mocks.allowed=false;mocks.balance=stockRow;
 render(<MemoryRouter><NativeBalancePage/></MemoryRouter>);
 expect(screen.queryByRole('button',{name:'Xem lịch sử biến động'})).not.toBeInTheDocument();
 expect(mocks.movements).not.toHaveBeenCalled();
});
it('shows Sales only available stock without empty physical-stock columns or a made-up freeze status',()=>{
 mocks.role='sales';mocks.inventoryItems=[{id:'balance',product:'Gạch thật',sku:'SKU',batch:'LOT-01',warehouse:'Kho thật',location:'A1',unit:'Viên',availableQtyBase:'72'}];mocks.balance=mocks.inventoryItems[0];
 render(<MemoryRouter initialEntries={['/inventory']}><Routes><Route path="/inventory" element={<NativeInventoryPage/>}/><Route path="/inventory/:id" element={<NativeBalancePage/>}/></Routes></MemoryRouter>);
 expect(screen.getAllByRole('columnheader')).toHaveLength(5);
 expect(screen.queryByText('Tồn vật lý')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('link',{name:'Xem chi tiết SKU, LOT-01'}));
 expect(screen.getByText('72 Viên')).toBeInTheDocument();
 expect(screen.queryByText('Tồn vật lý')).not.toBeInTheDocument();
 expect(screen.queryByText('Không khóa')).not.toBeInTheDocument();
});
it('uses server-provided operation choices and validates date range before querying',async()=>{
 render(<MemoryRouter><NativeMovementsPage/></MemoryRouter>);
 await pick('Loại giao dịch',/^Nhận hàng chuyển kho$/);
 expect(mocks.movements.mock.lastCall?.[0]).toMatchObject({operation:'TRANSFER_RECEIPT'});
 fireEvent.change(screen.getByLabelText('Từ ngày'),{target:{value:'2026-11-12'}});
 fireEvent.change(screen.getByLabelText('Đến ngày'),{target:{value:'2026-11-11'}});
 expect(screen.getByRole('alert')).toHaveTextContent('Khoảng ngày không hợp lệ');
});
it('preserves a failed location command and navigates only after its retry succeeds',async()=>{
 mocks.save.mockReturnValueOnce({unwrap:()=>Promise.reject({status:'FETCH_ERROR'})});
 render(<MemoryRouter initialEntries={['/warehouses/locations/create']}><Routes><Route path="/warehouses/locations/create" element={<NativeLocationEditor/>}/><Route path="/warehouses/locations/:id" element={<p>Đã lưu vị trí</p>}/></Routes></MemoryRouter>);
 for(const [label,value]of [['Kho','wh'],['Mã vị trí','A1'],['Tên vị trí','Ô A1'],['Chiều dài sử dụng (m)','2,125'],['Chiều rộng sử dụng (m)','1.234567891']])fireEvent.change(screen.getByLabelText(label),{target:{value}});
 fireEvent.mouseDown(screen.getByRole('combobox',{name:'Ô trên bản vẽ kho (bản nháp)'}));
 fireEvent.click(await screen.findByText('Khu A / Ô 1'));
 const height=screen.getByRole('textbox',{name:/Chiều cao thông thủy \(m\)/});
 expect(height).toHaveValue('3.25');
 expect(height).toHaveAttribute('readonly');
 const pickable=screen.getByRole('checkbox',{name:'Cho phép lấy hàng'});
 fireEvent.click(pickable);
 expect(pickable).toBeChecked();
 fireEvent.change(screen.getByRole('combobox',{name:'Loại vị trí'}),{target:{value:'STAGING'}});
 expect(pickable).toBeDisabled();
 expect(pickable).not.toBeChecked();
 fireEvent.change(screen.getByRole('combobox',{name:'Loại vị trí'}),{target:{value:'STORAGE'}});
 expect(pickable).toBeEnabled();
 fireEvent.click(pickable);
 fireEvent.click(screen.getByRole('button',{name:'Lưu vị trí'}));
 fireEvent.click(await screen.findByRole('button',{name:'Kiểm tra / thử lại'}));
 await waitFor(()=>expect(screen.getByText('Đã lưu vị trí')).toBeInTheDocument());
 expect(mocks.save.mock.calls[1][0]).toEqual(mocks.save.mock.calls[0][0]);
 expect(mocks.save.mock.calls[0][0].body).toMatchObject({layoutBinding:{slotIds:['slot1'],expectedUpdatedAt:'2026-11-18T00:00:00.000Z'},isPickable:true,usableLengthMm:'2125',usableWidthMm:'1234.567891'});
});
it('accepts warehouse dimensions in metres and sends the existing millimetre fields',async()=>{
 render(<MemoryRouter initialEntries={['/warehouses/create']}><Routes><Route path="/warehouses/create" element={<NativeWarehouseEditor/>}/><Route path="/warehouses" element={<p>Đã lưu kho</p>}/></Routes></MemoryRouter>);
 for(const [label,value]of [['Mã kho','K2'],['Tên kho','Kho 2'],['Chiều dài (m)','12,5'],['Chiều rộng (m)','8'],['Chiều cao thông thủy (m)','3.125']])fireEvent.change(screen.getByLabelText(label),{target:{value}});
 fireEvent.click(screen.getByRole('button',{name:'Lưu kho'}));
 expect(await screen.findByText('Đã lưu kho')).toBeInTheDocument();
 expect(mocks.save.mock.calls[0][0].body).toMatchObject({lengthMm:'12500',widthMm:'8000',clearHeightMm:'3125'});
});
it('does not expose the location form without its create permission',()=>{
 mocks.allowed=false;render(<MemoryRouter><NativeLocationEditor/></MemoryRouter>);
 expect(screen.getByRole('alert')).toHaveTextContent('không có quyền');
 expect(screen.queryByRole('button',{name:'Lưu vị trí'})).not.toBeInTheDocument();
});
it('opens one warehouse without loading all locations on the catalogue',async()=>{
 render(<MemoryRouter initialEntries={['/warehouses']}><Routes><Route path="/warehouses" element={<NativeWarehousesPage/>}/><Route path="/warehouses/:id" element={<NativeWarehouseDetailPage/>}/></Routes></MemoryRouter>);
 expect(mocks.locations).not.toHaveBeenCalled();
 expect(screen.queryByRole('table')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Xem chi tiết Kho thật'}));
 expect(screen.getByRole('heading',{name:'Vị trí lưu trữ trong Kho thật'})).toBeInTheDocument();
 expect(mocks.locations.mock.lastCall?.[0]).toMatchObject({warehouseId:'wh',page:1});
 fireEvent.change(screen.getByLabelText('Tìm vị trí trong kho'),{target:{value:'A1'}});
 await waitFor(()=>expect(mocks.locations.mock.lastCall?.[0]).toMatchObject({warehouseId:'wh',q:'A1',page:1}));
});
it('toggles storage location status from warehouse detail locations table',async()=>{
 mocks.locationItems=[{id:'loc1',warehouseId:'wh',warehouse:'Kho thật',code:'A1',name:'Ô A1',areaCode:'A',locationType:'STORAGE',isPickable:true,isActive:true,version:2,usableLengthMm:'2000',usableWidthMm:'2000'}];
 render(<MemoryRouter initialEntries={['/warehouses/wh']}><Routes><Route path="/warehouses/:id" element={<NativeWarehouseDetailPage/>}/></Routes></MemoryRouter>);
 const headers=screen.getAllByRole('columnheader').map(cell=>cell.textContent);
 expect(headers).not.toContain('Mã vị trí');expect(headers).not.toContain('Ô bản nháp');expect(headers).toContain('Tên vị trí');
 fireEvent.click(screen.getByRole('button',{name:'Ngừng hoạt động'}));
 await waitFor(()=>expect(mocks.save).toHaveBeenCalledWith({id:'loc1',body:expect.objectContaining({isActive:false,expectedVersion:2})}));
});
function SelectedDesignSlot() {
 const [params]=useSearchParams();
 return <p>{`Thiết kế ${params.get('view')} · ${params.get('slotId')}`}</p>;
}
it('shows unlinked draft slots in warehouse detail with actions to link both ways',()=>{
 render(<MemoryRouter initialEntries={['/warehouses/wh']}><Routes><Route path="/warehouses/:id" element={<NativeWarehouseDetailPage/>}/></Routes></MemoryRouter>);
 expect(screen.getByRole('heading',{name:'Ô bản nháp chưa gán vị trí'})).toBeVisible();
 expect(screen.getByRole('link',{name:'Gán vị trí đã có'})).toHaveAttribute('href','/warehouses/wh/design?slotId=slot1');
 expect(screen.getByRole('link',{name:'Tạo vị trí mới và gán'})).toHaveAttribute('href','/warehouses/locations/create?warehouseId=wh&slotId=slot1');
});
it('creates the catalogue location with its draft slot and returns to the same drawing view',async()=>{
 render(<MemoryRouter initialEntries={['/warehouses/locations/create?warehouseId=wh&slotId=slot1&view=split']}><Routes>
  <Route path="/warehouses/locations/create" element={<NativeLocationEditor/>}/>
  <Route path="/warehouses/:id/design" element={<SelectedDesignSlot/>}/>
 </Routes></MemoryRouter>);
 expect(screen.getByLabelText('Ô sẽ được gán')).toHaveValue('Khu A / Ô 1');
 expect(screen.getByLabelText('Tên vị trí')).toHaveValue('Ô 1');
 fireEvent.change(screen.getByLabelText('Mã vị trí'),{target:{value:'A1'}});
 fireEvent.click(screen.getByRole('button',{name:'Lưu vị trí'}));
 expect(await screen.findByText('Thiết kế split · slot1')).toBeInTheDocument();
 expect(mocks.save).toHaveBeenCalledWith({id:undefined,body:expect.objectContaining({
  warehouseId:'wh',code:'A1',name:'Ô 1',usableLengthMm:'2000',usableWidthMm:'1250',
  layoutBinding:{slotIds:['slot1'],expectedUpdatedAt:'2026-11-18T00:00:00.000Z'},
 })});
});
it('toggles storage location status from location detail page',async()=>{
 mocks.locationDetail={id:'loc1',warehouseId:'wh',warehouse:{id:'wh',code:'K1',name:'Kho thật',isActive:true},code:'A1',name:'Ô A1',areaCode:'A',locationType:'STORAGE',isPickable:true,isActive:false,version:3,usableLengthMm:'2000',usableWidthMm:'2000',locked:false,openTaskCount:0,capacity:null,stock:[]};
 render(<MemoryRouter initialEntries={['/warehouses/locations/loc1']}><Routes><Route path="/warehouses/locations/:id" element={<NativeLocationPage/>}/></Routes></MemoryRouter>);
 fireEvent.click(screen.getByRole('button',{name:'Kích hoạt'}));
 await waitFor(()=>expect(mocks.save).toHaveBeenCalledWith({id:'loc1',body:expect.objectContaining({isActive:true,expectedVersion:3})}));
});
