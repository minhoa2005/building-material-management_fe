import { baseApi } from '@shared/lib';
import type { ProductSpecInfo } from '@shared/components';
import type { ApiResponse } from '@shared/api/apiResponse';

export type { ApiResponse };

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
  draftEdit?: { lines: PurchaseOrderDraftLine[] } | null;
  /** DRAFT, or OPEN with no arrival/receipt/closure yet (server-computed). */
  cancellable?: boolean;
  /** CLOSED with outstanding unreceived quantity after a receipt reversal (server-computed). */
  reopenable?: boolean;
  /** A draft inspection or draft receipt is still open on this PO (server-computed). */
  hasOpenReceivingWork?: boolean;
  /** A draft inspection is open; the server refuses to close the remainder until it is confirmed or cancelled. */
  hasDraftInspection?: boolean;
}

export interface PurchaseOrderDraftLine {
  id: string;
  rrLineId: string | null;
  approvalId: string | null;
  enteredQty: string;
  enteredUomCode: string | null;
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
  rrLineId: string;
  approvalId: string;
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

type NativeOrderFields = {
  header?: {
    supplierId?: string;
    supplierSnapshot?: { code: string; name: string };
    warehouseId?: string;
    expectedOn?: string;
  };
  warehouse?: {
    id: string;
    code: string;
    name: string;
  } | null;
  draftEdit?: {
    lines: PurchaseOrderDraftLine[];
  } | null;
  items?: Array<{
    _id: string;
    lineNo: number;
    productId: string;
    productSkuSnapshot?: string;
    productNameSnapshot?: string;
    productSpec?: ProductSpecInfo | null;
    packagingSnapshot?: { packageUnit?: string; baseUnitsPerPackage?: string } | null;
    baseUnitsPerUnit?: string;
    baseUnitSnapshot?: string;
    qtyBase: string;
    requestItemId?: string;
    enteredQty?: string;
    enteredUnit?: string;
    priceUnit?: string;
    priceUnitsPerBase?: string;
    unitPurchasePrice?: string;
    lineAmount?: string;
    note?: string | null;
  }>;
  quantities?: Array<{
    lineId: string; receivedQtyBase: string; outstandingQtyBase: string; openDraftCommitmentQtyBase?: string;
    quantityState: PurchaseOrderLinePreview['quantityState'];
  }>;
};

function nativeOrderLines(order: NativeOrderFields): PurchaseOrderLinePreview[] {
  const quantities = new Map(order.quantities?.map(quantity => [quantity.lineId, quantity]));
  return (order.items ?? []).map(item => {
    const quantity = quantities.get(item._id);
    return {
      lineId: item._id,
      lineNo: item.lineNo,
      product: {
        id: item.productId,
        name: item.productNameSnapshot ?? item.productSpec?.name ?? null,
        sku: item.productSkuSnapshot ?? item.productSpec?.sku ?? null,
      },
      baseUom: item.baseUnitSnapshot ? { id: item.baseUnitSnapshot, code: item.baseUnitSnapshot, name: null } : null,
      orderedQtyBase: item.qtyBase,
      confirmedQtyBase: null,
      receivedQtyBase: quantity?.receivedQtyBase ?? null,
      outstandingQtyBase: quantity?.outstandingQtyBase ?? null,
      openDraftCommitmentQtyBase: quantity?.openDraftCommitmentQtyBase ?? null,
      quantityState: quantity?.quantityState ?? 'INCOMPLETE',
      enteredQty: item.enteredQty ?? null,
      enteredUnit: item.enteredUnit ?? null,
      baseUnitsPerUnit: item.baseUnitsPerUnit ?? null,
      packagingSnapshot: item.packagingSnapshot ?? null,
      productSpec: item.productSpec ?? null,
      priceUnit: item.priceUnit ?? null,
      priceUnitsPerBase: item.priceUnitsPerBase ?? null,
      unitPurchasePrice: item.unitPurchasePrice ?? null,
      lineAmount: item.lineAmount ?? null,
      note: item.note ?? null,
    };
  });
}

function serializeOrderLines(lines: CreatePurchaseOrderLineInput[] = []) {
  return lines.map((line) => {
    const trimmedNote = typeof line.note === 'string' ? line.note.trim() : '';
    return {
      ...(line.id ? { id: line.id } : {}),
      rrLineId: line.rrLineId,
      approvalId: line.approvalId,
      enteredQty: String(line.enteredQty),
      ...(line.uomCode && { uomCode: line.uomCode }),
      priceUnit: line.priceUnit,
      unitPurchasePrice: line.unitPurchasePrice.trim(),
      ...(trimmedNote ? { note: trimmedNote } : {}),
    };
  });
}

function nativeOrderHeader(order: NativeOrderFields & Pick<PurchaseOrderListItem, 'supplier' | 'expectedOn' | 'warehouse'>) {
  const { supplierId, supplierSnapshot, expectedOn, warehouseId } = order.header ?? {};
  return {
    supplier: order.supplier ?? (supplierId && supplierSnapshot ? { id: supplierId, ...supplierSnapshot } : null),
    expectedOn: order.expectedOn ?? expectedOn ?? null,
    warehouse: order.warehouse ?? (warehouseId ? { id: warehouseId, code: '', name: '' } : null),
  };
}

export const purchaseOrdersApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    updatePurchaseOrder: builder.mutation<ApiResponse<CreatePurchaseOrderResult>, UpdatePurchaseOrderInput>({
      query: ({ id, ...rawBody }: UpdatePurchaseOrderInput) => {
        const body = {
          ...rawBody,
          currency: rawBody.currency || 'VND',
          lines: serializeOrderLines(rawBody.lines),
        };
        return { url: `/purchase-orders/${encodeURIComponent(id)}`, method: 'PUT', body };
      },
      invalidatesTags: (_result, error) => error ? [] : ['PurchaseOrders', 'Replenishments'],
    }),
    confirmPurchaseOrder: builder.mutation<ApiResponse<CreatePurchaseOrderResult>, PurchaseOrderCommandInput>({
      query: ({ id, ...body }) => ({ url: `/purchase-orders/${encodeURIComponent(id)}/confirm`, method: 'POST', body }),
      invalidatesTags: (_result, error) => error ? [] : ['PurchaseOrders', 'Replenishments'],
    }),
    cancelPurchaseOrder: builder.mutation<ApiResponse<CreatePurchaseOrderResult>, CancelPurchaseOrderInput>({
      query: ({ id, ...body }) => ({ url: `/purchase-orders/${encodeURIComponent(id)}/cancel`, method: 'POST', body }),
      invalidatesTags: (_result, error) => error ? [] : ['PurchaseOrders', 'Replenishments'],
    }),
    closePurchaseOrderRemainder: builder.mutation<ApiResponse<CreatePurchaseOrderResult>, ClosePurchaseOrderRemainderInput>({
      query: ({ id, ...body }) => ({ url: `/purchase-orders/${encodeURIComponent(id)}/close-remainder`, method: 'POST', body }),
      invalidatesTags: (_result, error) => error ? [] : ['PurchaseOrders', 'Replenishments'],
    }),
    reopenPurchaseOrder: builder.mutation<ApiResponse<CreatePurchaseOrderResult>, ReopenPurchaseOrderInput>({
      query: ({ id, ...body }) => ({ url: `/purchase-orders/${encodeURIComponent(id)}/reopen`, method: 'POST', body }),
      invalidatesTags: (_result, error) => error ? [] : ['PurchaseOrders', 'Replenishments'],
    }),
    reschedulePurchaseOrderExpectedOn: builder.mutation<
      ApiResponse<CreatePurchaseOrderResult>,
      ReschedulePurchaseOrderInput
    >({
      query: ({ id, expectedVersion, operationKey, expectedOn, reason }) => ({
        url: `/purchase-orders/${encodeURIComponent(id)}/expected-on`,
        method: 'POST',
        body: {
          expectedVersion,
          operationKey: operationKey || crypto.randomUUID(),
          expectedOn,
          reason,
        },
      }),
      invalidatesTags: (_result, error, { id }) =>
        error
          ? []
          : [
              { type: 'PurchaseOrders' as const, id },
              { type: 'PurchaseOrders' as const, id: 'LIST' },
              { type: 'PurchaseOrders' as const, id: `${id}-SUMMARY` },
              'PurchaseOrders' as const,
            ],
    }),
    getPurchaseOrderReceivingSummary: builder.query<ApiResponse<ReceivingSummaryData>, string>({
      query: (id) => `/purchase-orders/${encodeURIComponent(id)}/receiving-summary`,
      providesTags: (_result, _error, id) => [
        { type: 'PurchaseOrders', id: `${id}-SUMMARY` },
        { type: 'PurchaseOrders', id },
      ],
    }),
    getPurchaseOrder: builder.query<ApiResponse<PurchaseOrderDetail>, string>({
      query: (id) => `/purchase-orders/${encodeURIComponent(id)}`,
      transformResponse: (response: ApiResponse<PurchaseOrderDetail & NativeOrderFields>) => ({
        ...response,
        data: {
          ...response.data,
          ...nativeOrderHeader(response.data),
          draftEdit: response.data.draftEdit ?? null,
          lines: response.data.lines ?? nativeOrderLines(response.data),
        },
      }),
      providesTags: (_result, _error, id) => [{ type: 'PurchaseOrders', id }],
    }),
    getPurchaseOrderSupplierOptions: builder.query<ApiResponse<Array<{ id: string; code: string; name: string }>>, void>({
      query: () => '/purchase-orders/supplier-options',
      providesTags: ['PurchaseOrders'],
    }),
    getPurchaseOrders: builder.query<
      ApiResponse<ListPurchaseOrdersResponse>,
      ListPurchaseOrdersParams | void
    >({
      query: (params) => {
        const cleanParams: Record<string, string | number> = {};
        if (params) {
          if (params.page) cleanParams.page = params.page;
          if (params.limit) cleanParams.limit = params.limit;
          if (params.search?.trim()) cleanParams.search = params.search.trim();
          if (params.supplierId) cleanParams.supplierId = params.supplierId;
          if (params.warehouseId) cleanParams.warehouseId = params.warehouseId;
          if (params.status && params.status !== 'ALL') cleanParams.status = params.status;
          if (params.createdFrom) cleanParams.createdFrom = params.createdFrom;
          if (params.createdTo) cleanParams.createdTo = params.createdTo;
          if (params.outstanding) cleanParams.outstanding = params.outstanding;
        }
        return {
          url: '/purchase-orders',
          params: cleanParams,
        };
      },
      transformResponse: (response: ApiResponse<Omit<ListPurchaseOrdersResponse, 'items'> & {
        items: Array<PurchaseOrderListItem & NativeOrderFields>;
      }>) => ({
        ...response,
        data: {
          ...response.data,
          items: response.data.items.map(order => ({
            ...order,
            ...nativeOrderHeader(order),
            lineCount: order.lineCount ?? order.items?.length ?? 0,
            linePreview: order.linePreview ?? nativeOrderLines(order).slice(0, 2),
          })),
        },
      }),
      providesTags: (result) =>
        result?.data?.items
          ? [
              ...result.data.items.map(({ id }) => ({ type: 'PurchaseOrders' as const, id })),
              { type: 'PurchaseOrders' as const, id: 'LIST' },
            ]
          : [{ type: 'PurchaseOrders' as const, id: 'LIST' }],
    }),
    createPurchaseOrder: builder.mutation<
      ApiResponse<CreatePurchaseOrderResult>,
      CreatePurchaseOrderInput
    >({
      query: (rawBody: CreatePurchaseOrderInput) => {
        const body = {
          ...rawBody,
          currency: rawBody.currency || 'VND',
          lines: serializeOrderLines(rawBody.lines),
        };
        return {
          url: '/purchase-orders',
          method: 'POST',
          body,
        };
      },
      invalidatesTags: (_result, error) => error ? [] : [
        { type: 'PurchaseOrders' as const, id: 'LIST' },
        'Replenishments',
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetPurchaseOrdersQuery,
  useGetPurchaseOrderQuery,
  useGetPurchaseOrderSupplierOptionsQuery,
  useGetPurchaseOrderReceivingSummaryQuery,
  useCreatePurchaseOrderMutation,
  useUpdatePurchaseOrderMutation,
  useConfirmPurchaseOrderMutation,
  useCancelPurchaseOrderMutation,
  useClosePurchaseOrderRemainderMutation,
  useReopenPurchaseOrderMutation,
  useReschedulePurchaseOrderExpectedOnMutation,
} = purchaseOrdersApi;
