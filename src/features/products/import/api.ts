import { baseApi } from '@shared/lib';
import type { RowIssue } from '@shared/components';

export type ProductImportBody = {
  products: Array<Record<string, unknown>>;
  lots: Array<Record<string, unknown>>;
};

export type ProductImportRowResponse = {
  index: number;
  rowNo: number;
  status: 'NEW' | 'EXISTS' | 'ERROR';
  errors: RowIssue[];
};

export type ProductImportResponse = {
  valid: boolean;
  summary: {
    newProducts: number;
    existingProducts: number;
    newLots: number;
    existingLots: number;
    errors: number;
  };
  products: ProductImportRowResponse[];
  lots: ProductImportRowResponse[];
};

const unwrap = <T,>(r: { data: T }) => r.data;

export const productImportApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    productImportPreview: builder.mutation<ProductImportResponse, ProductImportBody>({
      query: (body) => ({ url: '/products/import/preview', method: 'POST', body }),
      transformResponse: unwrap,
    }),
    productImport: builder.mutation<ProductImportResponse, ProductImportBody>({
      query: (body) => ({ url: '/products/import', method: 'POST', body }),
      transformResponse: unwrap,
      invalidatesTags: ['Products', 'Lots'],
    }),
  }),
});

export const { useProductImportPreviewMutation, useProductImportMutation } = productImportApi;
