export type ReplenishmentWorkflowStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'APPROVED'
  | 'CLOSED'
  | 'REJECTED'
  | 'CANCELLED';

export type ReplenishmentApprovalDecision =
  | 'APPROVE'
  | 'REJECT'
  | 'REVISE'
  | 'NONE';

export type ReplenishmentTriggerType =
  | 'SALES_SHORTAGE'
  | 'STOCK_THRESHOLD'
  | 'STOCKTAKE_LOW_STOCK'
  | 'MANUAL_OTHER';

export interface UserReference {
  id: string;
  fullName: string | null;
}

export interface WarehouseReference {
  id: string;
  code: string | null;
  name: string | null;
}

export interface UomReference {
  id: string;
  code: string | null;
  name: string | null;
  isCarton?: boolean | null;
  /** mm² of one unit; set only for area units (M2). */
  areaMm2?: string | null;
}

export interface ProductReference {
  id: string;
  sku: string | null;
  name: string | null;
  isActive: boolean | null;
  imageUrl?: string | null;
  wholeBaseUnits?: boolean;
}

export interface ReplenishmentApprovalDTO {
  id: string;
  documentVersion: number;
  isForCurrentVersion: boolean;
  decisionKind: string;
  decision: 'APPROVE' | 'REJECT' | 'REVISE';
  requestedBy: UserReference | null;
  decidedBy: UserReference | null;
  decidedAt: string | null;
  reason: string | null;
  lines?: Array<{
    lineId: string;
    approvedQtyBase: string | null;
    outcome: string;
    reason?: string | null;
  }>;
}

export interface ReplenishmentLinePreviewDTO {
  id: string;
  lineNo: number;
  product: ProductReference;
  enteredQty: string;
  enteredUom: UomReference | null;
  conversionId: string;
  conversionVersion: number | null;
  conversionSnapshot: string | null;
  qtyBase: string;
  baseUom: UomReference | null;
  /** Lot chosen on the RR; the PO does not carry it (QĐ-03, 03/12/2026). */
  lot?: { id: string; manufacturerLot: string; piecesPerCarton?: number | null } | null;
  packagingSnapshot?: {
    packageUnit?: string;
    baseUnitsPerPackage?: string;
  } | null;
  /** QĐ-02: pieces per carton of the newest lot in use, sent only when the line has no packaging snapshot. */
  fallbackPiecesPerCarton?: string | number | null;
  /** Carton unit code of that same lot (plan "Đơn vị tính lấy từ danh mục", Phần 2). */
  fallbackPackageUnit?: string | null;
}

export interface ReplenishmentListItem {
  id: string;
  documentNo: string;
  workflowStatus: ReplenishmentWorkflowStatus;
  version: number;
  warehouse: WarehouseReference;
  createdBy: UserReference | null;
  createdAt: string;
  neededOn: string;
  lineCount: number;
  linePreview: ReplenishmentLinePreviewDTO[];
  latestDecision: ReplenishmentApprovalDTO | null;
  hasPurchaseOrder?: boolean;
  poCreated?: boolean;
  hasRemainingForPo?: boolean;
  /** Draft returned by the reviewer with "request changes". */
  needsRevision?: boolean;
}

export interface ListReplenishmentsParams {
  page?: number;
  limit?: number;
  search?: string;
  warehouseId?: string;
  createdBy?: string;
  status?: ReplenishmentWorkflowStatus;
  approvalDecision?: ReplenishmentApprovalDecision;
  hasPurchaseOrder?: boolean;
  poCreated?: boolean;
  hasRemainingForPo?: boolean;
  createdFrom?: string;
  createdTo?: string;
}

export interface ListReplenishmentsResponse {
  items: ReplenishmentListItem[];
  total: number;
  page: number;
  limit: number;
}

export interface ReplenishmentSourceReference {
  lineId?: string;
  id?: string;
  documentKind: 'SALES_ORDER' | 'ISSUE_REQUEST' | 'STOCKTAKE' | 'PO';
  access: 'READABLE' | 'UNAVAILABLE';
  document?: {
    id: string;
    documentKind: string;
    access: 'READABLE';
    documentNo?: string;
    workflowStatus?: string;
    version?: number;
  };
  documentNo?: string;
  workflowStatus?: string;
  version?: number;
}

