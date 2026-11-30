import { baseApi } from '@shared/lib';
import type { LotSpecInfo, ProductSpecInfo } from '@shared/components';
import type { CommandReceipt } from '@shared/lib/commandReceipt';
import type { ReceivingContext, ReceivingDocument } from '@features/receiving/api/receivingApi';
import { inspectionContextDto, receivingDocumentDto, receivingDocumentListDto, type NativeReceivingDocument } from '@features/receiving/api/receivingMappers';
import type { ApiResponse } from '@features/purchase-orders/api/purchaseOrdersApi';

export interface InspectionLineItem {
  id?: string;
  _id?: string;
  poLineId: string;
  lotId: string;
  enteredQty: string;
  enteredUnit?: string;
  qtyBase?: string;
  qualityCode: 'GOOD' | 'DAMAGED' | 'PENDING' | 'BLOCKED';
  ownershipDecision: 'ACCEPT' | 'CUSTODY' | 'REJECT';
  packagingCondition: 'SEALED' | 'OPENED' | 'TORN' | 'UNKNOWN' | 'LOOSE';
  destinationLocationId?: string;
  handlingNote?: string;
  productSkuSnapshot?: string;
  productNameSnapshot?: string;
  productSpec?: ProductSpecInfo | null;
  lotSpec?: LotSpecInfo | null;
  packagingSnapshot?: { packageUnit?: string; baseUnitsPerPackage?: string } | null;
  baseUnitSnapshot?: string;
  enteredUomCodeSnapshot?: string;
  lotLabelSnapshot?: string;
}

export type InspectionDocument = ReceivingDocument;

export interface InspectionListParams {
  page?: number;
  limit?: number;
  status?: string;
  purchaseOrderId?: string;
  warehouseId?: string;
  q?: string;
}

export type InspectionContextResponse = ReceivingContext;

export interface CorrectionBlocker {
  documentType: string;
  documentId: string;
  documentNo: string;
  workflowStatus: string;
  action: string | null;
  message: string;
}

export interface CorrectionPreflight {
  eligible: boolean;
  blockers: CorrectionBlocker[];
  inspectionVersion: number;
  reason?: string;
}

export interface InspectionCommandLinePayload {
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
}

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
  useGetCorrectionPreflightQuery,
  useLazyGetCorrectionPreflightQuery,
  useReplaceInspectionMutation,
} = inspectionsApi;
