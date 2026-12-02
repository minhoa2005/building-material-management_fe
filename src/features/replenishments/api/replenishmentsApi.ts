import { baseApi } from '@shared/lib';
import { adaptReplenishmentDetail, adaptReplenishmentListItem } from './nativeReplenishmentMapping';
import type {
  ListReplenishmentsParams,
  ListReplenishmentsResponse,
  ReplenishmentDetail,
  CreateReplenishmentInput,
  UpdateReplenishmentInput,
  SubmitReplenishmentInput,
  ReviewReplenishmentInput,
  ReplenishmentOptionProduct,
  ReplenishmentOptionsResponse,
  SubmissionItemDTO,
  SubmissionDetailDTO,
  ReplenishmentEvaluation,
  ReplenishmentLineSuggestion,
  ReplenishmentSourceInput,
  SuggestReplenishmentInput,
} from '../replenishmentTypes';

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  code?: string;
  fieldErrors?: Array<{ field: string; message: string }>;
  details?: Record<string, unknown>;
}

export interface ReplenishmentLotOption {
  id: string;
  manufacturerLot: string;
  piecesPerCarton: number;
}

export interface GetReplenishmentSourceOptionsParams {
  type: 'stocktakes' | 'saleorders';
  productId?: string;
  warehouseId?: string;
  requestId?: string;
  page?: number;
  limit?: number;
}

export interface ReplenishmentSourceDocItem {
  id?: string;
  productId: string;
  label: string;
}

export interface ReplenishmentSourceDocument {
  id: string;
  documentNo: string;
  documentType: 'stocktakes' | 'sales_orders';
  version: number;
  warehouseId?: string;
  items: ReplenishmentSourceDocItem[];
}

export interface ReplenishmentSourceOptionsResponse {
  items: ReplenishmentSourceDocument[];
  total: number;
  page: number;
  limit: number;
}

