import { baseApi } from '@shared/lib';

const api = baseApi.injectEndpoints({
  endpoints: builder => ({
    documentCommand: builder.mutation<{ id: string; replayed?: boolean }, { url: string; body: object }>({
      query: ({ url, body }) => ({ url, method: 'POST', body }),
      transformResponse: (response: { data: { id: string; replayed?: boolean } }) => response.data,
      invalidatesTags: ['Orders', 'Transfers'],
    }),
  }),
});

export const { useDocumentCommandMutation } = api;