export interface ReplenishmentEvaluationSnapshot {
  evaluationKey: string | null;
  evaluatedAt: string | null;
  suggestedQtyBase: string | null;
  availableQtyBase: string | null;
  otherWarehouseCoverageQtyBase: string | null;
  remainingDemandQtyBase: string | null;
  reservedForDemandQtyBase: string | null;
  onHandCoverageQtyBase: string | null;
  incomingCoverageQtyBase: string | null;
  pendingRequestCoverageQtyBase: string | null;
  minimumQtyBase: string | null;
  targetQtyBase: string | null;
}

export interface ReplenishmentCurrentStock {
  warehouseId: string;
  productId: string;
  scope: 'PRODUCT_WAREHOUSE';
  baseUom: UomReference | null;
  availableQtyBase: string | null;
  computedAt: string | null;
}

export interface ReplenishmentLineDetail extends ReplenishmentLinePreviewDTO {
  enteredUnit?: string;
  lotId?: string;
  sourceInput?: ReplenishmentSourceInput;
  approvedQtyBase: string | null;
  reasonNote: string | null;
  quantityAdjustmentReason: string | null;
  independentNeedConfirmed?: boolean | null;
  independentNeedReason?: string | null;
  source: {
    triggerType: ReplenishmentTriggerType | null;
    sourceSalesOrderLineId?: string | null;
    sourceIssueRequestLineId?: string | null;
    sourceStocktakeId?: string | null;
    policyId?: string | null;
    sourceSalesOrderVersion?: number | null;
    sourceIssueRequestVersion?: number | null;
    sourceStocktakeVersion?: number | null;
    policyVersion?: number | null;
    references: ReplenishmentSourceReference[];
  };
  evaluationSnapshot: ReplenishmentEvaluationSnapshot;
  currentStock: ReplenishmentCurrentStock;
}

export interface ReplenishmentDetail {
  id: string;
  documentNo: string;
  workflowStatus: ReplenishmentWorkflowStatus;
  version: number;
  warehouse: WarehouseReference;
  createdBy: UserReference | null;
  createdAt: string;
  neededOn: string;
  updatedAt: string | null;
  submittedBy: UserReference | null;
  submittedAt: string | null;
  triggerReason: string | null;
  note: string | null;
  cancelReason?: string | null;
  cancelledAt?: string | null;
  cancelledBy?: UserReference | null;
  closureReason?: string | null;
  closedAt?: string | null;
  closedBy?: UserReference | null;
  lines: ReplenishmentLineDetail[];
  latestDecision: ReplenishmentApprovalDTO | null;
  approvalHistory: ReplenishmentApprovalDTO[];
  reservations: Array<{
    id: string;
    demandLineId: string;
    canonicalSalesOrderLineId: string;
    qtyBase: string;
    status: string;
  }>;
  allocations: Array<{
    id: string;
    demandLineId: string;
    canonicalSalesOrderLineId: string;
    qtyBase: string;
    status: string;
    supply: {
      lineId?: string;
      document?: {
        id: string;
        documentKind: string;
        access: 'READABLE';
        documentNo?: string;
        workflowStatus?: string;
        version?: number;
      };
      access: 'READABLE' | 'UNAVAILABLE';
    };
  }>;
  purchaseReferences: Array<{
    id: string;
    documentKind: 'PO';
    access: 'READABLE' | 'UNAVAILABLE';
    documentNo?: string;
    workflowStatus?: string;
    version?: number;
  }>;
  sourceLineLinks: Array<{
    id: string;
    relationCode: string;
    sourceLineId: string;
    replenishmentLineId: string;
    linkedQtyBase: string;
  }>;
  purchaseLineLinks: Array<{
    id: string;
    replenishmentLineId: string;
    purchaseLineId: string;
    linkedQtyBase: string;
    receivedQtyBase?: string;
    /** Base units by which this whole-carton line lets the RR line total pass its approval (strictly less); "0" otherwise. */
    roundingAllowanceQtyBase?: string;
    purchaseOrder: {
      id: string;
      documentKind: string;
      access: 'READABLE' | 'UNAVAILABLE';
      documentNo?: string;
      workflowStatus?: string;
      version?: number;
    } | null;
  }>;
  sourceDocumentLinks: Array<{
    relationCode: string;
    source: {
      id: string;
      documentKind: string;
      access: 'READABLE';
      documentNo?: string;
      workflowStatus?: string;
      version?: number;
    } | null;
  }>;
  submissionHistoryAvailable?: boolean;
  submissionCount?: number;
}

