import { baseApi } from '@shared/lib';
import type {
  ListReplenishmentsParams,
  ListReplenishmentsResponse,
  ReplenishmentDetail,
} from '../replenishmentTypes';

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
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
  }),
  overrideExisting: false,
});

export const {
  useGetReplenishmentsQuery,
  useGetReplenishmentByIdQuery,
} = replenishmentsApi;
