import { baseApi } from '@shared/lib';
import type {
  ListReplenishmentsParams,
  ListReplenishmentsResponse,
  ReplenishmentDetail,
  CreateReplenishmentInput,
  UpdateReplenishmentInput,
  SubmitReplenishmentInput,
  ReviewReplenishmentInput,
  ReplenishmentOptionsResponse,
  SubmissionItemDTO,
  SubmissionDetailDTO,
} from '../replenishmentTypes';

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  code?: string;
  fieldErrors?: Array<{ field: string; message: string }>;
  details?: Record<string, unknown>;
}

export const replenishmentsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getReplenishments: builder.query<
      ApiResponse<ListReplenishmentsResponse>,
      ListReplenishmentsParams | void
    >({
      query: (params) => ({
        url: '/replenishments',
        params: params || {},
      }),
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
      providesTags: (_res, _err, id) => [{ type: 'Replenishments', id }],
    }),

    getReplenishmentOptions: builder.query<
      ApiResponse<ReplenishmentOptionsResponse>,
      { mode?: 'CREATE' | 'FILTER' } | void
    >({
      query: (params) => ({
        url: '/replenishments/options',
        params: params || {},
      }),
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
      invalidatesTags: (_res, _err, { id }) => [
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
      invalidatesTags: (_res, _err, { id }) => [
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
  useGetReplenishmentsQuery,
  useGetReplenishmentByIdQuery,
  useGetReplenishmentOptionsQuery,
  useCreateReplenishmentMutation,
  useUpdateReplenishmentMutation,
  useSubmitReplenishmentMutation,
  useReviewReplenishmentMutation,
  useGetSubmissionsQuery,
  useGetSubmissionByVersionQuery,
} = replenishmentsApi;
