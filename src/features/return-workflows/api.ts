import { mapDocument, mapOptions, mapTrace } from './mapping';
import { baseApi } from '@shared/lib';
export type QuantityProgress = { awaitingArrival?: string; shortClosed?: string; requested: string; inspected?: string; accepted?: string; received?: string; handedBack?: string; handbackAvailable?: string; custodyRemaining?: string; agreed?: string; dispatched?: string; acknowledged?: string; processed?: string; remaining: string; proposable?: string };
export type Entity = { packageUnit?: string; packagingSnapshot?: { packageUnit?: string; baseUnitsPerPackage?: string }; baseUnitsPerPackage?: string; baseUnitsPerUnit?: string; enteredUnit?: string; wholeBaseUnits?: boolean; lotCode?: string; baseUnitSnapshot?: string; balanceId?: string; locationType?: string; holdingPointId?: string; batchId?: string; qualityStatus?: string; quantityBase?: string; ownerType?: string; ownerId?: string; _id: string; code?: string; name?: string; kind?: string; warehouseId?: string; accountId?: string; locationId?: string; lotId?: string; ownerPartyId?: string; qtyBase?: string; qualityCode?: string; documentNo?: string; documentId?: string; productNameSnapshot?: string; productId?: string; basePerUnit?: string; version?: number; manufacturerLot?: string };
export type Line = Entity & { lineNo?: number; inspectionId?: string; productSku?: string; productImageUrl?: string; sourceBinCode?: string; sourcePhysicalQty?: string; destinationLocationId?: string; sources?: { subjectCollection: string; documentId: string; itemId?: string }[]; progress?: QuantityProgress; remainingQtyBase?: string; baseUnitsPerPackage?: string; holderName?: string; qtyBase: string; productId: string; lotId?: string; details?: Record<string, string> };
export type Evidence = { originalName?: string; _id?: string; id?: string; mediaType: string; uploadedAt?: string };
export type ReceivableLine = { lineId: string; remainingQtyBase: string; allowedQualities: ('GOOD' | 'DAMAGED' | 'BLOCKED')[]; packagingCondition?: string };
export type WorkflowCommandResult = { id?: string; documentId?: string; _id?: string; ownerRevision?: number; resultRefs?: { documentType: string; documentId: string }[] };
export type ReturnDraftReviewRow = { lineId: string; received?: string; claimed?: string; available?: string; sourceAvailable?: string; physical?: string; reserved?: string };
export type SupplierInspectionPart = { qtyBase: string; condition: string; qualityCode?: string; packagingCondition?: string };
export type SupplierInspection = {
  _id: string; status: 'DRAFT' | 'CONFIRMED' | 'DISPATCHED' | 'CANCELLED'; note: string;
  inspectedAt?: string;
  evidenceIds: string[]; draftDispatchIds?: string[]; dispatchIds?: string[]; reversedDispatchIds?: string[]; lines: (SupplierInspectionPart & { itemId: string; parts?: SupplierInspectionPart[] })[];
};
export type CustomerInspection = {
  _id: string; returnVersion?: number; replacesReturnVersion?: number; returnLineId: string; inspectionNo?: number; inspectedAt?: string; inspectedBy?: string;
  portions: { quantityBase?: string; qualityCode?: string; packagingCondition?: string; eligibilityStatus: string; damageCause: string; reason: string; evidenceIds?: string[] }[];
};
export type ReturnInspectionStatus = 'WAITING' | 'DRAFT' | 'CONFIRMED' | 'DISPATCHED' | 'CANCELLED';
export type ReturnInspectionFlow = 'CUSTOMER' | 'STORE' | 'CUSTODY' | 'MIXED';
export type ReturnInspectionRow = {
  returnId: string; returnNo: string; inspectionId?: string; sequence?: number; flow: ReturnInspectionFlow;
  status: ReturnInspectionStatus; warehouseId: string; warehouseCode?: string; warehouseName?: string;
  recordedAt?: string; lineCount: number; editMode?: 'inspect' | 'reassess' | 'supplier';
  nextAction?: 'OPEN_RECEIPT_DRAFT' | 'OPEN_DISPATCH_DRAFT' | 'REVIEW_REVERSED_RECEIPT' | 'REVIEW_REVERSED_DISPATCH' | 'REPLACE_INSPECTION';
  postingDraftId?: string;
};
export type WorkflowDocument = { evidenceIds?: string[];
  sourceDocuments?: { id: string; documentNo: string; kind: 'PURCHASE' | 'CUSTODY_RECEIPT' }[];
  canWithdraw?: boolean;
  relatedStocktake?: { id: string; documentNo: string };
  correctionInProgress?: boolean;
  inspectionCorrection?: { inspectionVersion: number; reason?: string; blockers: { id: string; documentNo: string; status: 'DRAFT' | 'POSTED' }[] };
  inspectionCorrections?: { returnVersion: number; reason: string }[];
  retiredInspectionLines?: Line[];
  arrivalLineIds?: string[];
  canShortClose?: boolean;
  shortClosure?: { reason: string; closedAt: string; closedBy: string };
  withdrawBlock?: 'INSPECTION' | 'AGREEMENT';
  canReassess?: boolean;
  hasPendingReassessment?: boolean;
  inspections?: CustomerInspection[];
  pendingInspection?: { reassess: boolean; savedAt?: string; note: string; custodyLocationId?: string; evidenceIds: string[];
    lines: ({ [key: string]: unknown } & { returnLineId: string; qtyReceived: string; portions?: { packagingState: string; measuredVolumeMm3?: string }[] })[] };
 requestReview?: { decision: 'APPROVE' | 'REVISE'; reason: string; decidedAt: string };
 preDispatchInspections?: SupplierInspection[]; canEditDraft?: boolean; sourceOrders?: { id: string; documentNo: string }[]; sourceIssues?: { id: string; documentNo: string }[]; canCloseSupplierReturn?: boolean; warehouseName?: string; counterpartyName?: string; receivableLines?: ReceivableLine[]; assessmentHistory?: { returnLineId: string; inspectionNo?: number; inspectedAt?: string; inspectedBy?: string; quantityBase?: string; qualityCode?: string; packagingCondition?: string; eligibilityStatus: string; reason: string }[]; acknowledgements?: WorkflowDocument[]; items?: Line[]; _id: string; documentNo: string; documentKind: string; workflowStatus: string; version: number; createdAt?: string; occurredAt?: string; note?: string; header?: Record<string, string>; lines?: Line[]; evidence?: Evidence[]; unresolvedQty?: string; dispositions?: { document: WorkflowDocument; lines: Line[]; approval?: { reason: string; decision: string } }[]; linkedDocuments?: { relationCode: string; document?: WorkflowDocument; lines?: Line[] }[]; assessments?: { returnLineId: string; eligibilityStatus: string; damageCause: string; assessmentReason: string }[]; history?: { _id?: string; action: string; eventAt: string; details: string; actorSnapshot?: { username?: string } }[]; agreements?: { itemId: string; agreedQtyBase: string; verifiedBy: string; verifiedByName?: string; verifiedAt: string; version: number }[] };
