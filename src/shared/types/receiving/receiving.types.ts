import type { LotSpecInfo, ProductSpecInfo } from '@shared/components';

export interface IntakeLine {
  clientLineKey?: string;
  poLineId: string;
  lotId: string;
  enteredQty: string;
  qualityCode: 'GOOD' | 'DAMAGED' | 'PENDING' | 'BLOCKED';
  disposition: 'ACCEPT' | 'PENDING' | 'REJECT';
  keptOnSite: boolean;
  holdingLocationId?: string;
  plannedReceiptLocationId?: string;
  packagingCondition: 'SEALED' | 'OPENED' | 'TORN' | 'UNKNOWN' | 'LOOSE';
  handlingNote?: string;
}

export interface PackagingSnapshot {
  packageUnit: string;
  baseUnitsPerPackage: string;
  outerLengthMm?: string;
  outerWidthMm?: string;
  outerHeightMm?: string;
}

export interface ReceivingDocumentLine {
  custodyBalanceId?: string;
  custodyBalanceQty?: string;
  custodyStocktakeDeltaQty?: string;
  receivingBalanceId?: string;
  returnAvailableQty?: string;
  _id: string;
  lineNo?: number;
  note?: string;
  poLineNote?: string | null;
  purchaseOrderItemId?: string;
  holdingLocationId?: string;
  holdingLocationCode?: string;
  destinationLocationId?: string;
  destinationLocationCode?: string;
  destinationLocationName?: string | null;
  productId?: string;
  productNameSnapshot?: string;
  productSkuSnapshot?: string;
  productSpec?: ProductSpecInfo | null;
  enteredUomCodeSnapshot?: string;
  enteredUnit?: string;
  baseUnitSnapshot?: string;
  lotLabelSnapshot?: string;
  lotSpec?: LotSpecInfo | null;
  unitPurchasePrice?: string | null;
  poEnteredUnit?: string | null;
  receivedLineAmount?: string | null;
  baseUnitsPerUnit?: string;
  enteredQty: string;
  qtyBase: string;
  lotId: string;
  packagingSnapshot?: PackagingSnapshot;
  fallbackPiecesPerCarton?: string | null;
  fallbackPackageUnit?: string | null;
  details: IntakeLine & {
    qualityCode: IntakeLine['qualityCode'];
    ownershipDecision?: 'ACCEPT' | 'CUSTODY' | 'REJECT';
    receivingLocationId?: string;
    inspectionLineId?: string;
  };
}

export interface ReceivingDocumentCapabilities {
  putaway?: boolean;
  createSupplierReturn?: boolean;
  writeWarehouse?: boolean;
  edit?: boolean;
  update?: boolean;
  receive?: boolean;
  post?: boolean;
  cancel?: boolean;
  reversePreflight?: boolean;
  relocate?: boolean;
}

export interface ReceivingDocument {
  putawayTaskId?: string;
  _id: string;
  documentNo: string;
  workflowStatus: string;
  displayStatus?: string;
  receiptCode?: string | null;
  receiptId?: string | null;
  version: number;
  createdAt?: string;
  updatedAt?: string;
  reversed?: boolean;
  sourceInspection?: { id: string; documentNo: string };
  capabilities?: ReceivingDocumentCapabilities;
  header: {
    arrivedAt?: string;
    deliveryReference?: string;
    delivererName?: string;
    delivererContact?: string;
    purchaseOrderId: string;
    purchaseOrderNo?: string;
    handedOverBy?: string;
    poInspectionId?: string;
    warehouseId?: string;
    warehouseName?: string;
    supplierId?: string;
    supplierName?: string;
    postedAt?: string;
    postedBy?: string;
    postedByName?: string;
    sourcePoVersion?: number;
    previousInspectionId?: string;
    correctionReason?: string;
    cancelReason?: string;
  };
  lines?: ReceivingDocumentLine[];
  goodsReceiptId?: string | null;
  custodyReceiptIds?: string[];
  custodyDecisionId?: string;
}

export interface ReceivingContext {
  purchaseOrder: { _id: string; version: number; workflowStatus: string; documentNo?: string };
  lines: Array<{
    _id: string;
    lineNo?: number;
    productId: string;
    productNameSnapshot?: string;
    conversionSnapshot: string;
    enteredUnit?: string;
    enteredUomCodeSnapshot?: string;
    baseUnitSnapshot?: string;
    inactiveInspectionUom?: { code: string; isCarton: boolean };
    productSkuSnapshot?: string;
    productSpec?: ProductSpecInfo | null;
    note?: string | null;
    packagingSnapshot?: { packageUnit?: string | null; baseUnitsPerPackage?: string | null } | null;
    fallbackPiecesPerCarton?: string | number | null;
    fallbackPackageUnit?: string | null;
  }>;
  locations: Array<{ _id: string; code: string; name?: string; kind: string }>;
  batches?: Array<{
    id: string;
    productId: string;
    manufacturerLot: string;
    tone?: string | null;
    calibre?: string | null;
    piecesPerCarton: number;
    cartonLengthMm?: string;
    cartonWidthMm?: string;
    cartonHeightMm?: string;
  }>;
  products?: Array<{
    id: string;
    sku?: string | null;
    name?: string | null;
    manufacturerCode?: string | null;
    material?: string | null;
    surface?: string | null;
    color?: string | null;
    description?: string | null;
    baseUnit: string;
    baseUnitAvailable?: boolean;
    wholeBaseUnits?: boolean;
    lengthMm: string | null;
    widthMm: string | null;
    heightMm?: string | null;
  }>;
  cartonUnits?: string[];
  inactiveCartonUnits?: string[];
  quantities: Array<{
    lineId: string;
    orderedQtyBase?: string | null;
    receivedQtyBase?: string | null;
    cancelledQtyBase?: string | null;
    outstandingQtyBase: string | null;
    openDraftCommitmentQtyBase: string | null;
    acceptanceHeadroomQtyBase: string | null;
  }>;
}

export type NativeReceivingDocument = ReceivingDocument & {
  arrival?: {
    header?: { arrivedAt?: string; deliveredBy?: string; deliveryReference?: string; purchaseOrderId?: string };
    items?: Array<{ _id: string; purchaseOrderItemId: string }>;
  };
  receipts?: Array<{ _id: string; documentNo?: string; workflowStatus?: string }>;
  custodyReceipts?: Array<{ _id: string }>;
  items?: Array<Omit<ReceivingDocumentLine, 'details'> & {
    purchaseOrderItemId?: string;
    destinationLocationId?: string;
    inspectionResult?: { qualityCode?: IntakeLine['qualityCode']; packagingCondition?: IntakeLine['packagingCondition']; handlingNote?: string };
    details?: Partial<ReceivingDocumentLine['details']> & { inspectedSourceLineId?: string };
  }>;
};
