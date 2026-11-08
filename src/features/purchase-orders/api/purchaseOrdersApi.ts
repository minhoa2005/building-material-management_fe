import { baseApi } from '@shared/lib';

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  code?: string;
  fieldErrors?: Array<{ field: string; message: string }>;
  details?: Record<string, unknown>;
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
  quantityState: 'KNOWN' | 'INCOMPLETE';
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
  outstandingStatus: 'YES' | 'NO' | 'UNKNOWN';
  lines: PurchaseOrderLinePreview[];
  draftEdit?: { lines: PurchaseOrderDraftLine[] } | null;
}

export interface PurchaseOrderDraftLine {
  id: string;
  rrLineId: string | null;
  approvalId: string | null;
  enteredQty: string;
  enteredUomCode: string | null;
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
}

export interface CreatePurchaseOrderInput {
  warehouseId: string;
  supplierId: string;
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

export interface UpdatePurchaseOrderInput extends PurchaseOrderCommandInput {
  warehouseId: string;
  supplierId: string;
  expectedOn?: string;
  lines: CreatePurchaseOrderLineInput[];
}

export const purchaseOrdersApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    updatePurchaseOrder: builder.mutation<ApiResponse<CreatePurchaseOrderResult>, UpdatePurchaseOrderInput>({
      query: ({ id, ...body }) => ({ url: `/purchase-orders/${encodeURIComponent(id)}`, method: 'PUT', body }),
      invalidatesTags: (_result, error) => error ? [] : ['PurchaseOrders', 'Replenishments'],
    }),
    confirmPurchaseOrder: builder.mutation<ApiResponse<CreatePurchaseOrderResult>, PurchaseOrderCommandInput>({
      query: ({ id, ...body }) => ({ url: `/purchase-orders/${encodeURIComponent(id)}/confirm`, method: 'POST', body }),
      invalidatesTags: (_result, error) => error ? [] : ['PurchaseOrders', 'Replenishments'],
    }),
    getPurchaseOrder: builder.query<ApiResponse<PurchaseOrderDetail>, string>({
      query: (id) => `/purchase-orders/${encodeURIComponent(id)}`,
      providesTags: (_result, _error, id) => [{ type: 'PurchaseOrders', id }],
    }),
    getPurchaseOrders: builder.query<
      ApiResponse<ListPurchaseOrdersResponse>,
      ListPurchaseOrdersParams | void
    >({
      query: (params) => ({
        url: '/purchase-orders',
        params: params || {},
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
      query: (body) => ({
        url: '/purchase-orders',
        method: 'POST',
        body,
      }),
      invalidatesTags: [
        { type: 'PurchaseOrders' as const, id: 'LIST' },
        { type: 'Replenishments' as const, id: 'LIST' },
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetPurchaseOrdersQuery,
  useGetPurchaseOrderQuery,
  useCreatePurchaseOrderMutation,
  useUpdatePurchaseOrderMutation,
  useConfirmPurchaseOrderMutation,
} = purchaseOrdersApi;
