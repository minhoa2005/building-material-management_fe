import { baseApi } from '@shared/lib';
import type { LotSpecInfo, ProductSpecInfo } from '@shared/components';
import type { CommandReceipt } from '@shared/lib/commandReceipt';
import { receivingDocumentDto, type NativeReceivingDocument } from '@features/purchase-orders/api/receivingMappers';
import type { PackagingSnapshot, ReceivingDocument } from '@features/purchase-orders/api/receivingApi';
import type { ApiResponse } from '@features/purchase-orders/api/purchaseOrdersApi';

export type GoodsReceiptKind =
  | 'PURCHASE'
  | 'CUSTOMER_RETURN'
  | 'FAILED_DELIVERY'
  | 'TRANSFER'
  | 'OTHER';

export const GOODS_RECEIPT_KINDS: Array<{ value: GoodsReceiptKind; label: string }> = [
  { value: 'PURCHASE', label: 'Nhập mua hàng' },
  { value: 'CUSTOMER_RETURN', label: 'Nhập hàng khách trả' },
  { value: 'FAILED_DELIVERY', label: 'Nhập giao thất bại' },
  { value: 'TRANSFER', label: 'Nhập điều chuyển' },
  { value: 'OTHER', label: 'Nhập khác' },
];

export interface ReceiptLineItem {
  _id?: string;
  id?: string;
  lineNo?: number;
  productId: string;
  productNameSnapshot?: string;
  productSkuSnapshot?: string;
  productSpec?: ProductSpecInfo | null;
  lotId?: string;
  lotLabelSnapshot?: string;
  lotSpec?: LotSpecInfo | null;
  packagingSnapshot?: PackagingSnapshot;
  enteredQty: string;
  qtyBase?: string;
  enteredUomCodeSnapshot?: string;
  enteredUnit?: string;
  baseUnitSnapshot?: string;
  note?: string;
  details?: { qualityCode?: string; receivingLocationId?: string };
  destinationLocationId?: string;
  destinationLocationCode?: string;
  destinationLocationName?: string | null;
  qualityCode?: string;
}

export interface GenericReceiptDocument {
  _id: string;
  documentNo: string;
  documentKind: GoodsReceiptKind;
  workflowStatus: string;
  version: number;
  createdAt?: string;
  occurredAt?: string;
  note?: string;
  evidenceIds?: string[];
  lineCount?: number;
  totalQtyBase?: string;
  totalsByBaseUnit?: Array<{ unit: string | null; quantity: string }>;
  updatedAt?: string;
  capabilities?: {
    edit?: boolean;
    submit?: boolean;
    cancel?: boolean;
    approve?: boolean;
    post?: boolean;
    reverse?: boolean;
  };
  header: {
    warehouseId?: string;
    warehouseName?: string;
    purchaseOrderId?: string;
    supplierId?: string;
    supplierName?: string;
    returnId?: string;
    failedDeliveryId?: string;
    goodsIssueId?: string;
    dispatchId?: string;
    transferRequestId?: string;
    originalReceiptId?: string;
    reason?: string;
    receivedAt?: string;
    postedAt?: string;
    delivererName?: string;
  };
  lines?: ReceiptLineItem[];
  purchase?: ReceivingDocument;
}

export { receiptCreatePermission } from './receiptPermissions';

export interface OtherReceiptLine {
  productId: string;
  lotId: string;
  enteredUnit: string;
  enteredQty: string;
  destinationLocationId: string;
  qualityCode: 'GOOD' | 'DAMAGED' | 'PENDING' | 'BLOCKED';
}
type OtherDraft = { reason: string; note?: string; originalReceiptId?: string; lines: OtherReceiptLine[] };
type CommandInput = { id: string; expectedVersion: number; operationKey: string };
type ReceiptList = { items: GenericReceiptDocument[]; total: number; page: number; limit: number };
type NativeReceipt = Omit<GenericReceiptDocument, 'lines'> & { items?: ReceiptLineItem[]; lines?: ReceiptLineItem[] };
type Evidence = { _id: string; originalName?: string };
type SourceKind = 'CUSTOMER_RETURN' | 'FAILED_DELIVERY';
export type SourceQuality = 'GOOD' | 'DAMAGED' | 'BLOCKED';
type SourceReceiptLineInput = { lineId: string; qtyBase: string; locationId: string; qualityCode: SourceQuality;
  portions?: Array<{ packagingState: 'OPEN' | 'LOOSE'; quantityBase: string; measuredVolumeMm3?: string }> };
export type SourceReceiptInput = { kind: SourceKind; id: string; body: {
  expectedVersion: number; idempotencyKey: string; note?: string; evidenceIds: string[]; lines: SourceReceiptLineInput[];
} };

