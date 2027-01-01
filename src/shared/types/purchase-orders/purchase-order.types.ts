import type { ProductSpecInfo } from '@shared/components';

export type PurchaseOrderSourceMode = 'RR' | 'DIRECT';

export interface DirectPurchaseOrderOptionWarehouse {
  id: string;
  code: string;
  name: string;
}

export interface DirectPurchaseOrderOptionUnit {
  id?: string;
  code: string;
  name: string;
  isCarton?: boolean;
  areaMm2?: string | null;
  /** Real BE returns basePerUnit; test fixtures may supply baseUnitsPerUnit. */
  basePerUnit?: string;
  baseUnitsPerUnit?: string;
}

export interface DirectPurchaseOrderPriceUnit {
  code: string;
  name: string;
  priceUnitsPerBase: string;
}

export interface DirectPurchaseOrderOptionProduct {
  id: string;
  sku: string;
  name: string;
  baseUnit?: string;
  wholeBaseUnits?: boolean;
  lengthMm?: string;
  widthMm?: string;
  imageUrls?: string[];
  units?: DirectPurchaseOrderOptionUnit[];
  priceUnits?: DirectPurchaseOrderPriceUnit[];
  defaultPriceUnit?: string | null;
}

export interface PurchaseOrderLinePreview {
  lineId: string;
  lineNo: number;
  product: {
    id: string;
    sku: string | null;
    name: string | null;
  };
  baseUom: {
    id: string;
    code: string | null;
    name: string | null;
  } | null;
  orderedQtyBase: string;
  confirmedQtyBase: string | null;
  receivedQtyBase: string | null;
  outstandingQtyBase: string | null;
  /** Quantity already on draft purchase receipts; it cannot be closed as shortfall. */
  openDraftCommitmentQtyBase?: string | null;
  quantityState: 'KNOWN' | 'INCOMPLETE';
  /** Quantity in the unit the line was ordered in (e.g. M2); orderedQtyBase is the same amount in the base unit. */
  enteredQty?: string | null;
  enteredUnit?: string | null;
  baseUnitsPerUnit?: string | null;
  packagingSnapshot?: {
    packageUnit?: string | null;
    baseUnitsPerPackage?: string | null;
  } | null;
  /** QĐ-02: pieces per carton of the newest lot in use, sent only when the line has no packaging snapshot. */
  fallbackPiecesPerCarton?: string | number | null;
  /** Carton unit code of that same lot. */
  fallbackPackageUnit?: string | null;
  productSpec?: ProductSpecInfo | null;
  priceUnitsPerBase?: string | null;
  priceUnit?: string | null;
  unitPurchasePrice?: string | null;
  lineAmount?: string | null;
  note?: string | null;
}

export interface PurchaseOrderListItem {
  id: string;
  documentNo: string;
  createdAt: string | null;
  expectedOn: string | null;
  workflowStatus: string;
  sourceMode?: PurchaseOrderSourceMode;
  canManage?: boolean;
  supplier?: {
    id: string;
    code: string;
    name: string;
  } | null;
  warehouse?: {
    id: string;
    code: string;
    name: string;
  } | null;
  lineCount: number;
  linePreview: PurchaseOrderLinePreview[];
}

export interface PurchaseOrderDetail extends Omit<PurchaseOrderListItem, 'lineCount' | 'linePreview'> {
  version: number;
  replenishmentRequestId?: string | null;
  outstandingStatus: 'YES' | 'NO' | 'UNKNOWN';
  totalAmount?: string | null;
  currency?: string | null;
  lines: PurchaseOrderLinePreview[];
  draftEdit?: {
    sourceMode?: PurchaseOrderSourceMode;
    products?: DirectPurchaseOrderOptionProduct[];
    lines: PurchaseOrderDraftLine[];
  } | null;
  /** DRAFT, or OPEN with no arrival/receipt/closure yet (server-computed). */
  cancellable?: boolean;
  /** OPEN with no live arrival, receipt or closure, and an approved source request (server-computed). */
  returnableToDraft?: boolean;
  /** CLOSED with outstanding unreceived quantity after a receipt reversal (server-computed). */
  reopenable?: boolean;
  /** A draft inspection or draft receipt is still open on this PO (server-computed). */
  hasOpenReceivingWork?: boolean;
  /** A draft inspection is open; the server refuses to close the remainder until it is confirmed or cancelled. */
  hasDraftInspection?: boolean;
}

