import { baseApi } from '@shared/lib';
import type { CommandReceipt } from '@shared/lib/commandReceipt';
import type { ApiResponse } from '@features/purchase-orders/api/purchaseOrdersApi';
import type { ReceivingDocument } from '@features/purchase-orders/api/receivingApi';
import { receivingDocumentDto, receivingDocumentListDto, type NativeReceivingDocument } from '@features/purchase-orders/api/receivingMappers';

type CustodyQuery = { page?: number; limit?: number; status?: string; warehouseId?: string; purchaseOrderId?: string };

export const custodyApi = baseApi.injectEndpoints({
  endpoints: builder => ({
    listCustodyReceipts: builder.query<ApiResponse<{ items: ReceivingDocument[]; total: number; page: number; limit: number }>, CustodyQuery>({
      query: params => ({ url: '/custody-receipts', params }),
      transformResponse: receivingDocumentListDto,
      providesTags: ['PurchaseOrders'],
    }),
    getCustodyReceipt: builder.query<ApiResponse<ReceivingDocument>, string>({
      query: id => `/custody-receipts/${id}`,
      transformResponse: (response: ApiResponse<NativeReceivingDocument>) => ({ ...response, data: receivingDocumentDto(response.data) }),
      providesTags: ['PurchaseOrders'],
    }),
    postCustodyReceipt: builder.mutation<ApiResponse<CommandReceipt>, {
      id: string;
      body: {
        expectedVersion: number;
        operationKey: string;
        destinations: Array<{ lineId: string; locationId: string }>;
        packaging?: Array<{ lineId: string; portions: Array<{ packagingState: 'OPEN' | 'LOOSE'; quantityBase: string; measuredVolumeMm3?: string }> }>;
      };
    }>({
      query: ({ id, body }) => ({ url: `/custody-receipts/${id}/post`, method: 'POST', body }),
      invalidatesTags: (_result, error) => (error ? [] : ['PurchaseOrders', 'NativeStock', 'WarehouseLocations', 'Lots']),
    }),
    cancelCustodyReceipt: builder.mutation<ApiResponse<CommandReceipt>, {
      id: string;
      body: {
        expectedVersion: number;
        operationKey: string;
        reason: string;
      };
    }>({
      query: ({ id, body }) => ({ url: `/custody-receipts/${id}/cancel`, method: 'POST', body }),
      invalidatesTags: (_result, error) => (error ? [] : ['PurchaseOrders']),
    }),
    getCustodyReversalPreflight: builder.query<
      ApiResponse<{ eligible: boolean; reason?: string; receiptVersion: number }>,
      string
    >({
      query: id => `/custody-receipts/${id}/reversal-preflight`,
      providesTags: ['PurchaseOrders'],
    }),
    reverseCustodyReceipt: builder.mutation<ApiResponse<CommandReceipt>, {
      id: string;
      body: {
        expectedVersion: number;
        operationKey: string;
        reason: string;
        evidenceIds?: string[];
      };
    }>({
      query: ({ id, body }) => ({ url: `/custody-receipts/${id}/reverse`, method: 'POST', body }),
      invalidatesTags: (_result, error) => (error ? [] : ['PurchaseOrders', 'NativeStock', 'WarehouseLocations', 'Lots']),
    }),
  }),
});

export const {
  useListCustodyReceiptsQuery,
  useGetCustodyReceiptQuery,
  usePostCustodyReceiptMutation,
  useCancelCustodyReceiptMutation,
  useGetCustodyReversalPreflightQuery,
  useReverseCustodyReceiptMutation,
} = custodyApi;
