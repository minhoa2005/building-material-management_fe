import { baseApi } from '@shared/lib';
import type { ApiResponse } from './purchaseOrdersApi';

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
  packagingCondition: 'SEALED' | 'OPENED' | 'TORN' | 'UNKNOWN';
  handlingNote?: string;
}

export interface PutawayLineProgress {
  receivedQtyBase?: string;
  placedQtyBase?: string;
  claimedQtyBase?: string;
  unplacedQtyBase?: string;
  unplannedQtyBase?: string;
  placementVersion?: number;
}

export interface ReceivingDocumentLine {
  _id: string;
  lineNo?: number;
  productId?: string;
  productNameSnapshot?: string;
  productSkuSnapshot?: string;
  enteredUomCodeSnapshot?: string;
  lotLabelSnapshot?: string;
  enteredQty: string;
  qtyBase: string;
  lotId: string;
  details: IntakeLine & {
    qualityCode: IntakeLine['qualityCode'];
    receivingLocationId?: string;
    inspectionLineId?: string;
  };
  putaway?: PutawayLineProgress;
}

export interface ReceivingDocumentCapabilities {
  writeWarehouse?: boolean;
  edit?: boolean;
  confirm?: boolean;
  post?: boolean;
  cancel?: boolean;
  reversePreflight?: boolean;
  planPutaway?: boolean;
}

export interface ReceivingDocument {
  _id: string;
  documentNo: string;
  workflowStatus: string;
  version: number;
  createdAt?: string;
  updatedAt?: string;
  reversed?: boolean;
  capabilities?: ReceivingDocumentCapabilities;
  header: {
    arrivedAt?: string;
    deliveryReference?: string;
    delivererName?: string;
    delivererContact?: string;
    purchaseOrderId: string;
    poInspectionId?: string;
    warehouseId?: string;
    supplierId?: string;
    sourcePoVersion?: number;
  };
  lines?: ReceivingDocumentLine[];
  goodsReceiptId?: string | null;
  custodyReceiptIds?: string[];
  custodyDecisionId?: string;
  kind?: 'PURCHASE' | 'TRANSFER';
  transferId?: string;
  dispatchId?: string;
}

export interface PutawayContextLine extends ReceivingDocumentLine {
  receivedQtyBase?: string;
  placedQtyBase?: string;
  claimedQtyBase?: string;
  unplacedQtyBase?: string;
  unplannedQtyBase?: string;
  placementVersion?: number;
  quantityState?: 'INCOMPLETE';
  sourceBalanceId: string | null;
  sourceBalanceVersion: number | null;
}

export interface PutawayTaskSummary {
  _id: string;
  documentNo: string;
  workflowStatus: 'OPEN' | 'PARTIAL' | 'CONFIRMED' | 'CANCELLED' | string;
  version: number;
  createdAt?: string;
  updatedAt?: string;
  header: {
    warehouseId: string;
    taskKind: 'PUTAWAY' | string;
    assignedTo?: string;
    purchaseOrderId?: string;
    receiptId: string;
  };
}

export interface PutawayContext {
  receiptId: string;
  receiptVersion: number;
  locations: Array<{
    _id: string;
    code: string;
    name?: string;
    kind: string;
    allocatable?: boolean;
    isActive?: boolean;
  }>;
  tasks: PutawayTaskSummary[];
  lines: PutawayContextLine[];
}

export interface PutawayTaskLine {
  _id: string;
  lineNo?: number;
  productId: string;
  lotId: string;
  productNameSnapshot?: string;
  enteredQty: string;
  qtyBase: string;
  actualQtyBase: string;
  remainingQtyBase: string;
  details: {
    fromLocationId: string;
    toLocationId: string;
    qualityCode: string;
    sourceBalanceId: string;
    sourceBalanceVersion: number;
    ownerPartyId?: string;
    receiptLineId: string;
    placementId: string;
  };
}

export interface PutawayTaskDetail extends PutawayTaskSummary {
  lines: PutawayTaskLine[];
}

