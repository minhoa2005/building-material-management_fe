import { baseApi } from '@shared/lib';
import type { CommandReceipt } from '@shared/lib/commandReceipt';
import type { NativeReceivingDocument } from '@shared/types/receiving/receiving.types';
import { inspectionContextDto, receivingDocumentDto, receivingDocumentListDto } from '@features/receiving/api/receivingMappers';
import type { ApiResponse } from '@shared/api/apiResponse';
import type {
  InspectionDocument,
  InspectionListParams,
  InspectionContextResponse,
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
          lines: Array<Omit<InspectionCommandLinePayload, 'id'>>;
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
          lines: Array<InspectionCommandLinePayload>;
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

    receiveInspection: builder.mutation<
      ApiResponse<CommandReceipt>,
      {
        id: string;
        body: {
          expectedVersion: number;
          expectedPoVersion: number;
          operationKey: string;
        };
      }
    >({
      query: ({ id, body }) => ({
        url: `/goods-inspections/${id}/receive`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, error) =>
        error ? [] : ['PurchaseOrders', 'Lots', 'Suppliers', 'NativeStock', 'WarehouseLocations'],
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
  }),
});

export const {
  useGetInspectionsQuery,
  useGetInspectionDetailQuery,
  useLazyGetInspectionDetailQuery,
  useGetInspectionContextQuery,
  useCreateInspectionMutation,
  useUpdateInspectionMutation,
  useReceiveInspectionMutation,
  useCancelInspectionMutation,
} = inspectionsApi;
