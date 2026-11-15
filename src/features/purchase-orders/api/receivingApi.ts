import { baseApi } from '@shared/lib';
import { receivingDocumentDto, type NativeReceivingDocument } from './receivingMappers';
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

export interface PackagingSnapshot {
  packageUnit: string;
  baseUnitsPerPackage: string;
  outerLengthMm?: string;
  outerWidthMm?: string;
  outerHeightMm?: string;
}

export interface ReceivingDocumentLine {
  custodyBalanceId?: string;
  returnAvailableQty?: string;
  _id: string;
  lineNo?: number;
  note?: string;
  holdingLocationId?: string;
  holdingLocationCode?: string;
  productId?: string;
  productNameSnapshot?: string;
  productSkuSnapshot?: string;
  enteredUomCodeSnapshot?: string;
  enteredUnit?: string;
  baseUnitSnapshot?: string;
  lotLabelSnapshot?: string;
  enteredQty: string;
  qtyBase: string;
  lotId: string;
  packagingSnapshot?: PackagingSnapshot;
  details: IntakeLine & {
    qualityCode: IntakeLine['qualityCode'];
    ownershipDecision?: 'ACCEPT' | 'CUSTODY' | 'REJECT';
    receivingLocationId?: string;
    inspectionLineId?: string;
  };
  putaway?: PutawayLineProgress;
}

export function buildDefaultReceiptPackaging(receipt: ReceivingDocument) {
  const rows: Array<{
    lineId: string;
    portions: Array<{
      packagingState: 'SEALED' | 'OPEN' | 'LOOSE';
      sealedPackCount?: number;
      quantityBase: string;
      measuredVolumeMm3?: string;
      packagingSnapshot?: PackagingSnapshot;
    }>;
  }> = [];

  for (const line of receipt.lines ?? []) {
    const snap = line.packagingSnapshot;
    const cond = line.details?.packagingCondition;
    if (!snap || !cond || cond === 'SEALED') continue;
    const qtyBase = Number(line.qtyBase);
    const perPack = Number(snap.baseUnitsPerPackage);
    const l = Number(snap.outerLengthMm);
    const w = Number(snap.outerWidthMm);
    const h = Number(snap.outerHeightMm);
    if (!Number.isFinite(qtyBase) || qtyBase <= 0 || !Number.isFinite(perPack) || perPack <= 0) continue;
    const cartonVol = Number.isFinite(l) && Number.isFinite(w) && Number.isFinite(h) && l > 0 && w > 0 && h > 0
      ? l * w * h
      : 1000;
    const measuredVol = Math.max(1, Math.round((cartonVol * qtyBase) / perPack));
    rows.push({
      lineId: line._id,
      portions: [
        {
          packagingState: 'OPEN',
          quantityBase: String(line.qtyBase),
          measuredVolumeMm3: String(measuredVol),
          ...(Number.isFinite(l) && Number.isFinite(w) && Number.isFinite(h)
            ? {
                packagingSnapshot: {
                  packageUnit: snap.packageUnit || 'Thùng',
                  baseUnitsPerPackage: String(snap.baseUnitsPerPackage),
                  outerLengthMm: String(snap.outerLengthMm),
                  outerWidthMm: String(snap.outerWidthMm),
                  outerHeightMm: String(snap.outerHeightMm),
                },
              }
            : {}),
        },
      ],
    });
  }

  return rows.length > 0 ? rows : undefined;
}

export interface ReceivingDocumentCapabilities {
  createSupplierReturn?: boolean;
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
  };
  lines?: ReceivingDocumentLine[];
  goodsReceiptId?: string | null;
  custodyReceiptIds?: string[];
  custodyDecisionId?: string;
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
  piecesPerCarton?: number | string;
  looseQtyBase?: string;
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
    warehouseName?: string;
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
  lotLabelSnapshot?: string;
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
    productSkuSnapshot?: string;
    note?: string | null;
  }>;
  locations: Array<{ _id: string; code: string; name?: string; kind: string }>;
  batches?: Array<{ id: string; productId: string; manufacturerLot: string; piecesPerCarton: number }>;
  products?: Array<{ id: string; baseUnit: string; lengthMm: string | null; widthMm: string | null }>;
  cartonUnits?: string[];
  quantities: Array<{
    lineId: string;
    orderedQtyBase?: string | null;
    outstandingQtyBase: string | null;
    openDraftCommitmentQtyBase: string | null;
    acceptanceHeadroomQtyBase: string | null;
  }>;
}

export const receivingApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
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

    reversalPreflight: builder.query<
      ApiResponse<{ eligible: boolean; reason?: string; receiptVersion?: number }>,
      string
    >({
      query: (receiptId) => `/goods-receipts/purchase/${receiptId}/reversal-preflight`,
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
        let url = args.url.replace('/po-inspections', '/goods-inspections');
        url = url.replace('/purchase-receipts', '/goods-receipts/purchase');
        return { ...args, url };
      },
      invalidatesTags: (_r, error) =>
        error ? [] : ['PurchaseOrders', 'Lots', 'Suppliers'],
    }),

  }),
});

export const {
  useReceivingTripsQuery,
  useReversalPreflightQuery,
  useReceivingCommandMutation,
  useReversePurchaseReceiptMutation,
  usePurchaseEvidenceQuery,
  useUploadPurchaseEvidenceMutation,
  useAttachPurchaseEvidenceMutation,
} = receivingApi;