export interface ReceivingContext {
  purchaseOrder: { _id: string; version: number; workflowStatus: string };
  lines: Array<{
    _id: string;
    productId: string;
    productNameSnapshot?: string;
    conversionSnapshot: string;
  }>;
  locations: Array<{ _id: string; code: string; name?: string; kind: string }>;
  batches?: Array<{ id: string; productId: string; manufacturerLot: string; piecesPerCarton: number }>;
  quantities: Array<{
    lineId: string;
    outstandingQtyBase: string | null;
    openDraftCommitmentQtyBase: string | null;
    acceptanceHeadroomQtyBase: string | null;
  }>;
}

export interface InspectionHistoryEvent {
  _id: string;
  actorId: string;
  action: string;
  eventAt: string;
  changes?: Record<string, unknown>;
  details?: Record<string, unknown>;
}

export interface UpdateHandlingNotePayload {
  inspectionId: string;
  expectedVersion: number;
  operationKey: string;
  lineId: string;
  handlingNote: string;
}

type NativeReceivingDocument = ReceivingDocument & {
  arrival?: {
    header?: { arrivedAt?: string; deliveredBy?: string; deliveryReference?: string; purchaseOrderId?: string };
    items?: Array<{ _id: string; purchaseOrderItemId: string }>;
  };
  receipts?: Array<{ _id: string }>;
  custodyReceipts?: Array<{ _id: string }>;
  items?: Array<ReceivingDocumentLine & {
    purchaseOrderItemId?: string;
    destinationLocationId?: string;
    inspectionResult?: { qualityCode?: IntakeLine['qualityCode']; packagingCondition?: IntakeLine['packagingCondition'] };
    details?: { inspectedSourceLineId?: string; ownershipDecision?: 'ACCEPT' | 'CUSTODY' | 'REJECT' };
  }>;
};

function receivingDocumentDto(document: NativeReceivingDocument): ReceivingDocument {
  const arrival = document.arrival?.header;
  const arrivalLines = new Map(document.arrival?.items?.map(item => [item._id, item.purchaseOrderItemId]));
  return {
    ...document,
    header: {
      ...document.header,
      purchaseOrderId: document.header.purchaseOrderId ?? arrival?.purchaseOrderId ?? '',
      arrivedAt: document.header.arrivedAt ?? arrival?.arrivedAt,
      delivererName: document.header.delivererName ?? arrival?.deliveredBy,
      deliveryReference: document.header.deliveryReference ?? arrival?.deliveryReference,
    },
    goodsReceiptId: document.goodsReceiptId ?? document.receipts?.[0]?._id,
    custodyReceiptIds: document.custodyReceiptIds ?? document.custodyReceipts?.map(receipt => receipt._id),
    lines: document.lines ?? document.items?.map(item => ({
      ...item,
      details: {
        ...item.details,
        poLineId: item.details?.poLineId ?? item.purchaseOrderItemId
          ?? arrivalLines.get(item.details?.inspectedSourceLineId ?? '') ?? '',
        qualityCode: item.details?.qualityCode ?? item.inspectionResult?.qualityCode ?? 'PENDING',
        packagingCondition: item.details?.packagingCondition ?? item.inspectionResult?.packagingCondition ?? 'UNKNOWN',
        disposition: item.details?.disposition ?? (item.details?.ownershipDecision === 'CUSTODY'
          ? 'PENDING' : item.details?.ownershipDecision ?? 'ACCEPT'),
        receivingLocationId: item.details?.receivingLocationId ?? item.destinationLocationId,
      },
    })),
  };
}