export const replenishmentsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    evaluateReplenishment: builder.mutation<ApiResponse<ReplenishmentEvaluation[]>, {
      warehouseId: string; neededOn: string; requestId?: string;
      lines: Array<{
        productId: string;
        source?: ReplenishmentSourceInput;
        id?: string;
        lotId?: string;
        enteredUnit?: string;
        enteredQty?: string;
        reasonNote?: string;
      }>;
    }>({ query: body => ({ url: '/replenishments/evaluate', method: 'POST', body }) }),
    suggestReplenishment: builder.mutation<
      ApiResponse<ReplenishmentLineSuggestion[]>,
      SuggestReplenishmentInput
    >({
      query: (body) => ({
        url: '/replenishments/suggestions',
        method: 'POST',
        body,
      }),
    }),
    cancelReplenishment: builder.mutation<ApiResponse<{id: string}>, {
      id: string; expectedVersion: number; operationKey: string; reason: string;
    }>({
      query: ({id, ...body}) => ({ url: `/replenishments/${id}/cancel`, method: 'POST', body }),
      invalidatesTags: (_result, _error, {id}) => [{type:'Replenishments',id}, {type:'Replenishments',id:'LIST'}],
    }),
    closeReplenishment: builder.mutation<ApiResponse<{id: string}>, {
      id: string; expectedVersion: number; operationKey: string; reason: string;
    }>({
      query: ({id, ...body}) => ({ url: `/replenishments/${id}/close`, method: 'POST', body }),
      invalidatesTags: (_result, _error, {id}) => [{type:'Replenishments',id}, {type:'Replenishments',id:'LIST'}],
    }),
    getReplenishments: builder.query<
      ApiResponse<ListReplenishmentsResponse>,
      ListReplenishmentsParams | void
    >({
      query: (params) => ({
        url: '/replenishments',
        params: params || {},
      }),
      transformResponse: (response: ApiResponse<ListReplenishmentsResponse>) => ({ ...response, data: { ...response.data, items: response.data.items.map(adaptReplenishmentListItem) } }),
      providesTags: (result) =>
        result?.data?.items
          ? [
              ...result.data.items.map(({ id }) => ({
                type: 'Replenishments' as const,
                id,
              })),
              { type: 'Replenishments' as const, id: 'LIST' },
            ]
          : [{ type: 'Replenishments' as const, id: 'LIST' }],
    }),

    getReplenishmentById: builder.query<ApiResponse<ReplenishmentDetail>, string>({
      query: (id) => `/replenishments/${id}`,
      transformResponse: (response: ApiResponse<unknown>) => ({ ...response, data: adaptReplenishmentDetail(response.data) }),
      providesTags: (_res, _err, id) => [{ type: 'Replenishments', id }],
    }),

    getReplenishmentOptions: builder.query<
      ApiResponse<ReplenishmentOptionsResponse>,
      { mode: 'CREATE' | 'FILTER'; requestId?: string; includePriceUnits?: true; warehousesOnly?: true } | void
    >({
      query: (params) => ({
        url: '/replenishments/options',
        params: params || {},
      }),
    }),
    searchReplenishmentProducts: builder.query<
      ApiResponse<{ items: Pick<ReplenishmentOptionProduct, 'id' | 'sku' | 'name' | 'baseUnit' | 'lengthMm' | 'widthMm' | 'imageUrls'>[] }>,
      string
    >({
      query: (q) => ({ url: '/replenishments/options/products', params: { q } }),
    }),
    getReplenishmentProductOptions: builder.query<ApiResponse<ReplenishmentOptionProduct>, string>({
      query: (productId) => `/replenishments/options/products/${productId}`,
    }),
    getReplenishmentSourceOptions: builder.query<
      ApiResponse<ReplenishmentSourceOptionsResponse>,
      GetReplenishmentSourceOptionsParams
    >({
      query: (params) => ({
        url: '/replenishments/options/sources',
        params,
      }),
    }),
    getReplenishmentLotOptions: builder.infiniteQuery<
      ApiResponse<{ items: ReplenishmentLotOption[]; total: number; page: number; limit: number }>,
      { productId: string; warehouseId: string; requestId?: string },
      number
    >({
      infiniteQueryOptions: {
        initialPageParam: 1,
        getNextPageParam: ({ data }) => data.page * data.limit < data.total ? data.page + 1 : undefined,
      },
      query: ({ queryArg, pageParam }) => ({
        url: '/replenishments/options/lots',
        params: {
          productId: queryArg.productId,
          warehouseId: queryArg.warehouseId,
          ...(queryArg.requestId ? { requestId: queryArg.requestId } : {}),
          page: pageParam,
          limit: 100,
        },
      }),
      providesTags: ['Lots'],
    }),

    createReplenishment: builder.mutation<
      ApiResponse<{
        id: string;
        version: number;
        workflowStatus: string;
        operationId: string;
        approvalId: string | null;
        replayed: boolean;
      }>,
      CreateReplenishmentInput
    >({
      query: (body) => ({
        url: '/replenishments',
        method: 'POST',
        body,
      }),
      invalidatesTags: [{ type: 'Replenishments', id: 'LIST' }],
    }),

    updateReplenishment: builder.mutation<
      ApiResponse<{
        id: string;
        version: number;
        workflowStatus: string;
        operationId: string;
        replayed: boolean;
      }>,
      UpdateReplenishmentInput
    >({
      query: ({ id, ...body }) => ({
        url: `/replenishments/${id}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: (_res, err, { id }) => err ? [] : [
        { type: 'Replenishments', id },
        { type: 'Replenishments', id: 'LIST' },
      ],
    }),

    submitReplenishment: builder.mutation<
      ApiResponse<{
        id: string;
        version: number;
        workflowStatus: string;
        operationId: string;
        replayed: boolean;
      }>,
      SubmitReplenishmentInput
    >({
      query: ({ id, ...body }) => ({
        url: `/replenishments/${id}/submit`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_res, err, { id }) => err ? [] : [
        { type: 'Replenishments', id },
        { type: 'Replenishments', id: 'LIST' },
      ],
    }),

    reviewReplenishment: builder.mutation<
      ApiResponse<{
        id: string;
        version: number;
        workflowStatus: string;
        approvalId: string;
        replayed: boolean;
      }>,
      ReviewReplenishmentInput
    >({
      query: ({ id, ...body }) => ({
        url: `/replenishments/${id}/review`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Replenishments', id },
        { type: 'Replenishments', id: 'LIST' },
      ],
    }),

    getSubmissions: builder.query<
      ApiResponse<{ items: SubmissionItemDTO[]; total: number; page: number; limit: number }>,
      { id: string; page?: number; limit?: number }
    >({
      query: ({ id, page = 1, limit = 10 }) => ({
        url: `/replenishments/${id}/submissions`,
        params: { page, limit },
      }),
      providesTags: (_res, _err, { id }) => [{ type: 'Replenishments', id: `SUBMISSIONS_${id}` }],
    }),

    getSubmissionByVersion: builder.query<
      ApiResponse<SubmissionDetailDTO>,
      { id: string; version: number }
    >({
      query: ({ id, version }) => `/replenishments/${id}/submissions/${version}`,
    }),
  }),
  overrideExisting: false,
});

export const {
  useEvaluateReplenishmentMutation,
  useSuggestReplenishmentMutation,
  useCancelReplenishmentMutation,
  useCloseReplenishmentMutation,
  useGetReplenishmentsQuery,
  useGetReplenishmentByIdQuery,
  useGetReplenishmentOptionsQuery,
  useSearchReplenishmentProductsQuery,
  useLazyGetReplenishmentProductOptionsQuery,
  useGetReplenishmentSourceOptionsQuery,
  useLazyGetReplenishmentSourceOptionsQuery,
  useGetReplenishmentLotOptionsInfiniteQuery,
  useCreateReplenishmentMutation,
  useUpdateReplenishmentMutation,
  useSubmitReplenishmentMutation,
  useReviewReplenishmentMutation,
  useGetSubmissionsQuery,
  useGetSubmissionByVersionQuery,
} = replenishmentsApi;
