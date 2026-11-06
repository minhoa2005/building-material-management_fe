import { baseApi } from '@shared/lib';
export type LotOption = { id: string; manufacturerLot: string; identificationStatus: string; tone?: string; calibre?: string };
export const lotsApi = baseApi.injectEndpoints({ endpoints: (build) => ({
  getLots: build.query<{ data: { items: LotOption[] } }, { productId?: string; limit?: number }>({
    query: (params) => ({ url: '/lots', params }), providesTags: ['Lots'],
    transformResponse: (response: { data: { items: (LotOption & { _id?: string })[] } }) => ({ data: { ...response.data, items: response.data.items.map((lot) => ({ ...lot, id: lot.id || lot._id || '' })) } }),
  }),
}) });
export const { useGetLotsQuery } = lotsApi;