export const receivingApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    purchaseReceipts: builder.query<
      ApiResponse<{ items: ReceivingDocument[]; total: number }>,
      { page: number; status?: string; purchaseOrderId?: string; warehouseId?: string }
    >({
      query: (params) => ({
        url: '/goods-receipts/purchase',
        params: { ...params, limit: 10 },
      }),
      transformResponse: (response: ApiResponse<{ items: NativeReceivingDocument[]; total: number }>) => ({
        ...response, data: { ...response.data, items: response.data.items.map(receivingDocumentDto) },
      }),
      providesTags: ['PurchaseOrders'],
    }),

    transferReceipts: builder.query<
      ApiResponse<{ items: ReceivingDocument[]; total: number }>,
      { page: number; status?: string; warehouseId?: string }
    >({
      query: (params) => ({ url: '/goods-receipts/transfer', params: { ...params, limit: 10 } }),
      transformResponse: (response: ApiResponse<{ items: Array<{
        _id: string; documentNo: string; workflowStatus: string; version: number; createdAt?: string; header: { warehouseId?: string; dispatchId?: string }; transferId?: string; transferDocumentNo?: string; dispatchId?: string; items?: Array<{ _id: string; lineNo?: number; productId?: string; productNameSnapshot?: string; enteredQty?: string; qtyBase?: string; lotId?: string; details?: { qualityCode?: 'GOOD' | 'DAMAGED' } }>;
      }>; total: number }>) => ({ ...response, data: { ...response.data, items: response.data.items.map(item => ({ _id: item._id, documentNo: item.documentNo, workflowStatus: item.workflowStatus, version: item.version, createdAt: item.createdAt, kind: 'TRANSFER' as const, transferId: item.transferId, dispatchId: item.dispatchId ?? item.header.dispatchId, header: { warehouseId: item.header.warehouseId, purchaseOrderId: '', delivererName: 'Điều chuyển liên kho', deliveryReference: item.transferDocumentNo }, lines: (item.items ?? []).map(line => ({ _id: line._id, lineNo: line.lineNo, productId: line.productId, productNameSnapshot: line.productNameSnapshot, enteredQty: line.enteredQty ?? line.qtyBase ?? '0', qtyBase: line.qtyBase ?? line.enteredQty ?? '0', lotId: line.lotId ?? '', details: { poLineId: '', lotId: line.lotId ?? '', enteredQty: line.enteredQty ?? line.qtyBase ?? '0', qualityCode: line.details?.qualityCode ?? 'GOOD', disposition: 'ACCEPT' as const, keptOnSite: false, packagingCondition: 'UNKNOWN' as const } })), })) } }),
      providesTags: ['Transfers'],
    }),

    putawayContext: builder.query<ApiResponse<PutawayContext>, string>({
      query: (receiptId) => `/goods-receipts/purchase/${receiptId}/putaway-context`,
      transformResponse: (response: ApiResponse<Omit<PutawayContext, 'locations'> & {
        items?: PutawayContextLine[];
        locations: Array<Omit<PutawayContext['locations'][number], 'kind'> & { kind?: string; locationType?: string }>;
      }>) => ({
        ...response,
        data: {
          ...response.data,
          lines: response.data.lines ?? response.data.items ?? [],
          locations: response.data.locations.map(location => ({
            ...location, kind: location.kind ?? location.locationType ?? '',
          })),
        },
      }),
      providesTags: ['PurchaseOrders'],
    }),

    putawayTask: builder.query<ApiResponse<PutawayTaskDetail>, string>({
      query: (taskId) => `/putaway-tasks/${taskId}`,
      transformResponse: (response: ApiResponse<PutawayTaskDetail & { items?: PutawayTaskLine[] }>) => ({
        ...response,
        data: { ...response.data, lines: response.data.lines ?? response.data.items ?? [] },
      }),
      providesTags: ['PurchaseOrders'],
    }),
    receivingTrips: builder.query<
      ApiResponse<{ items: ReceivingDocument[]; total: number }>,
      { poId: string; page: number }
    >({
      query: ({ poId, page }) => ({
        url: `/purchase-orders/${poId}/receiving-trips`,
        params: { page, limit: 10 },
      }),
      transformResponse: (response: ApiResponse<{ items: NativeReceivingDocument[]; total: number }>) => ({
        ...response, data: { ...response.data, items: response.data.items.map(receivingDocumentDto) },
      }),
      providesTags: ['PurchaseOrders'],
    }),

    receivingDocument: builder.query<
      ApiResponse<ReceivingDocument>,
      { id: string; kind: 'inspection' | 'receipt' | 'custody' | 'custody_release' }
    >({
      query: ({ id, kind }) => {
        const prefix =
          kind === 'inspection'
            ? 'goods-inspections'
            : kind === 'custody'
            ? 'custody-receipts'
            : kind === 'custody_release'
            ? 'custody-releases'
            : 'goods-receipts/purchase';
        return `/${prefix}/${id}`;
      },
      transformResponse: (response: ApiResponse<NativeReceivingDocument>) => ({
        ...response, data: receivingDocumentDto(response.data),
      }),
      providesTags: ['PurchaseOrders'],
    }),

    reversalPreflight: builder.query<
      ApiResponse<{ eligible: boolean; reason?: string; receiptVersion?: number }>,
      string
    >({
      query: (receiptId) => `/goods-receipts/purchase/${receiptId}/reversal-preflight`,
      providesTags: ['PurchaseOrders'],
    }),

    receivingContext: builder.query<ApiResponse<ReceivingContext>, string>({
      query: (id) => `/purchase-orders/${id}/inspection-context`,
      transformResponse: (response: ApiResponse<Omit<ReceivingContext, 'locations'> & {
        purchaseOrder: ReceivingContext['purchaseOrder'] & {
          items?: Array<Omit<ReceivingContext['lines'][number], 'conversionSnapshot'> & { baseUnitsPerUnit: string }>;
        };
        locations: Array<Omit<ReceivingContext['locations'][number], 'kind'> & { kind?: string; locationType?: string }>;
      }>) => ({
        ...response,
        data: {
          ...response.data,
          lines: response.data.lines ?? (response.data.purchaseOrder.items ?? []).map(item => ({
            ...item, conversionSnapshot: item.baseUnitsPerUnit,
          })),
          locations: response.data.locations.map(location => ({
            ...location, kind: location.kind ?? location.locationType ?? '',
          })),
        },
      }),
      providesTags: ['PurchaseOrders'],
    }),

    inspectionHistory: builder.query<
      ApiResponse<{ items: InspectionHistoryEvent[] }>,
      string
    >({
      query: (id) => `/goods-inspections/${id}/history`,
      providesTags: ['PurchaseOrders'],
    }),

    reversePurchaseReceipt: builder.mutation<
      ApiResponse<{ document: unknown; versionBefore: number }>,
      {
        receiptId: string;
        body: {
          expectedVersion: number;
          expectedPoVersion: number;
          operationKey: string;
          reason: string;
          evidenceIds: string[];
        };
      }
    >({
      query: ({ receiptId, body }) => ({
        url: `/goods-receipts/purchase/${receiptId}/reverse`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, error) => error ? [] : ['PurchaseOrders', 'Lots', 'Suppliers'],
    }),

    custodyReinspect: builder.mutation<
      ApiResponse<{ document: unknown; reason: string }>,
      {
        custodyId: string;
        body: {
          expectedVersion: number;
          operationKey: string;
          reason: string;
          evidenceIds: string[];
          lines: Array<{
            custodyItemId: string;
            qtyBase: string;
            qualityCode: 'GOOD' | 'DAMAGED' | 'PENDING' | 'BLOCKED';
          }>;
        };
      }
    >({
      query: ({ custodyId, body }) => ({
        url: `/custody-receipts/${custodyId}/reinspections`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, error) => error ? [] : ['PurchaseOrders'],
    }),

    custodyDecide: builder.mutation<
      ApiResponse<{ document: unknown; decisionId: string; reason: string }>,
      {
        custodyId: string;
        body: {
          expectedVersion: number;
          operationKey: string;
          reason: string;
          evidenceIds: string[];
          decision: 'ACCEPT' | 'RETURN';
          lines: Array<{
            custodyItemId: string;
            qtyBase: string;
            reinspectionId?: string;
          }>;
        };
      }
    >({
      query: ({ custodyId, body }) => ({
        url: `/custody-receipts/${custodyId}/resolution-decisions`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, error) => error ? [] : ['PurchaseOrders'],
    }),

    custodyCreatePurchaseReceipt: builder.mutation<
      ApiResponse<{ document: unknown }>,
      {
        custodyId: string;
        body: {
          expectedVersion: number;
          operationKey: string;
          decisionId: string;
          expectedPoVersion: number;
          lines: Array<{
            custodyItemId: string;
            qtyBase: string;
            destinationLocationId: string;
          }>;
        };
      }
    >({
      query: ({ custodyId, body }) => ({
        url: `/custody-receipts/${custodyId}/purchase-receipts`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PurchaseOrders'],
    }),

    custodyCreateRelease: builder.mutation<
      ApiResponse<{ document: unknown }>,
      {
        custodyId: string;
        body: {
          expectedVersion: number;
          operationKey: string;
          decisionId: string;
          lines: Array<{
            custodyItemId: string;
            qtyBase: string;
          }>;
        };
      }
    >({
      query: ({ custodyId, body }) => ({
        url: `/custody-receipts/${custodyId}/releases`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PurchaseOrders'],
    }),

    custodyPostRelease: builder.mutation<
      ApiResponse<{ document: unknown; versionBefore: number }>,
      {
        releaseId: string;
        body: {
          expectedVersion: number;
          operationKey: string;
          recipientName: string;
        };
      }
    >({
      query: ({ releaseId, body }) => ({
        url: `/custody-releases/${releaseId}/post`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PurchaseOrders'],
    }),

    purchaseEvidence: builder.query<ApiResponse<{ items: Array<{ id: string; originalName: string }> }>, string>({
      query: id => `/purchase-documents/${id}/evidence`,
      providesTags: ['PurchaseOrders'],
    }),
    uploadPurchaseEvidence: builder.mutation<ApiResponse<{ attachmentId: string }>, { id: string; file: File }>({
      query: ({ id, file }) => {
        const body = new FormData();
        body.append('file', file);
        return { url: `/purchase-documents/${id}/evidence/uploads`, method: 'POST', body };
      },
    }),
    attachPurchaseEvidence: builder.mutation<ApiResponse<{ version: number }>, {
      id: string; attachmentId: string; expectedVersion: number; operationKey: string;
    }>({
      query: ({ id, ...body }) => ({ url: `/purchase-documents/${id}/evidence/attach`, method: 'POST', body }),
      invalidatesTags: (_result, error) => error ? [] : ['PurchaseOrders'],
    }),
    receivingCommand: builder.mutation<
      ApiResponse<{ id: string; goodsReceiptId?: string | null }>,
      { url: string; method: 'POST' | 'PUT' | 'PATCH'; body: Record<string, unknown> }
    >({
      query: (args) => {
        const url = args.url.replace('/po-inspections', '/goods-inspections');
        return { ...args, url };
      },
      invalidatesTags: (_r, error) =>
        error ? [] : ['PurchaseOrders', 'Lots', 'Suppliers'],
    }),

    updateHandlingNote: builder.mutation<
      ApiResponse<{ id: string }>,
      UpdateHandlingNotePayload
    >({
      query: ({ inspectionId, ...body }) => ({
        url: `/po-inspections/${inspectionId}/handling-note`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_r, error) => (error ? [] : ['PurchaseOrders']),
    }),
  }),
});

export const {
  usePurchaseReceiptsQuery,
  useTransferReceiptsQuery,
  usePutawayContextQuery,
  usePutawayTaskQuery,
  useReceivingTripsQuery,
  useReceivingDocumentQuery,
  useReversalPreflightQuery,
  useReceivingContextQuery,
  useInspectionHistoryQuery,
  useReceivingCommandMutation,
  useUpdateHandlingNoteMutation,
  useReversePurchaseReceiptMutation,
  useCustodyReinspectMutation,
  useCustodyDecideMutation,
  useCustodyCreatePurchaseReceiptMutation,
  useCustodyCreateReleaseMutation,
  useCustodyPostReleaseMutation,
  usePurchaseEvidenceQuery,
  useUploadPurchaseEvidenceMutation,
  useAttachPurchaseEvidenceMutation,
} = receivingApi;
