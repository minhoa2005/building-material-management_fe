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

export const receivingApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    purchaseReceipts: builder.query<
      ApiResponse<{ items: ReceivingDocument[]; total: number }>,
      { page: number; status?: string; purchaseOrderId?: string; warehouseId?: string }
    >({
      query: (params) => ({
        url: '/purchase-receipts',
        params: { ...params, limit: 10 },
      }),
      providesTags: ['PurchaseOrders'],
    }),

    putawayContext: builder.query<ApiResponse<PutawayContext>, string>({
      query: (receiptId) => `/purchase-receipts/${receiptId}/putaway-context`,
      providesTags: ['PurchaseOrders'],
    }),

    putawayTask: builder.query<ApiResponse<PutawayTaskDetail>, string>({
      query: (taskId) => `/putaway-tasks/${taskId}`,
      providesTags: ['PurchaseOrders'],
    }),
    receivingTrips: builder.query<
      ApiResponse<{ items: ReceivingDocument[]; total: number }>,
      { poId: string; page: number }
    >({
      query: ({ poId, page }) => ({
        url: '/po-inspections',
        params: { purchaseOrderId: poId, page, limit: 10 },
      }),
      providesTags: ['PurchaseOrders'],
    }),

    receivingDocument: builder.query<
      ApiResponse<ReceivingDocument>,
      { id: string; kind: 'inspection' | 'receipt' }
    >({
      query: ({ id, kind }) =>
        `/${kind === 'inspection' ? 'po-inspections' : 'purchase-receipts'}/${id}`,
      providesTags: ['PurchaseOrders'],
    }),

    receivingContext: builder.query<ApiResponse<ReceivingContext>, string>({
      query: (id) => `/purchase-orders/${id}/inspection-context`,
      providesTags: ['PurchaseOrders'],
    }),

    inspectionHistory: builder.query<
      ApiResponse<{ items: InspectionHistoryEvent[] }>,
      string
    >({
      query: (id) => `/po-inspections/${id}/history`,
      providesTags: ['PurchaseOrders'],
    }),

    receivingCommand: builder.mutation<
      ApiResponse<{ id: string; goodsReceiptId?: string | null }>,
      { url: string; method: 'POST' | 'PUT' | 'PATCH'; body: Record<string, unknown> }
    >({
      query: (args) => args,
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
  usePutawayContextQuery,
  usePutawayTaskQuery,
  useReceivingTripsQuery,
  useReceivingDocumentQuery,
  useReceivingContextQuery,
  useInspectionHistoryQuery,
  useReceivingCommandMutation,
  useUpdateHandlingNoteMutation,
} = receivingApi;
