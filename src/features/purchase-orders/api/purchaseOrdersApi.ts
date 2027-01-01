import { baseApi } from '@shared/lib';
import type { ProductSpecInfo } from '@shared/components';
import type { ApiResponse } from '@shared/api/apiResponse';
import type {
  PurchaseOrderLinePreview,
  PurchaseOrderListItem,
  PurchaseOrderDetail,
  PurchaseOrderDraftLine,
  PurchaseOrderSourceMode,
  DirectPurchaseOrderOptionProduct,
  DirectPurchaseOrderOptionWarehouse,
  ListPurchaseOrdersParams,
  ListPurchaseOrdersResponse,
  CreatePurchaseOrderLineInput,
  CreatePurchaseOrderInput,
  CreatePurchaseOrderResult,
  PurchaseOrderCommandInput,
  CancelPurchaseOrderInput,
  ReopenPurchaseOrderInput,
  ClosePurchaseOrderRemainderInput,
  ReschedulePurchaseOrderInput,
  ReceivingSummaryData,
  UpdatePurchaseOrderInput,
} from '@shared/types/purchase-orders/purchase-order.types';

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
    sourceMode?: PurchaseOrderSourceMode;
    products?: DirectPurchaseOrderOptionProduct[];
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
    fallbackPiecesPerCarton?: string;
    fallbackPackageUnit?: string;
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
      fallbackPiecesPerCarton: item.fallbackPiecesPerCarton ?? null,
      fallbackPackageUnit: item.fallbackPackageUnit ?? null,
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
      ...(line.productId ? { productId: line.productId } : {}),
      ...(line.rrLineId ? { rrLineId: line.rrLineId } : {}),
      ...(line.approvalId ? { approvalId: line.approvalId } : {}),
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
    previewSupplierEmail: builder.query<ApiResponse<{ to: string; subject: string; html: string; fingerprint: string }>, string>({
      query: id => `/purchase-orders/${encodeURIComponent(id)}/supplier-email`,
      keepUnusedDataFor: 0,
    }),
    sendSupplierEmail: builder.mutation<ApiResponse<{ to: string }>, { id: string; fingerprint: string; operationKey: string }>({
      query: ({ id, ...body }) => ({ url: `/purchase-orders/${encodeURIComponent(id)}/supplier-email`, method: 'POST', body }),
    }),
    confirmPurchaseOrder: builder.mutation<ApiResponse<CreatePurchaseOrderResult>, PurchaseOrderCommandInput>({
      query: ({ id, ...body }) => ({ url: `/purchase-orders/${encodeURIComponent(id)}/confirm`, method: 'POST', body }),
      invalidatesTags: (_result, error) => error ? [] : ['PurchaseOrders', 'Replenishments'],
    }),
    cancelPurchaseOrder: builder.mutation<ApiResponse<CreatePurchaseOrderResult>, CancelPurchaseOrderInput>({
      query: ({ id, ...body }) => ({ url: `/purchase-orders/${encodeURIComponent(id)}/cancel`, method: 'POST', body }),
      invalidatesTags: (_result, error) => error ? [] : ['PurchaseOrders', 'Replenishments'],
    }),
    returnPurchaseOrderToDraft: builder.mutation<ApiResponse<CreatePurchaseOrderResult>, CancelPurchaseOrderInput>({
      query: ({ id, ...body }) => ({ url: `/purchase-orders/${encodeURIComponent(id)}/return-to-draft`, method: 'POST', body }),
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
    getPurchaseOrderProductOptions: builder.query<
      ApiResponse<{ items: DirectPurchaseOrderOptionProduct[] }>,
      string
    >({
      query: (q) => ({ url: '/purchase-orders/product-options', params: { q } }),
    }),
    getPurchaseOrderProductDetail: builder.query<
      ApiResponse<DirectPurchaseOrderOptionProduct>,
      string
    >({
      query: (productId) => `/purchase-orders/product-options/${encodeURIComponent(productId)}`,
      providesTags: ['Uom'],
    }),
    getPurchaseOrderWarehouseOptions: builder.query<
      ApiResponse<{ warehouses: DirectPurchaseOrderOptionWarehouse[] }>,
      void
    >({
      query: () => '/purchase-orders/warehouse-options',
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
          if (params.expectedFrom) cleanParams.expectedFrom = params.expectedFrom;
          if (params.expectedTo) cleanParams.expectedTo = params.expectedTo;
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
  useGetPurchaseOrderProductOptionsQuery,
  useGetPurchaseOrderProductDetailQuery,
  useLazyGetPurchaseOrderProductDetailQuery,
  useGetPurchaseOrderWarehouseOptionsQuery,
  useGetPurchaseOrderReceivingSummaryQuery,
  useCreatePurchaseOrderMutation,
  useUpdatePurchaseOrderMutation,
  usePreviewSupplierEmailQuery,
  useSendSupplierEmailMutation,
  useConfirmPurchaseOrderMutation,
  useCancelPurchaseOrderMutation,
  useReturnPurchaseOrderToDraftMutation,
  useClosePurchaseOrderRemainderMutation,
  useReopenPurchaseOrderMutation,
  useReschedulePurchaseOrderExpectedOnMutation,
} = purchaseOrdersApi;
