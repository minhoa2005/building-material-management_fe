import Decimal from 'decimal.js';
const Exact=Decimal.clone({precision:80});
import type { MeasuredLoad } from '../components/MeasuredLoadFields';
// Historical lot fields remain readable; placement no longer uses them.
export type Stacking = { cartonsPerLayer:number; maxLayers:number; lengthMm:string; widthMm:string; baseHeightMm:string; layerHeightMm:string };
export type ProductDimensions = {baseUnit?:string;lengthMm?:string; widthMm?:string; heightMm?:string};
export type SlotDimensions = {rack?:{heightMm:string;liftMm:string};clearHeightMm?:string;usableWidthMm?:string;usableLengthMm?:string;rackSetupPending?:boolean;rackOccupied?:boolean;occupiedBatchId?:string;occupiedBatchIds?:string[];occupiedProductIds?:string[];occupiedVolumeMm3?:string};
export function slotCapacity(slot:SlotDimensions,product?:ProductDimensions,perCarton=1) {
 const dims=[product?.lengthMm,product?.widthMm,product?.heightMm,slot.usableLengthMm,slot.usableWidthMm,slot.rack?.heightMm??slot.clearHeightMm];
 if(dims.some(n=>n==null||!Number.isFinite(Number(n))||Number(n)<=0))return;
 const [l,w,h,L,W,H]=dims.map(n=>new Exact(n!)),unit=l.mul(w).mul(h),volume=L.mul(W).mul(H),occupied=new Exact(slot.occupiedVolumeMm3??0);
 return {volume:volume.toNumber(),unit:unit.toNumber(),occupied:occupied.toNumber(),max:volume.div(unit).floor().toNumber(),remaining:Exact.max(0,volume.minus(occupied).div(unit).floor()).toNumber(),maxCartons:perCarton>0?volume.div(unit).div(perCarton).floor().toNumber():undefined,
 excess:(qty:number)=>unit.mul(qty).plus(occupied).minus(volume).toFixed()};
}
export function slotSizeWarning(slot:SlotDimensions & {code:string},qty:number,perCarton:number,product?:ProductDimensions,_measured?:MeasuredLoad) {
 if(!(qty>0))return '';
 const capacity=slotCapacity(slot,product,perCarton);
 if(!capacity)return 'Thiếu kích thước sản phẩm hoặc ô để tính sức chứa.';
 return qty>capacity.remaining?'Ô '+slot.code+': vượt dung lượng vị trí; tối đa theo thể tích '+capacity.max+' '+(product?.baseUnit??'đơn vị cơ sở')+', còn chỗ cho '+capacity.remaining+'.':'';
}
export function putawayFitWarning(slot:(SlotDimensions & {code:string})|undefined,qty:number,perCarton:number,product?:ProductDimensions,measured?:MeasuredLoad){return slot?slotSizeWarning(slot,qty,perCarton,product,measured)||undefined:undefined;}
export type PutawayFit={kind:'lift'|'base';locationId:string;code:string;excessVolumeMm3?:number|string;text:string};
export function putawayFit(slot:(SlotDimensions & {id:string;code:string})|undefined,qty:number,perCarton:number,product?:ProductDimensions,_measured?:MeasuredLoad):PutawayFit|undefined {
 if(!slot||!(qty>0))return;
 const capacity=slotCapacity(slot,product,perCarton);
 if(!capacity)return {kind:'base',locationId:slot.id,code:slot.code,text:'Thiếu kích thước sản phẩm hoặc ô để tính sức chứa.'};
 const excess=capacity.excess(qty);
 if(Number(excess)<=0)return;
 return {kind:'lift',locationId:slot.id,code:slot.code,excessVolumeMm3:excess,text:'Tối đa theo thể tích '+capacity.max+' '+(product?.baseUnit??'đơn vị cơ sở')+'. Dự kiến '+qty+'. Vượt '+(Number(excess)/1e9).toLocaleString('vi-VN',{maximumFractionDigits:9})+' m³.'};
}
export function fitsSlot(slot:SlotDimensions,qty:number,perCarton:number,product?:ProductDimensions,_measured?:MeasuredLoad,allowSizeWarning=false){
 // 09/12/2026: stock already in a location (any product or lot) only reduces its remaining volume.
 if(slot.rackSetupPending)return false;
 if(qty<=0||allowSizeWarning)return true;
 const capacity=slotCapacity(slot,product,perCarton);return !!capacity&&qty<=capacity.remaining;
}
