import { baseApi } from '@shared/lib';
import type { LotSpecInfo, ProductSpecInfo } from '@shared/components';
import { receivingDocumentDto, type NativeReceivingDocument } from './receivingMappers';
import type { ApiResponse } from '@shared/api/apiResponse';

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
}

export interface ReceivingDocumentCapabilities {
  createSupplierReturn?: boolean;
  writeWarehouse?: boolean;
  edit?: boolean;
  confirm?: boolean;
  correct?: boolean;
  post?: boolean;
  cancel?: boolean;
  reversePreflight?: boolean;
  relocate?: boolean;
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
  replacedBy?: { _id: string; documentNo: string; workflowStatus: string } | null;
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
    productSkuSnapshot?: string;
    productSpec?: ProductSpecInfo | null;
    note?: string | null;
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
    lengthMm: string | null;
    widthMm: string | null;
    heightMm?: string | null;
  }>;
  cartonUnits?: string[];
  quantities: Array<{
    lineId: string;
    orderedQtyBase?: string | null;
    receivedQtyBase?: string | null;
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
          evidenceIds?: string[];
        };
      }
    >({
      query: ({ receiptId, body }) => ({
        url: `/goods-receipts/purchase/${receiptId}/reverse`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, error) => error ? [] : ['PurchaseOrders', 'Lots', 'Suppliers', 'NativeStock', 'WarehouseLocations'],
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
        error ? [] : ['PurchaseOrders', 'Lots', 'Suppliers', 'NativeStock', 'WarehouseLocations'],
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
