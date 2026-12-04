import { formatViQty } from '@shared/lib/unitQuantity';
import type { NativeDocument } from '@shared/types/purchase-orders/purchase-order-native.types';
import type { PurchaseOrderDetail, PurchaseOrderListItem } from '@shared/types/purchase-orders/purchase-order.types';
/** Keep display labels separate from the persisted model: units have no catalogue ID. */
export function presentPurchaseOrder(document:NativeDocument):PurchaseOrderDetail & PurchaseOrderListItem {
 const lines=document.items.map(item=>{const quantity=document.quantities?.find(q=>q.lineId===item._id);return {lineId:item._id,lineNo:item.lineNo,product:{id:item.productId,sku:null,name:item.productNameSnapshot},baseUom:{id:item.baseUnitSnapshot,code:item.baseUnitSnapshot,name:item.baseUnitSnapshot},orderedQtyBase:item.qtyBase,confirmedQtyBase:item.deliverySchedule?.length===1?item.deliverySchedule[0].quantityBase:null,receivedQtyBase:quantity?.receivedQtyBase??null,outstandingQtyBase:quantity?.outstandingQtyBase??null,quantityState:quantity?'KNOWN' as const:'INCOMPLETE' as const,enteredQty:item.enteredQty,enteredUnit:item.enteredUnit,note:item.note??null};});
 return {id:document.id||document._id,documentNo:document.documentNo,workflowStatus:document.workflowStatus,version:document.version,createdAt:document.createdAt,expectedOn:document.header.expectedOn??null,supplier:document.header.supplierId?{id:document.header.supplierId,code:document.header.supplierSnapshot?.code||'',name:document.header.supplierSnapshot?.name||document.header.supplierId}:null,warehouse:document.header.warehouseId?{id:document.header.warehouseId,code:'',name:document.header.warehouseId}:null,lineCount:lines.length,linePreview:lines,lines,outstandingStatus:lines.some(l=>l.outstandingQtyBase===null)?'UNKNOWN':lines.some(l=>/[1-9]/.test(l.outstandingQtyBase!))?'YES':'NO'};
}

/** "100 M2" when a line was ordered in a unit other than its base unit; null when they match or are unknown. */
export function orderUnitQuantity(enteredQty?: string | null, enteredUnit?: string | null, baseUnit?: string | null): string | null {
  if (!enteredUnit || enteredQty == null || enteredQty === '' || enteredUnit === baseUnit) return null;
  return `${formatViQty(enteredQty)} ${enteredUnit}`;
}