export type WorkflowOptions = { holds?: Entity[]; warehouses: Entity[]; locations: Entity[]; balances: Entity[]; accounts: Entity[]; lots: Entity[]; conversions: Entity[]; parties: Entity[]; sourceDocuments: WorkflowDocument[]; sourceLines: Line[]; permissions: string[] };
export type LookupKind = 'customers' | 'suppliers' | 'parties' | 'lots' | 'locations' | 'balances' | 'sources' | 'documents' | 'document-lines' | 'evidence' | 'stocktakes' | 'holds' | 'return-orders';
export type LookupRow = Entity & { salesOrderId?: string; lockedByStocktake?: boolean; documentKind?: string; sourceKind?: string; referenceNo?: string; customerId?: string; customerName?: string; customerPhone?: string; supplierId?: string; unit?: string; locationCode?: string; productCode?: string; productImageUrl?: string; availableQty?: string | null; sourceAvailableQty?: string; workflowStatus?: string;
  returnAllowance?: { basis: 'RECEIVED' | 'ISSUE' | 'HISTORICAL'; basisQty: string; claimedQty: string };
  warehouseIds?: string[];
  sourceLots?: { lotId: string; manufacturerLot: string; quantityBase: string; baseUnitsPerPackage?: string; packageUnit?: string; claimedQty?: string; availableQty: string }[];
};
export type LookupFilters = { salesOrderId?: string; withoutSalesOrder?: 'true'; warehouseId?: string; customerId?: string; supplierId?: string; lotId?: string; balanceId?: string; documentId?: string; purpose?: 'customer-returns' | 'failed-deliveries' | 'supplier-returns' | 'defects' | 'external-references'; sourceKind?: 'RECEIPT' | 'ISSUE' | 'TRANSFER' | 'CUSTOMER_RETURN'; locationKinds?: string };
export type TraceSection = 'documents' | 'movements' | 'reservations' | 'evidence' | 'history';
export type TraceRecord = Record<string, unknown> & { _id: string; recordType?: 'CUSTOMER_RETURN_REQUEST' | 'CUSTOMER_RETURN_RECEIPT' };
type Envelope<T> = { data: T; message: string; meta?: { total: number; page: number; limit: number } };
type TraceResult = { lot: Entity; documents: WorkflowDocument[]; lines: Line[]; history: { action: string; eventAt: string }[]; movements: { _id: string; qtyBase: string; fromBefore?: string; fromAfter?: string; toBefore?: string; toAfter?: string }[]; reservations: { _id: string; qtyBase: string; status: string }[]; evidence: { _id: string; uploadedAt: string }[] };
export const workflowApi = baseApi.injectEndpoints({ endpoints: (build) => ({
  returnInspections: build.query<{ items: ReturnInspectionRow[]; total: number }, {
    page: number; search?: string; warehouseId?: string; flow?: ReturnInspectionFlow; status?: ReturnInspectionStatus;
  }>({
    query: params => ({ url: '/return-workflows/inspections', params: { ...params, limit: 10 } }),
    transformResponse: (r: Envelope<ReturnInspectionRow[]>) => ({ items: r.data, total: r.meta?.total ?? r.data.length }),
    providesTags: ['ReturnWorkflows'],
  }),
  workflowList: build.query<{ items: WorkflowDocument[]; total: number }, { resource: string; search?: string; page: number; limit?: number; filters?: Record<string, string> }>({
    query: ({ resource, filters, limit = 25, ...params }) => ({ url: `/${resource}`, params: { ...params, ...filters, limit } }),
    transformResponse: (r: Envelope<WorkflowDocument[]>) => ({ items: r.data, total: r.meta?.total ?? r.data.length }),
    providesTags: ['ReturnWorkflows'],
  }),
  workflowDetail: build.query<WorkflowDocument, { resource: string; id: string }>({ query: ({ resource, id }) => `/${resource}/${id}`, transformResponse: (r: Envelope<WorkflowDocument>) => mapDocument(r.data), providesTags: ['ReturnWorkflows'] }),
  returnDraftReview: build.query<ReturnDraftReviewRow[], { resource: string; id: string }>({
    query: ({ resource, id }) => `/${resource}/${encodeURIComponent(id)}/draft/review`,
    transformResponse: (response: Envelope<ReturnDraftReviewRow[]>) => response.data,
  }),
  returnReversalPreflight: build.query<{ eligible: boolean; version: number; reason?: string }, { resource: string; id: string; documentId: string }>({
    query: ({ resource, id, documentId }) => ({ url: `/${resource}/${encodeURIComponent(id)}/reversal-preflight`, params: { documentId } }),
    transformResponse: (r: Envelope<{ eligible: boolean; version: number; reason?: string }>) => r.data,
  }),
  workflowOptions: build.query<WorkflowOptions, void>({ query: () => ({ url: '/return-workflows/options', params: { compact: 'true' } }), transformResponse: (r: Envelope<Parameters<typeof mapOptions>[0]>) => mapOptions(r.data), providesTags: ['ReturnWorkflows'] }),
  workflowLookup: build.query<{ items: LookupRow[]; total: number }, LookupFilters & { kind: LookupKind; page: number; search?: string }>({ query: params => ({ url: '/return-workflows/lookup', params: { ...params, limit: 10 } }), transformResponse: (r: Envelope<LookupRow[]>) => ({ items: r.data, total: r.meta?.total || 0 }), providesTags: ['ReturnWorkflows'] }),
  workflowReferenceContext: build.query<{ id: string; version: number; warehouseId: string; canUpload: boolean }, string>({ query: id => `/return-workflows/${id}/context`, transformResponse: (r: Envelope<{ id: string; version: number; warehouseId: string; canUpload: boolean }>) => r.data, providesTags: ['ReturnWorkflows'] }),
  workflowCommand: build.mutation<Envelope<WorkflowCommandResult>, { path: string; body: unknown }>({ query: ({ path, body }) => ({ url: `/${path}`, method: 'POST', body }), invalidatesTags: (_result, _error, { path }) => path.startsWith('goods-issues') ? ['Orders', 'NativeStock', 'ReturnWorkflows'] : path.startsWith('supplier-returns') ? ['Orders', 'ReturnWorkflows', 'PurchaseOrders', 'NativeStock', 'WarehouseLocations', 'Lots'] : ['ReturnWorkflows', 'NativeStock', 'WarehouseLocations', 'Lots'] }),
  workflowTrace: build.query<TraceResult, string>({ query: (id) => `/lots/${id}/trace`, transformResponse: (r: Envelope<Parameters<typeof mapTrace>[0]>) => mapTrace(r.data), providesTags: ['ReturnWorkflows'] }),
  workflowTraceRecords: build.query<{ items: TraceRecord[]; lot: Entity; total: number }, { id: string; section: TraceSection; page: number }>({ query: ({ id, ...params }) => ({ url: `/lots/${id}/trace/records`, params: { ...params, limit: 10 } }), transformResponse: (r: Envelope<{ items: TraceRecord[]; lot: Entity }>) => ({ ...r.data, total: r.meta?.total || 0 }), providesTags: ['ReturnWorkflows'] }),
  workflowTraceEvidence: build.query<{ url: string }, { id: string; evidenceId: string }>({ query: ({ id, evidenceId }) => `/lots/${id}/trace/evidence/${evidenceId}`, transformResponse: (r: Envelope<{ url: string }>) => r.data }),
  workflowEvidence: build.query<{ url: string }, { id: string; evidenceId: string }>({ query: ({ id, evidenceId }) => `/return-workflows/${id}/evidence/${evidenceId}`, transformResponse: (r: Envelope<{ url: string }>) => r.data }),
}) });
export const { useReturnInspectionsQuery, useReturnReversalPreflightQuery, useWorkflowListQuery, useWorkflowDetailQuery, useWorkflowOptionsQuery, useWorkflowLookupQuery, useWorkflowReferenceContextQuery, useWorkflowCommandMutation, useWorkflowTraceQuery, useWorkflowTraceRecordsQuery, useLazyWorkflowEvidenceQuery, useLazyWorkflowTraceEvidenceQuery } = workflowApi;
export const { useLazyReturnDraftReviewQuery } = workflowApi;