export interface ReplenishmentSourceInput {
  triggerType: ReplenishmentTriggerType;
  documentType?: 'sales_orders' | 'warehouse_issue_requests' | 'stocktakes';
  documentId?: string;
  itemId?: string;
  version?: number;
}

export interface ReplenishmentEvaluation {
  lineNo: number;
  productId: string;
  source: ReplenishmentSourceInput;
  availableQtyBase: string;
  minimumQtyBase: string | null;
  targetQtyBase: string | null;
  pendingRequestQtyBase: string;
  relatedRequests: Array<{ id: string; documentNo: string; workflowStatus: string; qtyBase: string }>;
  incomingQtyBase: string;
  incomingPurchaseOrders: Array<{ id: string; documentNo: string; workflowStatus: string; expectedOn: string | null; outstandingQtyBase: string }>;
  otherWarehouseAvailableQtyBase: string;
  restrictedOtherWarehouseQtyBase: string;
  otherWarehouseOptions: Array<{ warehouseId: string; qtyBase: string }>;
  warnings: Array<'OPEN_REQUEST' | 'INCOMING_PO' | 'STOCK_SUFFICIENT'>;
  warningRequired: boolean;
  evaluatedAt: string;
}

export type ReplenishmentSuggestionBasis = 'SALES_SHORTAGE' | 'MIN_STOCK';

export type ReplenishmentSuggestionStatus =
  | 'OK'
  | 'NO_THRESHOLD'
  | 'SOURCE_UNAVAILABLE'
  | 'PRODUCT_INACTIVE';

export interface ReplenishmentSuggestionLineInput {
  productId: string;
  source?: ReplenishmentSourceInput;
}

export interface SuggestReplenishmentInput {
  warehouseId: string;
  requestId?: string;
  lines: ReplenishmentSuggestionLineInput[];
}

export interface ReplenishmentLineSuggestion {
  lineNo: number;
  productId: string;
  basis: ReplenishmentSuggestionBasis;
  suggestedQtyBase: string | null;
  availableQtyBase: string | null;
  minimumQtyBase: string | null;
  status: ReplenishmentSuggestionStatus;
}

export interface LineSuggestionState {
  loading: boolean;
  suggestion?: ReplenishmentLineSuggestion;
  error?: boolean;
}

export interface EvaluationAcknowledgment {
  lineId: string;
  independentNeedConfirmed?: boolean;
  independentNeedReason?: string;
  evaluationKey?: string;
}

export interface CreateReplenishmentLineInput {
  productId: string;
  enteredUnit: string;
  lotId?: string;
  source?: ReplenishmentSourceInput;
  independentNeedConfirmed?: boolean;
  independentNeedReason?: string;
  enteredQty: string;
  /** null clears the saved reason on update. */
  reasonNote?: string | null;
}

export interface CreateReplenishmentInput {
  action: 'SAVE_DRAFT' | 'SUBMIT';
  creationKey: string;
  warehouseId: string;
  neededOn: string;
  triggerReason: string;
  note?: string;
  lines: CreateReplenishmentLineInput[];
}

export interface UpdateReplenishmentLineInput extends CreateReplenishmentLineInput {
  id?: string;
}

export interface UpdateReplenishmentInput {
  id: string;
  expectedVersion: number;
  operationKey: string;
  warehouseId: string;
  neededOn: string;
  triggerReason: string;
  note?: string;
  lines: UpdateReplenishmentLineInput[];
}

export interface SubmitReplenishmentInput {
  evaluations?: EvaluationAcknowledgment[];
  id: string;
  expectedVersion: number;
  operationKey: string;
}

export interface ReviewReplenishmentLineInput {
  lineId: string;
  approvedQtyBase?: string;
  reason?: string;
}

export interface ReviewReplenishmentInput {
  evaluations?: EvaluationAcknowledgment[];
  id: string;
  expectedVersion: number;
  operationKey: string;
  decision: 'APPROVE' | 'REJECT' | 'REVISE';
  reason: string;
  lines?: ReviewReplenishmentLineInput[];
}

export interface ReplenishmentOptionWarehouse {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
}

export interface ReplenishmentSourceOption {
  documentType: 'sales_orders' | 'warehouse_issue_requests' | 'stocktakes';
  id: string;
  documentNo?: string;
  version: number;
  items: Array<{ id: string; productId: string; label: string }>;
}