export interface PurchaseOrderDraftLine {
  id: string;
  rrLineId?: string | null;
  approvalId?: string | null;
  productId?: string | null;
  enteredQty: string;
  enteredUomCode: string | null;
  baseUnitsPerUnit?: string;
  baseUnitSnapshot?: string;
  enteredUomIsCarton?: boolean;
  enteredUomAreaMm2?: string | null;
  /** Omitted for roles that cannot see purchase prices. */
  priceUnit?: string | null;
  unitPurchasePrice?: string | null;
  note?: string | null;
}

export interface ListPurchaseOrdersParams {
  page?: number;
  limit?: number;
  search?: string;
  supplierId?: string;
  warehouseId?: string;
  status?: string;
  createdFrom?: string;
  createdTo?: string;
  expectedFrom?: string;
  expectedTo?: string;
  outstanding?: 'YES' | 'NO' | 'UNKNOWN';
}

export interface ListPurchaseOrdersResponse {
  items: PurchaseOrderListItem[];
  total: number;
  page: number;
  limit: number;
}

export interface CreatePurchaseOrderLineInput {
  id?: string;
  rrLineId?: string;
  approvalId?: string;
  productId?: string;
  enteredQty: string;
  uomCode?: string;
  priceUnit: string;
  unitPurchasePrice: string;
  note?: string;
}

export interface CreatePurchaseOrderInput {
  warehouseId: string;
  supplierId: string;
  currency?: string;
  expectedOn?: string;
  creationKey: string;
  lines: CreatePurchaseOrderLineInput[];
}

export interface CreatePurchaseOrderResult {
  id: string;
  version: number;
  workflowStatus: string;
  operationId: string;
  replayed: boolean;
}

export interface PurchaseOrderCommandInput {
  id: string;
  expectedVersion: number;
  operationKey: string;
}

export interface CancelPurchaseOrderInput extends PurchaseOrderCommandInput {
  reason: string;
}

export interface ReopenPurchaseOrderInput extends PurchaseOrderCommandInput {
  reason: string;
}

export interface ClosePurchaseOrderRemainderInput extends PurchaseOrderCommandInput {
  reason: string;
  evidenceIds?: string[];
  lines: Array<{ poLineId: string; qtyBase: string }>;
}

export interface ReschedulePurchaseOrderInput {
  id: string;
  expectedVersion: number;
  operationKey?: string;
  expectedOn: string;
  reason: string;
}

export interface ReceivingSummaryQuantity {
  lineId: string;
  orderedQtyBase: string;
  receivedQtyBase: string;
  cancelledQtyBase: string;
  outstandingQtyBase: string;
  openDraftCommitmentQtyBase: string;
  acceptanceHeadroomQtyBase: string;
  snapshot?: {
    _id: string;
    lineNo: number;
    productId: string;
    productSkuSnapshot?: string;
    productNameSnapshot?: string;
    productSpec?: ProductSpecInfo | null;
    packagingSnapshot?: { packageUnit?: string; baseUnitsPerPackage?: string } | null;
    baseUnitSnapshot?: string;
    qtyBase: string;
    priceUnit?: string;
    priceUnitsPerBase?: string;
    unitPurchasePrice?: string;
    lineAmount?: string;
    note?: string | null;
    [key: string]: unknown;
  };
}

export interface ReceivingSummaryDocumentLine {
  poLineId: string | null;
  qtyBase: string;
}

export interface ReceivingSummaryDocument {
  kind: 'INSPECTION' | 'GR_PURCHASE' | 'CUSTODY_RECEIPT';
  id: string;
  documentNo: string;
  workflowStatus: string;
  occurredAt?: string | null;
  createdAt: string;
  lines: ReceivingSummaryDocumentLine[];
}

export interface ReceivingSummaryData {
  purchaseOrder: {
    id: string;
    documentNo: string;
    workflowStatus: string;
    version: number;
  };
  poVersion: number;
  computedAt: string;
  quantities: ReceivingSummaryQuantity[];
  documents: ReceivingSummaryDocument[];
  tripCount: number;
  openWork: {
    draftInspections: number;
    draftReceipts: number;
  };
}

export interface UpdatePurchaseOrderInput extends PurchaseOrderCommandInput {
  warehouseId: string;
  supplierId: string;
  currency?: string;
  expectedOn?: string;
  lines: CreatePurchaseOrderLineInput[];
}
