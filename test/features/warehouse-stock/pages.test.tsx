vi.mock('@shared/components/ExcelExportButton', () => ({ ExcelDocumentExportButton: () => null, ExcelExportButton: () => null }));
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NativeWarehousesPage, NativeWarehouseDetailPage } from '@features/warehouse-stock/pages';

const mocks=vi.hoisted(()=>({allowed:true,role:'warehouse',error:undefined as unknown,save:vi.fn(),inventory:vi.fn(),movements:vi.fn(),locations:vi.fn(),inventoryItems:[] as unknown[],balance:undefined as unknown,locationItems:[] as unknown[],locationDetail:undefined as unknown}));
vi.mock('@shared/hooks',()=>({useHasPermission:()=>mocks.allowed,useCurrentRole:()=>mocks.role}));
vi.mock('@features/warehouse-stock/api',()=>({
 useWarehouseOptionsQuery:()=>({data:{warehouses:[{id:'wh',code:'K1',name:'Kho thật',clearHeightMm:'3250.00'}],products:[{id:'product',sku:'SKU',name:'Gạch thật'}],batches:[{id:'lot',productId:'product',manufacturerLot:'LOT-01'}],locations:[{id:'loc',warehouseId:'wh',code:'A1',name:'Ô A1'}],operations:['TRANSFER_RECEIPT']}}),
 useWarehouseCatalogueQuery:()=>({error:mocks.error,data:{items:[{id:'wh',code:'K1',name:'Kho thật',address:'',description:'',lengthMm:'10000',widthMm:'8000',clearHeightMm:'3000',isActive:true,updatedAt:'2026-11-12T00:00:00.000Z',locationCount:1,activeLocationCount:1}],total:1}}),
 useWarehouseDetailQuery:()=>({currentData:{id:'wh',name:'Kho thật',updatedAt:'2026-11-18T00:00:00.000Z',layout3d:{zones:[{name:'Khu A',slots:[{id:'slot1',name:'Ô 1',length:2,width:1.25}]}]}},data:{id:'wh',code:'K1',name:'Kho thật',locations:[]},refetch:vi.fn()}),useSaveWarehouseMutation:()=>[mocks.save,{isLoading:false}],
 useWarehouseProductsQuery:(query:{limit:number})=>({currentData:{items:query.limit===1?[]:[{productId:'p',sku:'SKU-1',product:'Gạch thật',unit:'VIEN',packageUnit:'THUNG',cartons:12,looseQtyBase:'3',quantityBase:'123',custodyQtyBase:'0',locationCount:1,lots:[{batchId:'b',batch:'LOT-01',cartons:12,looseQtyBase:'3',quantityBase:'123',locations:['A1']}]}],total:1,page:1,limit:query.limit,productCount:1,totalCartons:12}}),
 useNativeLocationsQuery:(query:unknown)=>{mocks.locations(query);return {error:mocks.error,currentData:{items:mocks.locationItems,total:mocks.locationItems.length},refetch:vi.fn()};},
 useNativeLocationQuery:()=>({data:mocks.locationDetail,refetch:vi.fn()}),
 useSaveNativeLocationMutation:()=>[mocks.save,{isLoading:false}],
 useNativeInventoryQuery:(query:unknown)=>{mocks.inventory(query);return {error:mocks.error,currentData:{items:mocks.inventoryItems,total:mocks.inventoryItems.length}};},
 useNativeBalanceQuery:()=>({error:mocks.error,currentData:mocks.balance,refetch:vi.fn()}),
 useNativeMovementsQuery:(query:unknown,options:unknown)=>{mocks.movements(query,options);return {currentData:{items:[],total:0}};},
}));
afterEach(cleanup);
beforeEach(()=>{mocks.allowed=true;mocks.role='warehouse';mocks.error=undefined;mocks.inventoryItems=[];mocks.balance=undefined;mocks.locationItems=[];mocks.locationDetail=undefined;mocks.save.mockReset().mockReturnValue({unwrap:()=>Promise.resolve({id:'saved'})});mocks.inventory.mockClear();mocks.movements.mockClear();mocks.locations.mockClear();});

// Filters use the shared Select (25/11/2026): open the combobox and click the option.


it('opens one warehouse without loading all locations on the catalogue',async()=>{
 render(<MemoryRouter initialEntries={['/warehouses']}><Routes><Route path="/warehouses" element={<NativeWarehousesPage/>}/><Route path="/warehouses/:id" element={<NativeWarehouseDetailPage/>}/></Routes></MemoryRouter>);
 expect(mocks.locations).not.toHaveBeenCalled();
 expect(screen.queryByRole('table')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Xem chi tiết Kho thật'}));
 expect(screen.getByText('Thùng nguyên trong kho').nextElementSibling).toHaveTextContent('12thùng');
 expect(screen.getByRole('cell',{name:/12 ?thung ?\+ 3 vien lẻ/})).toBeInTheDocument();
 fireEvent.click(screen.getByRole('tab',{name:/Vị trí lưu trữ/}));
 expect(screen.getByRole('heading',{name:'Vị trí lưu trữ trong Kho thật'})).toBeInTheDocument();
 expect(mocks.locations.mock.lastCall?.[0]).toMatchObject({warehouseId:'wh',page:1,limit:10});
 fireEvent.change(screen.getByLabelText('Tìm vị trí trong kho'),{target:{value:'A1'}});
 await waitFor(()=>expect(mocks.locations.mock.lastCall?.[0]).toMatchObject({warehouseId:'wh',q:'A1',page:1}));
});

