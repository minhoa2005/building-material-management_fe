import { baseApi } from '@shared/lib';
import { receivingDocumentDto } from './receivingMappers';
import type { NativeReceivingDocument, ReceivingDocument } from '@shared/types/receiving/receiving.types';
import type { ApiResponse } from '@shared/api/apiResponse';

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
