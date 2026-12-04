import { baseApi } from '@shared/lib';
import type { CommandReceipt } from '@shared/lib/commandReceipt';
import type { NativeReceivingDocument } from '@shared/types/receiving/receiving.types';
import { inspectionContextDto, receivingDocumentDto, receivingDocumentListDto } from '@features/receiving/api/receivingMappers';
import type { ApiResponse } from '@shared/api/apiResponse';
import type {
  InspectionDocument,
  InspectionListParams,
  InspectionContextResponse,
  CorrectionPreflight,
  InspectionCommandLinePayload,
} from '@shared/types/inspections/inspection.types';

export const inspectionsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getInspections: builder.query<
      ApiResponse<{ items: InspectionDocument[]; total: number; page: number; limit: number }>,
      InspectionListParams | void
    >({
      query: (params) => ({
        url: '/goods-inspections',
        params: params || {},
      }),
      transformResponse: receivingDocumentListDto,
      providesTags: ['PurchaseOrders'],
    }),

    getInspectionDetail: builder.query<ApiResponse<InspectionDocument>, string>({
      query: (id) => `/goods-inspections/${id}`,
      transformResponse: (response: ApiResponse<NativeReceivingDocument>) => ({ ...response, data: receivingDocumentDto(response.data) }),
      providesTags: ['PurchaseOrders'],
    }),

    getInspectionContext: builder.query<ApiResponse<InspectionContextResponse>, string>({
      query: (poId) => `/purchase-orders/${poId}/inspection-context`,
      transformResponse: (response: ApiResponse<Parameters<typeof inspectionContextDto>[0]>) => ({ ...response, data: inspectionContextDto(response.data) }),
      providesTags: ['PurchaseOrders'],
    }),

    createInspection: builder.mutation<
      ApiResponse<CommandReceipt>,
      {
        poId: string;
        body: {
          expectedPoVersion: number;
          creationKey: string;
          arrivedAt: string;
          deliveryReference?: string;
          deliveredBy?: string;
          lines: Array<{
            poLineId: string;
            lotId: string;
            enteredQty: string;
            enteredUnit?: string;
            qualityCode: 'GOOD' | 'DAMAGED' | 'PENDING' | 'BLOCKED';
            ownershipDecision: 'ACCEPT' | 'CUSTODY' | 'REJECT';
            packagingCondition: 'SEALED' | 'OPENED' | 'TORN' | 'UNKNOWN' | 'LOOSE';
            handlingNote?: string;
            receivingLocationId?: string;
          }>;
        };
      }
    >({
      query: ({ poId, body }) => ({
        url: `/purchase-orders/${poId}/inspections`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, error) => error ? [] : ['PurchaseOrders'],
    }),

    updateInspection: builder.mutation<
      ApiResponse<CommandReceipt>,
      {
        id: string;
        body: {
          expectedVersion: number;
          operationKey: string;
          expectedPoVersion: number;
          arrivedAt: string;
          deliveryReference?: string;
          deliveredBy?: string;
          lines: Array<{
            id?: string;
            poLineId: string;
            lotId: string;
            enteredQty: string;
            enteredUnit?: string;
            qualityCode: 'GOOD' | 'DAMAGED' | 'PENDING' | 'BLOCKED';
            ownershipDecision: 'ACCEPT' | 'CUSTODY' | 'REJECT';
            packagingCondition: 'SEALED' | 'OPENED' | 'TORN' | 'UNKNOWN' | 'LOOSE';
            handlingNote?: string;
            receivingLocationId?: string;
          }>;
        };
      }
    >({
      query: ({ id, body }) => ({
        url: `/goods-inspections/${id}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: (_result, error) => error ? [] : ['PurchaseOrders'],
    }),

    confirmInspection: builder.mutation<
      ApiResponse<CommandReceipt>,
      {
        id: string;
        body: {
          expectedVersion: number;
          expectedPoVersion: number;
          operationKey: string;
          destinations: Array<{
            inspectionItemId: string;
            locationId: string;
          }>;
        };
      }
    >({
      query: ({ id, body }) => ({
        url: `/goods-inspections/${id}/confirm`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, error) => error ? [] : ['PurchaseOrders'],
    }),

    cancelInspection: builder.mutation<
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
        url: `/goods-inspections/${id}/cancel`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PurchaseOrders'],
    }),

    reopenInspection: builder.mutation<
      ApiResponse<CommandReceipt>,
      {
        id: string;
        body: {
          expectedVersion: number;
          expectedPoVersion: number;
          operationKey: string;
          reason: string;
        };
      }
    >({
      query: ({ id, body }) => ({
        url: `/goods-inspections/${id}/reopen`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['PurchaseOrders'],
    }),

    getCorrectionPreflight: builder.query<ApiResponse<CorrectionPreflight>, string>({
      query: (id) => `/goods-inspections/${id}/correction-preflight`,
      providesTags: ['PurchaseOrders'],
    }),

    replaceInspection: builder.mutation<
      ApiResponse<CommandReceipt>,
      {
        id: string;
        body: {
          expectedPoVersion: number;
          arrivedAt: string;
          deliveryReference?: string;
          deliveredBy?: string;
          lines: Array<Omit<InspectionCommandLinePayload, 'id'>>;
          expectedVersion: number;
          operationKey: string;
          reason: string;
          evidenceIds?: string[];
        };
      }
    >({
      query: ({ id, body }) => ({
        url: `/goods-inspections/${id}/corrections`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, error) => (error ? [] : ['PurchaseOrders']),
    }),
  }),
});

export const {
  useGetInspectionsQuery,
  useGetInspectionDetailQuery,
  useLazyGetInspectionDetailQuery,
  useGetInspectionContextQuery,
  useCreateInspectionMutation,
  useUpdateInspectionMutation,
  useConfirmInspectionMutation,
  useCancelInspectionMutation,
  useReopenInspectionMutation,
  useGetCorrectionPreflightQuery,
  useLazyGetCorrectionPreflightQuery,
  useReplaceInspectionMutation,
} = inspectionsApi;