export interface ReplenishmentOptionUnit {
  id: string;
  code: string;
  name: string;
  isCarton?: boolean;
  areaMm2?: string | null;
  basePerUnit: string;
}

export interface ReplenishmentPriceUnit {
  code: string;
  name: string;
  priceUnitsPerBase: string;
}

export interface ReplenishmentOptionProduct {
  id: string;
  sku: string;
  name: string;
  baseUnit: string;
  wholeBaseUnits?: boolean;
  lengthMm?: string;
  widthMm?: string;
  imageUrls?: string[];
  units?: ReplenishmentOptionUnit[];
  priceUnits?: ReplenishmentPriceUnit[];
  /** Price unit the backend suggests for a new PO line (area unit when the product has one). */
  defaultPriceUnit?: string | null;
}

export interface ReplenishmentOptionsResponse {
  sources?: ReplenishmentSourceOption[];
  products?: ReplenishmentOptionProduct[];
  warehouses: ReplenishmentOptionWarehouse[];
}

export interface SubmissionSnapshotLine {
  lineId: string;
  lineNo: number;
  productId: string;
  productSku: string;
  productName: string;
  conversionId: string;
  conversionFactor: string;
  enteredQty: string;
  enteredUomName: string;
  qtyBase: string;
  baseUomName: string;
  reasonNote: string;
}

export interface SubmissionSnapshot {
  version: number;
  submittedAt: string;
  submittedBy: {
    id: string;
    fullName: string;
  };
  warehouse: {
    id: string;
    code: string;
    name: string;
  };
  neededOn: string;
  triggerReason: string;
  lines: SubmissionSnapshotLine[];
}

export interface SubmissionItemDTO {
  version: number;
  submittedAt: string;
  submittedBy: {
    id: string;
    fullName: string;
  };
  approval?: ReplenishmentApprovalDTO | null;
}

export interface SubmissionDetailDTO {
  available: boolean;
  availabilityStatus: 'AVAILABLE' | 'UNAVAILABLE';
  snapshot: SubmissionSnapshot | null;
  approval: ReplenishmentApprovalDTO | null;
}

/** Conversion stored on a saved draft line; form-only, never sent to the API. */
export interface SavedLineConversion {
  productId: string;
  enteredUnit: string;
  lotId?: string;
  factor: string;
  baseUnit?: string | null;
  isCarton?: boolean;
  areaMm2?: string | null;
  packagingSnapshot?: { packageUnit?: string | null; baseUnitsPerPackage?: string | null } | null;
}

export interface ReplenishmentLotOption {
  id: string;
  manufacturerLot: string;
  piecesPerCarton: number;
}

export interface GetReplenishmentSourceOptionsParams {
  type: 'stocktakes' | 'saleorders';
  productId?: string;
  warehouseId?: string;
  requestId?: string;
  page?: number;
  limit?: number;
}

export interface ReplenishmentSourceDocItem {
  id?: string;
  productId: string;
  label: string;
}

export interface ReplenishmentSourceDocument {
  id: string;
  documentNo: string;
  documentType: 'stocktakes' | 'sales_orders';
  version: number;
  warehouseId?: string;
  items: ReplenishmentSourceDocItem[];
}

export interface ReplenishmentSourceOptionsResponse {
  items: ReplenishmentSourceDocument[];
  total: number;
  page: number;
  limit: number;
}

export interface DraftLine extends CreateReplenishmentLineInput {
  id?: string;
  _rowKey?: string;
  sourceChoice?: string;
  savedConversion?: SavedLineConversion;
  selectedLotPiecesPerCarton?: string | null;
  sourceDocInfo?: {
    documentNo: string;
    documentType: "stocktakes" | "sales_orders";
    itemLabel?: string;
  };
}

export interface DraftValues {
  warehouseId: string;
  neededOn: string;
  triggerReason: string;
  note?: string;
  lines: DraftLine[];
}

export type DraftHeaderField =
  | "warehouseId"
  | "neededOn"
  | "triggerReason"
  | "note";

export type DraftLineField =
  | "productId"
  | "source"
  | "enteredUnit"
  | "enteredQty"
  | "lotId"
  | "reasonNote";

export interface SourceSelectionResult {
  source: ReplenishmentSourceInput;
  docInfo: {
    documentNo: string;
    documentType: "stocktakes" | "sales_orders";
    itemLabel?: string;
  };
}
