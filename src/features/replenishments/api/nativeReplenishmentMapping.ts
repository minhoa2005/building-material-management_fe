import type { ReplenishmentDetail, ReplenishmentLineDetail, ReplenishmentListItem, ReplenishmentSourceInput, ReplenishmentWorkflowStatus } from '../replenishmentTypes';
interface NativeItem {
  _id: string; productId: string; productNameSnapshot?: string; productSkuSnapshot?: string;
  enteredUnit: string; enteredQty: string; qtyBase: string; baseUnitSnapshot: string;
  baseUnitsPerUnit: string; lotId?: string; approvedQtyBase?: string; lineNo: number;
  details?: { triggerType?: ReplenishmentSourceInput['triggerType']; reasonNote?: string; quantityAdjustmentReason?: string;
    source?: ReplenishmentSourceInput & {salesOrderItemId?: string}; evaluationKey?: string; evaluatedAt?: string;
    availableQtySnapshot?: string; incomingCoverageQtySnapshot?: string; pendingRequestCoverageQtySnapshot?: string; suggestedQty?: string;
    otherWarehouseCoverageQtySnapshot?: string; remainingDemandQtySnapshot?: string; reservedForDemandQtySnapshot?: string;
    onHandCoverageQtySnapshot?: string; minimumQtySnapshot?: string; targetQtySnapshot?: string };
}
interface NativeRequest {
  _id: string; id?: string; documentNo: string; workflowStatus: ReplenishmentWorkflowStatus; version: number;
  createdBy: string; createdAt: string; updatedAt?: string; note?: string;
  header: { warehouseId: string; neededOn: string; triggerReason: string; submittedBy?: string; submittedAt?: string; latestDecisionId?: string };
  items: NativeItem[]; approvals?: Array<{_id: string; subjectRevision: number; decision: 'APPROVE'|'REJECT'|'REVISE'; requestedBy: string; decidedBy: string; decidedAt: string; reason: string}>;
  purchaseOrders?: Array<{_id: string; documentNo: string; workflowStatus: string}>;
  submissions?: unknown[];
}
function isNative(value: unknown): value is NativeRequest {
  return Boolean(value && typeof value === 'object' && 'items' in value && 'header' in value && Array.isArray(value.items));
}
function nativeLine(item: NativeItem): ReplenishmentLineDetail {
  const details = item.details;
  return { id: item._id, lineNo: item.lineNo,
    product: { id: item.productId, name: item.productNameSnapshot || null, sku: item.productSkuSnapshot || null, isActive: null },
    enteredQty: item.enteredQty, enteredUnit: item.enteredUnit, lotId: item.lotId,
    enteredUom: { id: item.enteredUnit, code: item.enteredUnit, name: item.enteredUnit },
    conversionId: '', conversionVersion: null, conversionSnapshot: item.baseUnitsPerUnit, qtyBase: item.qtyBase,
    baseUom: { id: item.baseUnitSnapshot, code: item.baseUnitSnapshot, name: item.baseUnitSnapshot },
    approvedQtyBase: item.approvedQtyBase || null, reasonNote: details?.reasonNote || null,
    quantityAdjustmentReason: details?.quantityAdjustmentReason || null,
    sourceInput: details?.source || { triggerType: details?.triggerType || 'MANUAL_OTHER' },
    source: { triggerType: details?.triggerType || 'MANUAL_OTHER',
      sourceSalesOrderLineId: details?.source?.salesOrderItemId ?? (details?.source?.documentType === 'sales_orders' ? details.source.itemId : null),
      sourceIssueRequestLineId: details?.source?.documentType === 'warehouse_issue_requests' ? details.source.itemId : null,
      sourceStocktakeId: details?.source?.documentType === 'stocktakes' ? details.source.documentId : null,
      references: details?.source?.documentId ? [{ id: details.source.documentId, lineId: details.source.itemId,
        documentKind: details.source.documentType === 'stocktakes' ? 'STOCKTAKE' : details.source.documentType === 'warehouse_issue_requests' ? 'ISSUE_REQUEST' : 'SALES_ORDER', access: 'UNAVAILABLE' }] : [] },
    evaluationSnapshot: { evaluationKey: details?.evaluationKey || null, evaluatedAt: details?.evaluatedAt || null,
      suggestedQtyBase: details?.suggestedQty || null, availableQtyBase: details?.availableQtySnapshot || null,
      incomingCoverageQtyBase: details?.incomingCoverageQtySnapshot || null, pendingRequestCoverageQtyBase: details?.pendingRequestCoverageQtySnapshot || null,
      otherWarehouseCoverageQtyBase: details?.otherWarehouseCoverageQtySnapshot ?? null, remainingDemandQtyBase: details?.remainingDemandQtySnapshot ?? null, reservedForDemandQtyBase: details?.reservedForDemandQtySnapshot ?? null,
      onHandCoverageQtyBase: details?.onHandCoverageQtySnapshot ?? null, minimumQtyBase: details?.minimumQtySnapshot ?? null, targetQtyBase: details?.targetQtySnapshot ?? null },
    currentStock: {warehouseId:'',productId:item.productId,scope:'PRODUCT_WAREHOUSE',baseUom:null,availableQtyBase:null,computedAt:null} };
}
export function adaptReplenishmentDetail(value: unknown): ReplenishmentDetail {
  if (!isNative(value)) return value as ReplenishmentDetail;
  const history = (value.approvals || []).map(approval => ({ id: approval._id, documentVersion: approval.subjectRevision,
    isForCurrentVersion: value.header.latestDecisionId === approval._id || approval.subjectRevision === value.version, decisionKind:'REPLENISHMENT_APPROVAL',decision:approval.decision,
    requestedBy:{id:approval.requestedBy,fullName:null},decidedBy:{id:approval.decidedBy,fullName:null},decidedAt:approval.decidedAt,reason:approval.reason }));
  return { id:value.id || value._id, documentNo:value.documentNo,workflowStatus:value.workflowStatus,version:value.version,
    warehouse:{id:value.header.warehouseId,code:null,name:null},createdBy:{id:value.createdBy,fullName:null},createdAt:value.createdAt,
    neededOn:value.header.neededOn,updatedAt:value.updatedAt || null,submittedBy:value.header.submittedBy ? {id:value.header.submittedBy,fullName:null} : null,
    submittedAt:value.header.submittedAt || null,triggerReason:value.header.triggerReason,note:value.note || null,
    lines:value.items.map(nativeLine),latestDecision:history[0] || null,approvalHistory:history,reservations:[],allocations:[],
    purchaseReferences:(value.purchaseOrders || []).map(po=>({id:po._id,documentKind:'PO',access:'READABLE',documentNo:po.documentNo,workflowStatus:po.workflowStatus})),
    sourceLineLinks:[],purchaseLineLinks:[],sourceDocumentLinks:[],submissionHistoryAvailable:Boolean(value.submissions?.length),submissionCount:value.submissions?.length || 0 };
}
export function adaptReplenishmentListItem(value: unknown): ReplenishmentListItem {
  if (!isNative(value)) return value as ReplenishmentListItem;
  const detail=adaptReplenishmentDetail(value);
  return {id:detail.id,documentNo:detail.documentNo,workflowStatus:detail.workflowStatus,version:detail.version,warehouse:detail.warehouse,
    createdBy:detail.createdBy,createdAt:detail.createdAt,neededOn:detail.neededOn,lineCount:detail.lines.length,linePreview:detail.lines,
    latestDecision:detail.latestDecision,hasPurchaseOrder:Boolean(value.purchaseOrders?.length)};
}