export const receiptsApi = baseApi.injectEndpoints({
  endpoints: builder => ({
    getReceiptsList: builder.query<ApiResponse<ReceiptList>, {
      kind?: GoodsReceiptKind; status?: string; q?: string; from?: string; to?: string; page?: number; limit?: number; warehouseId?: string;
    }>({
      query: params => ({ url: '/goods-receipts', params }),
      providesTags: ['PurchaseOrders', 'ReturnWorkflows', 'Transfers'],
    }),
    getGenericReceiptDetail: builder.query<ApiResponse<GenericReceiptDocument>, string>({
      query: id => `/goods-receipts/${encodeURIComponent(id)}`,
      transformResponse: (response: ApiResponse<NativeReceipt>) => {
        const doc = response.data;
        return { ...response, data: {
          ...doc, lines: doc.items ?? doc.lines ?? [],
          ...(doc.documentKind === 'PURCHASE' && { purchase: receivingDocumentDto(doc as unknown as NativeReceivingDocument) }),
        } };
      },
      providesTags: ['PurchaseOrders', 'ReturnWorkflows', 'Transfers'],
    }),
    createOtherReceipt: builder.mutation<ApiResponse<CommandReceipt>, OtherDraft & { warehouseId: string; operationKey: string }>({
      query: body => ({ url: '/goods-receipts/other', method: 'POST', body }),
      invalidatesTags: ['PurchaseOrders'],
    }),
    updateOtherReceipt: builder.mutation<ApiResponse<CommandReceipt>, CommandInput & Omit<OtherDraft, 'originalReceiptId'> & { originalReceiptId?: string | null }>({
      query: ({ id, ...body }) => ({ url: `/goods-receipts/other/${encodeURIComponent(id)}`, method: 'PUT', body }),
      invalidatesTags: ['PurchaseOrders'],
    }),
    submitOtherReceipt: builder.mutation<ApiResponse<CommandReceipt>, CommandInput>({
      query: ({ id, ...body }) => ({ url: `/goods-receipts/other/${encodeURIComponent(id)}/submit`, method: 'POST', body }),
      invalidatesTags: ['PurchaseOrders'],
    }),
    approveOtherReceipt: builder.mutation<ApiResponse<CommandReceipt>, CommandInput & { decision: 'APPROVE' | 'REJECT'; reason: string }>({
      query: ({ id, ...body }) => ({ url: `/goods-receipts/other/${encodeURIComponent(id)}/approve`, method: 'POST', body }),
      invalidatesTags: ['PurchaseOrders'],
    }),
    postOtherReceipt: builder.mutation<ApiResponse<CommandReceipt>, CommandInput>({
      query: ({ id, ...body }) => ({ url: `/goods-receipts/other/${encodeURIComponent(id)}/post`, method: 'POST', body }),
      invalidatesTags: ['PurchaseOrders', 'NativeStock', 'WarehouseLocations', 'Lots'],
    }),
    cancelOtherReceipt: builder.mutation<ApiResponse<CommandReceipt>, CommandInput & { reason: string }>({
      query: ({ id, ...body }) => ({ url: `/goods-receipts/other/${encodeURIComponent(id)}/cancel`, method: 'POST', body }),
      invalidatesTags: ['PurchaseOrders'],
    }),
    reverseOtherReceipt: builder.mutation<ApiResponse<CommandReceipt>, CommandInput & { reason: string; evidenceIds: string[] }>({
      query: ({ id, ...body }) => ({ url: `/goods-receipts/other/${encodeURIComponent(id)}/reverse`, method: 'POST', body }),
      invalidatesTags: ['PurchaseOrders', 'NativeStock', 'WarehouseLocations', 'Lots'],
    }),
    otherReversalPreflight: builder.query<ApiResponse<{ eligible: boolean; reason?: string; receiptVersion?: number }>, string>({
      query: id => `/goods-receipts/other/${encodeURIComponent(id)}/reversal-preflight`,
      providesTags: ['PurchaseOrders'],
    }),
    uploadReceiptEvidence: builder.mutation<ApiResponse<Evidence>, { id: string; file: File }>({
      query: ({ id, file }) => {
        const body = new FormData();
        body.append('file', file);
        return { url: `/return-workflows/${encodeURIComponent(id)}/evidence`, method: 'POST', body };
      },
      invalidatesTags: ['PurchaseOrders', 'ReturnWorkflows'],
    }),
    receiveReturnSource: builder.mutation<ApiResponse<CommandReceipt>, SourceReceiptInput>({
      query: ({ kind, id, body }) => ({
        url: `/${kind === 'CUSTOMER_RETURN' ? 'customer-returns' : 'failed-deliveries'}/${encodeURIComponent(id)}/receipt`,
        method: 'POST', body,
      }),
      invalidatesTags: ['ReturnWorkflows', 'PurchaseOrders', 'NativeStock', 'WarehouseLocations', 'Lots'],
    }),
  }),
});

export const {
  useGetReceiptsListQuery, useGetGenericReceiptDetailQuery, useCreateOtherReceiptMutation, useUpdateOtherReceiptMutation,
  useSubmitOtherReceiptMutation, useApproveOtherReceiptMutation, usePostOtherReceiptMutation, useCancelOtherReceiptMutation,
  useReverseOtherReceiptMutation, useOtherReversalPreflightQuery,
  useUploadReceiptEvidenceMutation, useReceiveReturnSourceMutation,
} = receiptsApi;
