import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NativeInventoryPage, NativeLocationEditor, NativeMovementsPage, NativeWarehousesPage } from './pages';

const mocks=vi.hoisted(()=>({allowed:true,error:undefined as unknown,save:vi.fn(),inventory:vi.fn(),movements:vi.fn()}));
vi.mock('@shared/hooks',()=>({useHasPermission:()=>mocks.allowed}));
vi.mock('./api',()=>({
 useWarehouseOptionsQuery:()=>({data:{warehouses:[{id:'wh',code:'K1',name:'Kho thật'}],products:[{id:'product',sku:'SKU',name:'Gạch thật'}],batches:[{id:'lot',productId:'product',manufacturerLot:'LOT-01'}],locations:[{id:'loc',warehouseId:'wh',code:'A1',name:'Ô A1'}],operations:['TRANSFER_RECEIPT']}}),
 useWarehouseCatalogueQuery:()=>({data:{items:[{id:'wh',code:'K1',name:'Kho thật',address:'',description:'',lengthMm:'10000',widthMm:'8000',clearHeightMm:'3000',isActive:true,updatedAt:'2026-11-12T00:00:00.000Z',locationCount:1,activeLocationCount:1}],total:1}}),
 useWarehouseDetailQuery:()=>({data:undefined}),useSaveWarehouseMutation:()=>[mocks.save,{isLoading:false}],
 useNativeLocationsQuery:()=>({error:mocks.error,currentData:{items:[],total:0}}),
 useNativeLocationQuery:()=>({}),
 useSaveNativeLocationMutation:()=>[mocks.save,{isLoading:false}],
 useNativeInventoryQuery:(query:unknown)=>{mocks.inventory(query);return {currentData:{items:[],total:0}};},
 useNativeMovementsQuery:(query:unknown)=>{mocks.movements(query);return {currentData:{items:[],total:0}};},
}));
afterEach(cleanup);
beforeEach(()=>{mocks.allowed=true;mocks.error=undefined;mocks.save.mockReset().mockReturnValue({unwrap:()=>Promise.resolve({id:'saved'})});mocks.inventory.mockClear();mocks.movements.mockClear();});
it('shows API failure without populating a demo location list',()=>{
 mocks.error={data:{message:'Máy chủ chưa sẵn sàng'}};
 render(<MemoryRouter><NativeWarehousesPage/></MemoryRouter>);
 expect(screen.getByRole('alert')).toHaveTextContent('Máy chủ chưa sẵn sàng');
 expect(screen.queryByRole('table')).not.toBeInTheDocument();
});
it('sends product, lot and location filters to the inventory API',()=>{
 render(<MemoryRouter><NativeInventoryPage/></MemoryRouter>);
 fireEvent.change(screen.getByLabelText('Sản phẩm'),{target:{value:'product'}});
 fireEvent.change(screen.getByLabelText('Lô hàng'),{target:{value:'lot'}});
 fireEvent.change(screen.getByLabelText('Vị trí'),{target:{value:'loc'}});
 expect(mocks.inventory.mock.lastCall?.[0]).toMatchObject({productId:'product',batchId:'lot',locationId:'loc',page:1});
});
it('uses server-provided operation choices and validates date range before querying',()=>{
 render(<MemoryRouter><NativeMovementsPage/></MemoryRouter>);
 fireEvent.change(screen.getByLabelText('Loại giao dịch'),{target:{value:'TRANSFER_RECEIPT'}});
 expect(mocks.movements.mock.lastCall?.[0]).toMatchObject({operation:'TRANSFER_RECEIPT'});
 fireEvent.change(screen.getByLabelText('Từ ngày'),{target:{value:'2026-11-12'}});
 fireEvent.change(screen.getByLabelText('Đến ngày'),{target:{value:'2026-11-11'}});
 expect(screen.getByRole('alert')).toHaveTextContent('Khoảng ngày không hợp lệ');
});
it('preserves a failed location command and navigates only after its retry succeeds',async()=>{
 mocks.save.mockReturnValueOnce({unwrap:()=>Promise.reject({status:'FETCH_ERROR'})});
 render(<MemoryRouter initialEntries={['/warehouses/locations/create']}><Routes><Route path="/warehouses/locations/create" element={<NativeLocationEditor/>}/><Route path="/warehouses/locations/:id" element={<p>Đã lưu vị trí</p>}/></Routes></MemoryRouter>);
 for(const [label,value]of [['Kho','wh'],['Mã vị trí','A1'],['Tên vị trí','Ô A1'],['Chiều dài sử dụng (mm)','2000'],['Chiều rộng sử dụng (mm)','2000']])fireEvent.change(screen.getByLabelText(label),{target:{value}});
 fireEvent.click(screen.getByRole('button',{name:'Lưu vị trí'}));
 fireEvent.click(await screen.findByRole('button',{name:'Kiểm tra / thử lại'}));
 await waitFor(()=>expect(screen.getByText('Đã lưu vị trí')).toBeInTheDocument());
 expect(mocks.save.mock.calls[1][0]).toEqual(mocks.save.mock.calls[0][0]);
});
it('does not expose the location form without its create permission',()=>{
 mocks.allowed=false;render(<MemoryRouter><NativeLocationEditor/></MemoryRouter>);
 expect(screen.getByRole('alert')).toHaveTextContent('không có quyền');
 expect(screen.queryByRole('button',{name:'Lưu vị trí'})).not.toBeInTheDocument();
});
