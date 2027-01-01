import { baseApi } from '@shared/lib';
import type { Layout } from '../warehouse-3d/types';
export type WarehouseLayouts = {layout3d?:Layout;layout3dApplied?:Layout};
export type WarehouseOption={id:string;code:string;name:string;isActive:boolean;clearHeightMm?:string};
export type Warehouse=WarehouseLayouts & {id:string;code:string;name:string;address?:string;description?:string;lengthMm:string;widthMm:string;clearHeightMm:string;isActive:boolean;updatedAt:string;locationCount:number;activeLocationCount:number};
export type WarehouseInput={code:string;name:string;address:string;description:string;lengthMm:string;widthMm:string;clearHeightMm:string;isActive:boolean;idempotencyKey:string;expectedUpdatedAt?:string};
export type RackSlot = { code:string; level:number; bay:number; heightMm:string; liftMm:string };
/** One positive balance held in a location (09/12/2026, all lots, qualities and owners). */
export type RackEntry = {balanceId:string;productId?:string;sku?:string;productName?:string;batchId:string;lot?:string;qualityStatus?:string;ownerType?:string;ownerName?:string|null;quantityBase:string;baseUnit?:string;piecesPerCarton?:string;cartons:number};
export type RackContents = {entries?:RackEntry[];productIds?:string[];batchIds?:string[];remainingVolumeMm3?:string;quantityBase:string; capacityUnknown?:boolean; productDimensions?:import("@shared/lib/rackFit").ProductDimensions; piecesPerCarton?:string; baseUnit?:string; capacityVolumeMm3?:string; occupiedVolumeMm3?:string; maxQuantityBase?:string; remainingQuantityBase?:string; balanceIds?:string[]; cartonsPerLayer?:number; lot:string; cartons:number; baseHeightMm?:string; cartonLengthMm?:string; cartonWidthMm?:string; lengthMm:string; widthMm:string; heightMm:string };
/** 09/12/2026 (Phase 5D): weight status of a STORAGE location, same rule as the server writes; missing data is never OK. */
export type LocationLoad={status:'OK'|'EXCEEDED'|'WEIGHT_NOT_CONFIGURED';reason?:'LOCATION_MAX_LOAD_MISSING'|'PRODUCT_WEIGHT_MISSING';maxLoadKg:string|null;occupiedKg:string|null;reservedKg:string|null;remainingKg:string|null;enforced?:boolean};
/** 09/12/2026: staged weight rollout of one warehouse (GET /warehouse-catalogue/:id/weight-readiness). */
export type WeightMode='MONITOR'|'ENFORCED';
export type WeightReadiness={warehouse:{id:string;code:string;name:string};weightEnforcement:WeightMode;weightEnforcementChangedAt:string|null;
  eligibleStorageLocations:{total:number;rack:number;floor:number};configuredMaxLoad:{total:number;rack:number;floor:number};missingMaxLoad:number;
  stockedProducts:{total:number;withUnitWeight:number;missing:{id:string;sku:string;name:string}[]};catalogueProducts:{total:number;withUnitWeight:number};
  readyLocations:number;notReadyLocations:number;overloadedLocations:number;canEnforce:boolean;
  locations:{locationId:string;locationCode:string;kind:'RACK'|'FLOOR';maxLoadKg:string|null;status:LocationLoad['status'];occupiedKg:string|null;remainingKg:string|null;ready:boolean;reasons:('LOCATION_MAX_LOAD_MISSING'|'PRODUCT_WEIGHT_MISSING')[];missingWeightProductIds:string[]}[]};
