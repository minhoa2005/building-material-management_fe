import { baseApi } from '@shared/lib';
import type { Layout } from '../warehouse-3d/types';
export type WarehouseLayouts = {layout3d?:Layout;layout3dApplied?:Layout};
export type WarehouseOption={id:string;code:string;name:string;isActive:boolean;clearHeightMm?:string};
export type Warehouse=WarehouseLayouts & {id:string;code:string;name:string;address?:string;description?:string;lengthMm:string;widthMm:string;clearHeightMm:string;isActive:boolean;updatedAt:string;locationCount:number;activeLocationCount:number};
export type WarehouseInput={code:string;name:string;address:string;description:string;lengthMm:string;widthMm:string;clearHeightMm:string;isActive:boolean;idempotencyKey:string;expectedUpdatedAt?:string};
export type Location={id:string;warehouseId:string;warehouse:string|null;code:string;name:string;areaCode?:string;locationType:string;isPickable:boolean;isActive:boolean;version:number;usableLengthMm:string;usableWidthMm:string;description?:string};
export type LocationDetail=Omit<Location,'warehouse'>&{warehouse:(WarehouseOption & WarehouseLayouts)|null;locked:boolean;openTaskCount:number;capacity:{capacityMm3:string;occupiedMm3:string|null}|null;blindCount?:boolean;stock:{id:string;product:string;sku:string;batch:string;unit:string;quality:string;ownerType:string;quantityBase:string|null}[]};
export type Balance={id:string;warehouseId:string;warehouse:string|null;locationId:string|null;location:string|null;productId:string;product:string;sku:string;batchId:string;batch:string;unit:string;quality?:string;ownerType?:string;physicalQtyBase?:string|null;usableQtyBase?:string|null;transitQtyBase?:string|null;custodyQtyBase?:string|null;reservedQtyBase?:string|null;heldQtyBase?:string|null;pendingQtyBase?:string|null;availableQtyBase:string|null;frozen?:boolean;blindCount?:boolean;version?:number};
export type BalanceSummary=Pick<Balance,'id'|'warehouse'|'location'|'product'|'sku'|'batch'|'unit'|'quality'|'ownerType'|'physicalQtyBase'|'availableQtyBase'>;
export type Endpoint={balanceId:string;warehouse:string|null;location:string;product:string;sku:string;batch:string;unit:string;quality:string;ownerType:string;before:string|null;after:string|null};
export type Movement={id:string;transactionId:string;operation:string;occurredAt:string;recordedAt:string;performedBy:string|null;source:{documentNo:string;type:string;reason?:string|null}|null;quantityBase:string|null;blindCount?:boolean;from:Endpoint|null;to:Endpoint|null};
export type Page<T>={items:T[];total:number;page:number;limit:number;warehouses:WarehouseOption[];capturedAt?:string};
export type ListQuery={page:number;limit:number;q?:string;balanceId?:string;warehouseId?:string;locationId?:string;quality?:string;ownerType?:string;batchId?:string;productId?:string;type?:string;active?:string;operation?:string;from?:string;to?:string};
export type LocationInput={layoutBinding?:{slotIds:string[];expectedUpdatedAt:string};warehouseId:string;code:string;name:string;areaCode:string;locationType:string;usableLengthMm:string;usableWidthMm:string;description:string;isPickable:boolean;isActive:boolean;idempotencyKey:string;expectedVersion?:number};
const data=<T,>(r:{data:T})=>r.data;
const api=baseApi.injectEndpoints({endpoints:b=>({
 warehouseOptions:b.query<{warehouses:WarehouseOption[];locations?:{id:string;warehouseId:string;code:string;name:string}[];products?:{id:string;sku:string;name:string}[];batches?:{id:string;productId:string;manufacturerLot:string}[];operations?:string[]},'locations'|'inventory'|'movements'>({query:kind=>kind==='locations'?'/warehouses':kind==='inventory'?'/inventory/options':'/stock-movements/options',transformResponse:data,providesTags:['NativeStock']}),
 warehouseOverview:b.query<{warehouseCount:number;locationCount:number;balanceCount:number;openRelocations:number;pendingTransfers:number},void>({query:()=>'/warehouse-overview',transformResponse:data,providesTags:['NativeStock']}),
 warehouseCatalogue:b.query<{items:Warehouse[];total:number;capturedAt:string},void>({query:()=>'/warehouse-catalogue',transformResponse:data,providesTags:['NativeStock']}),
 warehouseDetail:b.query<Warehouse & {locations:Location[]},string>({query:id=>'/warehouse-catalogue/'+id,transformResponse:data,providesTags:['NativeStock']}),
 saveWarehouse:b.mutation<{id:string;updatedAt:string},{id?:string;body:WarehouseInput}>({query:({id,body})=>({url:'/warehouse-catalogue'+(id?'/'+id:''),method:id?'PATCH':'POST',body}),transformResponse:data,invalidatesTags:['NativeStock','WarehouseLocations']}),
 nativeLocations:b.query<Page<Location>,ListQuery>({query:params=>({url:'/warehouse-locations',params}),transformResponse:data,providesTags:['WarehouseLocations','NativeStock']}),
 nativeLocation:b.query<LocationDetail,string>({query:id=>'/warehouse-locations/'+id,transformResponse:data,providesTags:['WarehouseLocations']}),
 saveNativeLocation:b.mutation<{id:string;version:number},{id?:string;body:LocationInput|{isActive:boolean;expectedVersion:number;idempotencyKey:string}}>({query:({id,body})=>({url:'/warehouse-locations'+(id?'/'+id:''),method:id?'PATCH':'POST',body}),transformResponse:data,invalidatesTags:['WarehouseLocations','NativeStock']}),
 nativeInventory:b.query<Omit<Page<BalanceSummary>,'warehouses'>,ListQuery>({query:params=>({url:'/inventory',params:{...params,view:'summary'}}),transformResponse:data,providesTags:['NativeStock']}),
 nativeBalance:b.query<Balance,string>({query:id=>'/inventory/'+id,transformResponse:data,providesTags:['NativeStock']}),
 nativeMovements:b.query<Page<Movement>,ListQuery>({query:params=>({url:'/stock-movements',params}),transformResponse:data,providesTags:['NativeStock']}),
 nativeMovement:b.query<Movement,string>({query:id=>'/stock-movements/'+id,transformResponse:data,providesTags:['NativeStock']}),
})});
export const {useWarehouseOptionsQuery,useWarehouseOverviewQuery,useWarehouseCatalogueQuery,useWarehouseDetailQuery,useSaveWarehouseMutation,useNativeLocationsQuery,useNativeLocationQuery,useSaveNativeLocationMutation,useNativeInventoryQuery,useNativeBalanceQuery,useNativeMovementsQuery,useNativeMovementQuery}=api;
