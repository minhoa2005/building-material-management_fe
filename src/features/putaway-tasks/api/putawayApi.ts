import { baseApi } from '@shared/lib';
import type { CommandReceipt } from '@shared/lib/commandReceipt';
import { putawayContextDto, putawayTaskDto, receivingDocumentListDto } from '@features/purchase-orders/api/receivingMappers';
import type { ApiResponse } from '@features/purchase-orders/api/purchaseOrdersApi';
import type {
  PutawayContext,
  ReceivingDocument,
  PutawayTaskDetail,
} from '@features/purchase-orders/api/receivingApi';

export interface PutawayListItem {
  _id: string;
  documentNo: string;
  workflowStatus: string;
  createdAt?: string;
  sourceReceipt: { id: string; documentNo?: string };
  plannedQtyBase: string;
  actualQtyBase: string;
  remainingQtyBase: string;
}

export const putawayApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getAwaitingPutawayQueue: builder.query<
      ApiResponse<{ items: ReceivingDocument[]; total: number; page: number; limit: number }>,
      { page?: number; limit?: number; warehouseId?: string; purchaseOrderId?: string; q?: string } | void
    >({
      query: (params) => ({
        url: '/purchase-receiving/queue',
        params: { stage: 'AWAITING_PUTAWAY', ...(params || {}) },
      }),
      transformResponse: receivingDocumentListDto,
      providesTags: ['PurchaseOrders'],
    }),

    getPutawayContext: builder.query<ApiResponse<PutawayContext>, string>({
      query: (receiptId) => `/goods-receipts/purchase/${receiptId}/putaway-context`,
      transformResponse: (response: ApiResponse<Parameters<typeof putawayContextDto>[0]>) => ({ ...response, data: putawayContextDto(response.data) }),
      providesTags: ['PurchaseOrders'],
    }),

    getPutawayTask: builder.query<ApiResponse<PutawayTaskDetail>, string>({
      query: (id) => `/putaway-tasks/${id}`,
      transformResponse: (response: ApiResponse<Parameters<typeof putawayTaskDto>[0]>) => ({ ...response, data: putawayTaskDto(response.data) }),
      providesTags: ['PurchaseOrders'],
    }),

    listPutawayTasks: builder.query<ApiResponse<{ items: PutawayListItem[]; total: number; page: number; limit: number }>,
      { page?: number; limit?: number; warehouseId?: string; status?: string; receiptId?: string; purchaseOrderId?: string; q?: string }>({
      query: params => ({ url: '/putaway-tasks', params }),
      providesTags: ['PurchaseOrders'],
    }),

    createPutawayTask: builder.mutation<
      ApiResponse<CommandReceipt>,
      {
        receiptId: string;
        body: {
          expectedVersion: number;
          creationKey: string;
          lines: Array<{
            receiptLineId: string;
            expectedPlacementVersion?: number;
            expectedSourceVersion: number;
            qtyBase: string;
            toLocationId: string;
          }>;
        };
      }
    >({
      query: ({ receiptId, body }) => ({
        url: `/goods-receipts/purchase/${receiptId}/putaway-tasks`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PurchaseOrders'],
    }),

    confirmPutawayTask: builder.mutation<
      ApiResponse<CommandReceipt>,
      {
        id: string;
        body: {
          expectedVersion: number;
          operationKey: string;
          lines: Array<{
            taskLineId: string;
            actualQtyBase: string;
          }>;
        };
      }
    >({
      query: ({ id, body }) => ({
        url: `/putaway-tasks/${id}/confirm`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PurchaseOrders'],
    }),

    cancelPutawayRemainder: builder.mutation<
      ApiResponse<CommandReceipt>,
      {
        id: string;
        body: {
          expectedVersion: number;
          operationKey: string;
          reason: string;
        };
      }
    >({
      query: ({ id, body }) => ({
        url: `/putaway-tasks/${id}/cancel-remainder`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PurchaseOrders'],
    }),
  }),
});

export const {
  useGetAwaitingPutawayQueueQuery,
  useListPutawayTasksQuery,
  useGetPutawayContextQuery,
  useGetPutawayTaskQuery,
  useCreatePutawayTaskMutation,
  useConfirmPutawayTaskMutation,
  useCancelPutawayRemainderMutation,
} = putawayApi;