export type Location={rack?:RackSlot;contents?:RackContents;capacityVolumeMm3?:string;maxLoadKg?:string|null;reservedVolumeMm3?:string|null;load?:LocationLoad;id:string;warehouseId:string;warehouse:string|null;code:string;name:string;areaCode?:string;locationType:string;isPickable:boolean;isActive:boolean;version:number;usableLengthMm:string;usableWidthMm:string;description?:string};
export type LocationDetail=Omit<Location,'warehouse'>&{warehouse:(WarehouseOption & WarehouseLayouts)|null;locked:boolean;openTaskCount:number;capacity:{capacityMm3:string;occupiedMm3:string|null}|null;stock:{id:string;cartons?:number;product:string;sku:string;batch:string;unit:string;quality:string;ownerType:string;quantityBase:string|null}[]};
export type Balance={id:string;warehouseId:string;warehouse:string|null;locationId:string|null;location:string|null;productId:string;product:string;sku:string;batchId:string;batch:string;unit:string;quality?:string;ownerType?:string;physicalQtyBase?:string|null;usableQtyBase?:string|null;transitQtyBase?:string|null;custodyQtyBase?:string|null;reservedQtyBase?:string|null;heldQtyBase?:string|null;pendingQtyBase?:string|null;availableQtyBase:string|null;frozen?:boolean;version?:number};
export type BalanceSummary=Pick<Balance,'id'|'warehouse'|'location'|'product'|'sku'|'batch'|'unit'|'quality'|'ownerType'|'physicalQtyBase'|'availableQtyBase'>;
export type Endpoint={balanceId:string;warehouse:string|null;location:string;product:string;sku:string;batch:string;unit:string;quality:string;ownerType:string;before:string|null;after:string|null};
export type Movement={id:string;transactionId:string;operation:string;occurredAt:string;recordedAt:string;performedBy:string|null;source:{documentNo:string;type:string;reason?:string|null}|null;quantityBase:string|null;from:Endpoint|null;to:Endpoint|null};
export type Page<T>={items:T[];total:number;page:number;limit:number;warehouses:WarehouseOption[];capturedAt?:string};
export type WarehouseProductLot={batchId:string;batch:string;cartons:number;looseQtyBase:string;quantityBase:string;locations:string[]};
export type WarehouseProduct={productId:string;sku:string;product:string;unit:string;packageUnit:string|null;cartons:number;looseQtyBase:string;quantityBase:string;custodyQtyBase:string;locationCount:number;lots:WarehouseProductLot[]};
export type ListQuery={inStockOnly?:'true';page:number;limit:number;q?:string;balanceId?:string;warehouseId?:string;locationId?:string;quality?:string;ownerType?:string;batchId?:string;productId?:string;type?:string;active?:string;operation?:string;from?:string;to?:string};
export type LocationInput={adoptLoad?:{measuredLoad?:{lengthMm:string;widthMm:string;heightMm:string}};rack?:RackSlot;layoutBinding?:{slotIds:string[];expectedUpdatedAt:string};warehouseId:string;code:string;name:string;areaCode:string;locationType:string;usableLengthMm:string;usableWidthMm:string;maxLoadKg?:string|null;description:string;isPickable:boolean;isActive:boolean;idempotencyKey:string;expectedVersion?:number};
const data=<T,>(r:{data:T})=>r.data;
const api=baseApi.injectEndpoints({endpoints:b=>({
 createRackTier:b.mutation<{id:string},{warehouseId:string;rackCode:string;level:number;bayCount:number;heightMm:number;liftMm:number;idempotencyKey:string}>({
   query:body=>({url:'/warehouse-locations/rack-tier',method:'POST',body}),transformResponse:data,
   invalidatesTags:(_result,error)=>error?[]:['WarehouseLocations','NativeStock'],
 }),
 warehouseOptions:b.query<{warehouses:WarehouseOption[];locations?:{id:string;warehouseId:string;code:string;name:string}[];products?:{id:string;sku:string;name:string}[];batches?:{id:string;productId:string;manufacturerLot:string}[];operations?:string[]},'locations'|'inventory'|'movements'>({query:kind=>kind==='locations'?'/warehouses':kind==='inventory'?'/inventory/options':'/stock-movements/options',transformResponse:data,providesTags:['NativeStock']}),
 warehouseOverview:b.query<{warehouses:WarehouseOption[];warehouseCount:number;locationCount:number;storageLocationCount:number;occupiedLocationCount:number;productCount:number;balanceCount:number},void>({query:()=>'/warehouse-overview',transformResponse:data,providesTags:['NativeStock']}),
 warehouseWorkQueue:b.query<{ today:string; generatedAt:string; items:{key:string;label:string;hint:string;href:string;count:number}[] },void>({
   query:()=>({ url:'/dashboard/work-queue', params:{ view:'warehouse' } }),transformResponse:data,
   providesTags:['Transfers','NativeStock','PurchaseOrders','ReturnWorkflows'],
 }),
 warehouseCatalogue:b.query<{items:Warehouse[];total:number;capturedAt:string},void>({query:()=>'/warehouse-catalogue',transformResponse:data,providesTags:['NativeStock']}),
 warehouseProducts:b.query<{items:WarehouseProduct[];total:number;page:number;limit:number;productCount:number;totalCartons:number;capturedAt:string},{id:string;page:number;limit:number;q?:string}>({query:({id,...params})=>({url:'/warehouse-catalogue/'+id+'/products',params}),transformResponse:data,providesTags:['NativeStock']}),
 warehouseDetail:b.query<Warehouse & {locations:Location[];weightEnforcement?:WeightMode},string>({query:id=>'/warehouse-catalogue/'+id,transformResponse:data,providesTags:['NativeStock']}),
 weightReadiness:b.query<WeightReadiness,string>({query:id=>'/warehouse-catalogue/'+id+'/weight-readiness',transformResponse:data,providesTags:['NativeStock','WarehouseLocations']}),
 setWeightEnforcement:b.mutation<Warehouse,{id:string;body:{mode:WeightMode;reason:string;expectedUpdatedAt:string;idempotencyKey:string}}>({query:({id,body})=>({url:'/warehouse-catalogue/'+id+'/weight-enforcement',method:'POST',body}),transformResponse:data,invalidatesTags:['NativeStock','WarehouseLocations']}),
 saveWarehouse:b.mutation<{id:string;updatedAt:string},{id?:string;body:WarehouseInput}>({query:({id,body})=>({url:'/warehouse-catalogue'+(id?'/'+id:''),method:id?'PATCH':'POST',body}),transformResponse:data,invalidatesTags:['NativeStock','WarehouseLocations']}),
 nativeLocations:b.query<Page<Location>,ListQuery>({query:params=>({url:'/warehouse-locations',params}),transformResponse:data,providesTags:['WarehouseLocations','NativeStock']}),
 nativeLocation:b.query<LocationDetail,string>({query:id=>'/warehouse-locations/'+id,transformResponse:data,providesTags:['WarehouseLocations']}),
 saveNativeLocation:b.mutation<{id:string;version:number},{id?:string;body:LocationInput|{isActive:boolean;expectedVersion:number;idempotencyKey:string}}>({query:({id,body})=>({url:'/warehouse-locations'+(id?'/'+id:''),method:id?'PATCH':'POST',body}),transformResponse:data,invalidatesTags:['WarehouseLocations','NativeStock']}),
 createRack:b.mutation<{id:string},{warehouseId:string;rackCode:string;locationIds:string[];heightMm:number;liftMm:number;idempotencyKey:string}>({query:body=>({url:'/warehouse-locations/rack',method:'POST',body}),transformResponse:data,invalidatesTags:(_result,error)=>error?[]:['WarehouseLocations','NativeStock']}),
 // 09/12/2026: maximum load (kg) of one or several cells at once; null clears it.
 setLocationsMaxLoad:b.mutation<{id:string},{warehouseId:string;locationIds:string[];maxLoadKg:string|null;idempotencyKey:string}>({query:body=>({url:'/warehouse-locations/max-load',method:'POST',body}),transformResponse:data,invalidatesTags:(_result,error)=>error?[]:['WarehouseLocations','NativeStock']}),
 deleteRackCells:b.mutation<{id:string},{warehouseId:string;locationIds:string[];idempotencyKey:string}>({query:body=>({url:'/warehouse-locations/rack-cells/delete',method:'POST',body}),transformResponse:data,invalidatesTags:(_result,error)=>error?[]:['WarehouseLocations','NativeStock']}),
 deleteNativeLocation:b.mutation<{id:string;workflowStatus:string},{id:string;body:{expectedVersion:number;idempotencyKey:string}}>({query:({id,body})=>({url:'/warehouse-locations/'+id,method:'DELETE',body}),transformResponse:data,invalidatesTags:['WarehouseLocations','NativeStock']}),
 nativeInventory:b.query<Omit<Page<BalanceSummary>,'warehouses'>,ListQuery>({query:params=>({url:'/inventory',params:{...params,view:'summary'}}),transformResponse:data,providesTags:['NativeStock']}),
 nativeBalance:b.query<Balance,string>({query:id=>'/inventory/'+id,transformResponse:data,providesTags:['NativeStock']}),
 nativeMovements:b.query<Page<Movement>,ListQuery>({query:params=>({url:'/stock-movements',params}),transformResponse:data,providesTags:['NativeStock']}),
 nativeMovement:b.query<Movement,string>({query:id=>'/stock-movements/'+id,transformResponse:data,providesTags:['NativeStock']}),
})});
export const {useWeightReadinessQuery,useSetWeightEnforcementMutation,useWarehouseOptionsQuery,useWarehouseOverviewQuery,useWarehouseWorkQueueQuery,useWarehouseCatalogueQuery,useWarehouseDetailQuery,useWarehouseProductsQuery,useSaveWarehouseMutation,useNativeLocationsQuery,useNativeLocationQuery,useSaveNativeLocationMutation,useDeleteNativeLocationMutation,useNativeInventoryQuery,useNativeBalanceQuery,useNativeMovementsQuery,useNativeMovementQuery}=api;
export const {useCreateRackTierMutation,useDeleteRackCellsMutation,useCreateRackMutation,useSetLocationsMaxLoadMutation}=api;
