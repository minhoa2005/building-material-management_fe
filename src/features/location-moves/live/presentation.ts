import type { MeasuredLoad } from '@shared/components/MeasuredLoadFields';
import type { ProductDimensions } from '@shared/lib/rackFit';
import type { LocationMoveDetail,LocationMoveOptions } from './api';
type DisplayReference = {id:string;code:string;name?:string|null};
interface NativeMove {
 _id:string;id:string;documentNo:string;workflowStatus:LocationMoveDetail['workflowStatus'];version:number;cancelReason?:string;createdBy:string;createdAt:string;
 warehouse?:DisplayReference|null;header:{warehouseId:string;reason:string};
 items:Array<{_id:string;lineNo:number;productNameSnapshot:string;lotId:string;lotLabelSnapshot?:string;lot?:{id:string;manufacturerLot:string;piecesPerCarton?:number}|null;fromLocation?:DisplayReference|null;toLocation?:DisplayReference|null;enteredUnit:string;enteredQty:string;qtyBase:string;baseUnitSnapshot?:string;packagingSnapshot?:{baseUnitsPerPackage?:string};details:{sourceBalanceId:string;sourceBalanceVersion:number;fromLocationId:string;toLocationId:string;packagingState?:'SEALED'|'LOOSE'}}>;
 transactions?:Array<{_id:string;occurredAt:string;operation:string;performedByName?:string;movements:Array<{sourceLineId:string;quantityBase:string}>}>;
}
export const displayReference = (row?:DisplayReference|null, fallback='Không còn trong danh mục') => row ? (row.name?.trim() || row.code) : fallback;
export function presentMoveSummary(d:Pick<NativeMove,'id'|'_id'|'documentNo'|'workflowStatus'|'createdAt'|'warehouse'>&{header:{warehouseId:string}}){
 return {id:d.id||d._id,documentNo:d.documentNo,workflowStatus:d.workflowStatus,createdAt:d.createdAt,warehouseId:d.header.warehouseId,warehouseName:displayReference(d.warehouse,'Kho không còn trong danh mục')};
}
const decimal=(left:string,right:string)=>{
 const [la='',lf='']=left.split('.'),[ra='',rf='']=right.split('.');const scale=Math.max(lf.length,rf.length);
 const sum=(BigInt(la+lf.padEnd(scale,'0'))+BigInt(ra+rf.padEnd(scale,'0'))).toString().padStart(scale+1,'0');
 return scale ? (sum.slice(0,-scale)+'.'+sum.slice(-scale)).replace(/0+$/,'').replace(/\.$/,'') : sum;
};
export function presentMove(d:NativeMove):LocationMoveDetail {
 const transactions=d.transactions||[];
 const moved=new Map<string,string>();
 for(const transaction of transactions)for(const movement of transaction.movements)moved.set(movement.sourceLineId,decimal(moved.get(movement.sourceLineId)??'0',movement.quantityBase));
 return {id:d.id||d._id,documentNo:d.documentNo,warehouseId:d.header.warehouseId,warehouseName:displayReference(d.warehouse,'Kho không còn trong danh mục'),workflowStatus:d.workflowStatus,version:d.version,reason:d.header.reason,cancelReason:d.cancelReason,createdBy:d.createdBy,createdAt:d.createdAt,
 lines:d.items.map(i=>{
 const actual=moved.get(i._id)??'0';
 return {id:i._id,lineNo:i.lineNo,productName:i.productNameSnapshot,lot:{manufacturerLot:i.lotLabelSnapshot||i.lot?.manufacturerLot||'Chưa xác định lô'},fromLocationId:i.details.fromLocationId,fromLocationCode:i.fromLocation?.code||null,toLocationCode:i.toLocation?.code||null,fromLocationLabel:displayReference(i.fromLocation,'Vị trí nguồn không còn trong danh mục'),toLocationLabel:displayReference(i.toLocation,'Vị trí đích không còn trong danh mục'),sourceBalanceId:i.details.sourceBalanceId,sourceBalanceVersion:i.details.sourceBalanceVersion,toLocationId:i.details.toLocationId,enteredUnit:i.enteredUnit,enteredUomCode:i.enteredUnit,enteredQty:i.enteredQty,plannedQtyBase:i.qtyBase,actualQtyBase:actual,baseUnit:i.baseUnitSnapshot||i.enteredUnit,perCarton:i.packagingSnapshot?.baseUnitsPerPackage ?? (i.lot?.piecesPerCarton ? String(i.lot.piecesPerCarton) : undefined),packagingState:i.details.packagingState,remainingQtyBase:decimal(i.qtyBase,actual==='0'?'0':'-'+actual)};
 }),operations:[],postings:transactions.map(t=>({id:t._id,postedAt:t.occurredAt,operation:t.operation,performedByName:t.performedByName,movements:t.movements.map(m=>({lineId:m.sourceLineId,qtyBase:m.quantityBase}))}))};
}
interface NativeOptions {
 warehouses:LocationMoveOptions['warehouses'];locations:Array<{id:string;code:string;name?:string;locationType:string;isAllocatable:boolean}>;
 holdingPoints?:Array<{id:string;locationId:string}>;
 balances:Array<{measuredLoad?:MeasuredLoad;id:string;version:number;holdingPointId:string;batchId:string;quantityBase:string;qualityStatus:string;ownerType:string;packagingPortions?:Array<{packagingState:string;sealedPackCount?:number;quantityBase?:string}>}>;
 batches?:Array<{id:string;productId:string;manufacturerLot:string;productDimensions?:ProductDimensions;piecesPerCarton:number;identificationStatus:string}>;
 products?:Array<{id:string;name:string;sku:string;baseUnit:string;isActive:boolean;lengthMm?:string;widthMm?:string;heightMm?:string}>;
 units?:Array<{id:string;code:string;name?:string;isCarton:boolean}>;
 conversions?:Array<{productId:string;productBatchId?:string;uomId:string;basePerUnit:string}>;
}
function packagingSummary(balance:NativeOptions['balances'][number]):LocationMoveOptions['balances'][number]['packaging'] {
 const portions=balance.packagingPortions;
 if(!portions?.length||!/^\d+(\.\d+)?$/.test(balance.quantityBase))return undefined;
 let sealed=0n,open='0',loose='0',total='0';
 for(const portion of portions){
  const qty=portion.quantityBase;
  if(qty===undefined||!/^\d+(\.\d+)?$/.test(qty))return undefined;
  total=decimal(total,qty);
  if(portion.packagingState==='SEALED'){
   const count=portion.sealedPackCount;
   if(count===undefined||!Number.isSafeInteger(count)||count<0)return undefined;
   sealed+=BigInt(count);
  }else if(portion.packagingState==='OPEN')open=decimal(open,qty);
  else if(portion.packagingState==='LOOSE')loose=decimal(loose,qty);
  else return undefined;
 }
 if(total!==decimal('0',balance.quantityBase))return undefined;
 return {sealedCartons:String(sealed),openQtyBase:open,looseQtyBase:loose};
}
export function presentMoveOptions(d:NativeOptions):LocationMoveOptions {
 const batches=new Map(d.batches?.map(row=>[row.id,row])),products=new Map(d.products?.map(row=>[row.id,row]));
 const points=new Map(d.holdingPoints?.map(row=>[row.id,row])),locations=new Map(d.locations.map(row=>[row.id,row]));
 const conversions=new Map<string,NonNullable<NativeOptions['conversions']>[number]>();
 for(const row of d.conversions??[]){const key=JSON.stringify([row.productId,row.productBatchId,row.uomId]);if(!conversions.has(key))conversions.set(key,row);}
 return {warehouses:d.warehouses,locations:d.locations.map(l=>({...l,kind:l.locationType,allocatable:l.isAllocatable})),balances:d.balances.flatMap(b=>{
 const batch=batches.get(b.batchId),p=products.get(batch?.productId??''),point=points.get(b.holdingPointId),loc=locations.get(point?.locationId??'');
 if(!p?.isActive||batch?.identificationStatus!=='VERIFIED'||!loc)return [];
 const units=(d.units||[]).flatMap(u=>{
 if(u.code===p.baseUnit)return [{unit:u.code,name:u.name,basePerUnit:'1',isCarton:u.isCarton}];
 if(!u.isCarton)return [];
 const conversion=conversions.get(JSON.stringify([p.id,batch.id,u.id]));
 const factor=conversion?.basePerUnit.replace(/\.0+$/,'');
 return factor&&/^[1-9]\d*$/.test(factor)?[{unit:u.code,name:u.name,basePerUnit:factor,isCarton:true}]:[];
 });
 return [{id:b.id,batchId:batch.id,version:b.version,qtyBase:b.quantityBase.replace(/\.0+$/,''),locationId:loc.id,locationCode:loc.code,productName:p.name,productSku:p.sku,manufacturerLot:batch.manufacturerLot,qualityCode:b.qualityStatus,ownerType:b.ownerType,baseUnit:p.baseUnit,productDimensions:{baseUnit:p.baseUnit,lengthMm:p.lengthMm,widthMm:p.widthMm,heightMm:p.heightMm},measuredLoad:b.measuredLoad,piecesPerCarton:String(batch.piecesPerCarton),sealedOnly:!!b.packagingPortions?.length&&b.packagingPortions.every(p=>p.packagingState==='SEALED'),packaging:packagingSummary(b),units}];
 })};
}
