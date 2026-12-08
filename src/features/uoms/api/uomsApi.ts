import { baseApi } from '@shared/lib';
import type {
  Uom,
  UomPaginationResult,
  CreateUomDto,
  UpdateUomDto,
  ToggleUomStatusDto,
  GetUomsParams,
} from '../types';

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface UomLookupItem {
  code: string;
  name: string;
  isCarton?: boolean;
  isActive?: boolean;
}

export const uomsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    packagingUnit: builder.query<{code:string; name:string} | null, void>({
      query: () => '/uoms/packaging-unit',
      transformResponse: (response: ApiResponse<{code:string; name:string} | null>) => response.data,
      providesTags: ['Uom'],
    }),
    getUomLookup: builder.query<ApiResponse<{ items: UomLookupItem[] }>, void>({
      query: () => '/uoms/lookup',
      providesTags: ['Uom'],
    }),
    getUoms: builder.query<ApiResponse<UomPaginationResult>, GetUomsParams | void>({
      query: (params) => ({
        url: '/uoms',
        params: params || {},
      }),
      providesTags: ['Uom'],
    }),
    getActiveUoms: builder.query<ApiResponse<UomPaginationResult>, void>({
      query: () => ({
        url: '/uoms',
        params: { isActive: 'true', limit: 100 },
      }),
      providesTags: ['Uom'],
    }),
    getUomById: builder.query<ApiResponse<Uom>, string>({
      query: (id) => `/uoms/${id}`,
      providesTags: (_res, _err, id) => [{ type: 'Uom', id }],
    }),
    createUom: builder.mutation<ApiResponse<Uom>, CreateUomDto>({
      query: (body) => ({
        url: '/uoms',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Uom'],
    }),
    updateUom: builder.mutation<ApiResponse<Uom>, { id: string; body: UpdateUomDto }>({
      query: ({ id, body }) => ({
        url: `/uoms/${id}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: (_res, _err, { id }) => ['Uom', { type: 'Uom', id }],
    }),
    toggleUomStatus: builder.mutation<
      ApiResponse<Uom>,
      { id: string; body: ToggleUomStatusDto }
    >({
      query: ({ id, body }) => ({
        url: `/uoms/${id}/status`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_res, _err, { id }) => ['Uom', { type: 'Uom', id }],
    }),
  }),
});

export const {
  useGetUomLookupQuery,
  useGetUomsQuery,
  useGetActiveUomsQuery,
  useGetUomByIdQuery,
  useCreateUomMutation,
  useUpdateUomMutation,
  useToggleUomStatusMutation,
} = uomsApi;
