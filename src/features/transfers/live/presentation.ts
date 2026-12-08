import type { PickPlanGroup,TransferDetail,TransferDoc,TransferLine } from './api';
import { displayReference } from '@features/location-moves/live/presentation';
export function presentTransferSummary(d:Pick<RawDoc,'id'|'_id'|'documentNo'|'workflowStatus'|'createdAt'|'header'|'sourceWarehouse'|'destinationWarehouse'|'createdBy'>&{items?: {productNameSnapshot?:string}[];hasDispatch?:boolean;inTransit?:boolean;received?:boolean}){
 // An approved request with goods on the road is shown as "Đang vận chuyển" (30/11/2026).
 return {createdBy:d.createdBy,hasDispatch:d.hasDispatch,products:[...new Set((d.items ?? []).map(line => line.productNameSnapshot).filter((name): name is string => !!name))],id:d.id||d._id,documentNo:d.documentNo,status:d.workflowStatus!=='APPROVED'?d.workflowStatus:d.inTransit?'IN_TRANSIT':d.received?'RECEIVED':d.workflowStatus,createdAt:d.createdAt,sourceWarehouseName:displayReference(d.sourceWarehouse,'Kho nguồn không còn trong danh mục'),destinationWarehouseName:displayReference(d.destinationWarehouse,'Kho đích không còn trong danh mục')};
}
interface RawHandover {_id:string;documentNo?:string;header?:{recipientName?:string;vehiclePlate?:string;driverName?:string;driverPhone?:string;note?:string;handedOverAt?:string}}
interface RawDoc {handovers?:RawHandover[];stockCheck?:TransferDetail['stockCheck'];approvals?:TransferDetail['approvals'];lineProgress?:TransferDetail['lineProgress'];progress?:TransferDetail['progress'];differences?:TransferDetail['differences'];createdAt?:string;sourceWarehouse?:{id:string;code:string;name:string}|null;destinationWarehouse?:{id:string;code:string;name:string}|null;id:string;_id:string;documentNo:string;workflowStatus:string;version:number;createdBy:string;header:{neededOn?:string;dispatchId?:string;dispatchedBy?:string;reason?:string;sourceWarehouseId?:string;destinationWarehouseId?:string;sourceDocumentId?:string;taskKind?:'PICK'|'PUTAWAY';warehouseId?:string;pickerName?:string};items?:RawLine[];dispatches?:RawDoc[];receipts?:RawDoc[];tasks?:(RawDoc&{pickPlan?:PickPlanGroup[]})[];internalRequirements?:RawDoc[]}
type RawLine = {
  _id: string; lineNo: number; productId: string; productNameSnapshot: string; lotId?: string; lotLabelSnapshot?: string;
  sourceLocations?: TransferLine['sourceLocations']; enteredUnit?: string; baseUnitSnapshot?: string; baseUnitsPerUnit?: string;
  enteredQty: string; qtyBase: string; approvedQtyBase?: string; details?: Partial<TransferLine>;
};

function presentDoc(d: RawDoc): TransferDoc {
  return {
    id: d.id || d._id, documentNo: d.documentNo, status: d.workflowStatus, version: d.version,
    ...(d.header?.dispatchId && { dispatchId: String(d.header.dispatchId) }),
    ...(d.header?.dispatchedBy && { dispatchedBy: d.header.dispatchedBy }),
    ...(d.handovers?.length && { handovers: d.handovers.map(h => ({ id: String(h._id), documentNo: h.documentNo, ...h.header })) }),
    lines: (d.items || []).map(item => ({
      ...item.details,
      id: item._id, lineNo: item.lineNo, productId: item.productId, productName: item.productNameSnapshot,
      lotId: item.lotId || null,
      ...(item.lotLabelSnapshot && { lotLabel: item.lotLabelSnapshot }),
      ...(item.sourceLocations?.length && { sourceLocations: item.sourceLocations }),
      enteredUnit: item.enteredUnit ?? item.baseUnitSnapshot ?? '', enteredQty: item.enteredQty,
      baseUnit: item.baseUnitSnapshot, baseUnitsPerUnit: item.baseUnitsPerUnit,
      qtyBase: item.qtyBase, approvedQtyBase: item.approvedQtyBase || null,
    })),
  };
}
export function presentTransfer(d:RawDoc):TransferDetail{return {...presentDoc(d),approvals:d.approvals,lineProgress:d.lineProgress,progress:d.progress,differences:d.differences,createdAt:d.createdAt,createdBy:d.createdBy,stockCheck:d.stockCheck,neededOn:d.header.neededOn||null,reason:d.header.reason||null,sourceWarehouseId:d.header.sourceWarehouseId!,destinationWarehouseId:d.header.destinationWarehouseId!,sourceWarehouseName:displayReference(d.sourceWarehouse,'Kho nguồn không còn trong danh mục'),destinationWarehouseName:displayReference(d.destinationWarehouse,'Kho đích không còn trong danh mục'),dispatches:(d.dispatches||[]).map(presentDoc),receipts:(d.receipts||[]).map(presentDoc),tasks:(d.tasks||[]).map(t=>({...presentDoc(t),taskKind:t.header.taskKind!,warehouseId:t.header.warehouseId!,...(t.header.pickerName&&{pickerName:t.header.pickerName}),...(t.pickPlan&&{pickPlan:t.pickPlan})})),internalRequirements:(d.internalRequirements||[]).map(t=>({id:t.id||t._id,sourceDocumentId:t.header.sourceDocumentId!,taskKind:t.header.taskKind!,status:t.workflowStatus}))};}
