import { baseApi } from '@shared/lib';

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  code?: string;
  fieldErrors?: Array<{ field: string; message: string }>;
  details?: Record<string, unknown>;
}

export interface ProductUom {
  id: string;
  code: string;
  name: string;
}

export interface ProductConversionItem {
  id: string;
  version: number;
  uom: ProductUom;
  basePerUnit: string;
  validFrom: string;
  verificationReference?: string | null;
  createdBy?: { id: string; fullName: string } | null;
  isCurrent?: boolean;
}

export interface ProductListItem {
  id: string;
  sku: string;
  name: string;
  version: number;
  baseUom: ProductUom;
  wholeBaseUnits: boolean;
  isActive: boolean;
  category?: string | null;
  brand?: string | null;
  material?: string | null;
  surface?: string | null;
  nominalSize?: string | null;
  lengthMm?: string | number | null;
  widthMm?: string | number | null;
  thicknessMm?: string | number | null;
  origin?: string | null;
  description?: string | null;
  createdAt: string;
  updatedAt?: string | null;
}

export interface ProductDetailItem extends ProductListItem {
  currentConversions: ProductConversionItem[];
}

export interface ListProductsParams {
  page?: number;
  limit?: number;
  search?: string;
  nominalSize?: string;
  isActive?: boolean;
  sortBy?: 'createdAt' | 'sku' | 'name';
  sortOrder?: 'asc' | 'desc';
}

export interface ListProductsResponse {
  items: ProductListItem[];
  total: number;
  page: number;
  limit: number;
}

export interface CreateProductInput {
  sku: string;
  name: string;
  baseUomId: string;
  wholeBaseUnits?: boolean;
  lengthMm?: string;
  widthMm?: string;
  thicknessMm?: string;
  category?: string;
  brand?: string;
  material?: string;
  surface?: string;
  origin?: string;
  description?: string;
}

export interface UpdateProductInput {
  id: string;
  expectedVersion: number;
  name: string;
  lengthMm?: string;
  widthMm?: string;
  thicknessMm?: string;
  category?: string;
  brand?: string;
  material?: string;
  surface?: string;
  origin?: string;
  description?: string;
}

export interface ChangeProductStatusInput {
  id: string;
  expectedVersion: number;
  isActive: boolean;
  reason: string;
}

export interface CreateConversionInput {
  productId: string;
  expectedProductVersion: number;
  uomId: string;
  basePerUnit: string;
  validFrom: string;
  verificationReference: string;
}

export interface WarehousePolicyItem {
  id?: string;
  warehouse: {
    id: string;
    code: string;
    name: string;
  };
  minimumQtyBase: string;
  targetQtyBase: string;
  version: number;
  updatedAt?: string;
  updatedBy?: { id: string; fullName: string };
}

export interface ConfigurePolicyInput {
  productId: string;
  warehouseId: string;
  expectedVersion: number;
  minimumQtyBase: string;
  targetQtyBase?: string;
}

export interface ProductOptionsResponse {
  uoms: ProductUom[];
  warehouses?: Array<{ id: string; code: string; name: string }>;
}

export const productsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getProducts: builder.query<ApiResponse<ListProductsResponse>, ListProductsParams | void>({
      query: (params) => ({
        url: '/products',
        params: params || {},
      }),
      providesTags: (result) =>
        result?.data?.items
          ? [
              ...result.data.items.map(({ id }) => ({ type: 'Products' as const, id })),
              { type: 'Products' as const, id: 'LIST' },
            ]
          : [{ type: 'Products' as const, id: 'LIST' }],
    }),

    getProductById: builder.query<ApiResponse<ProductDetailItem>, string>({
      query: (id) => `/products/${id}`,
      providesTags: (_res, _err, id) => [{ type: 'Products', id }],
    }),

    getProductOptions: builder.query<ApiResponse<ProductOptionsResponse>, void>({
      query: () => '/products/options',
    }),

    createProduct: builder.mutation<ApiResponse<ProductListItem>, CreateProductInput>({
      query: (body) => ({
        url: '/products',
        method: 'POST',
        body,
      }),
      invalidatesTags: [{ type: 'Products', id: 'LIST' }],
    }),

    updateProduct: builder.mutation<ApiResponse<ProductListItem>, UpdateProductInput>({
      query: ({ id, ...body }) => ({
        url: `/products/${id}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Products', id },
        { type: 'Products', id: 'LIST' },
      ],
    }),

    changeProductStatus: builder.mutation<ApiResponse<ProductListItem>, ChangeProductStatusInput>({
      query: ({ id, ...body }) => ({
        url: `/products/${id}/status`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Products', id },
        { type: 'Products', id: 'LIST' },
      ],
    }),

    getProductConversions: builder.query<
      ApiResponse<{ items: ProductConversionItem[]; total: number; page: number; limit: number }>,
      { productId: string; page?: number; limit?: number; uomId?: string }
    >({
      query: ({ productId, ...params }) => ({
        url: `/products/${productId}/conversions`,
        params,
      }),
      providesTags: (_res, _err, { productId }) => [{ type: 'Products', id: `CONVERSIONS_${productId}` }],
    }),

    createProductConversion: builder.mutation<
      ApiResponse<ProductConversionItem>,
      CreateConversionInput
    >({
      query: ({ productId, ...body }) => ({
        url: `/products/${productId}/conversions`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_res, _err, { productId }) => [
        { type: 'Products', id: productId },
        { type: 'Products', id: `CONVERSIONS_${productId}` },
      ],
    }),

    getWarehousePolicies: builder.query<ApiResponse<WarehousePolicyItem[]>, string>({
      query: (productId) => `/products/${productId}/warehouse-policies`,
      providesTags: (_res, _err, productId) => [{ type: 'Products', id: `POLICIES_${productId}` }],
    }),

    configureWarehousePolicy: builder.mutation<ApiResponse<WarehousePolicyItem>, ConfigurePolicyInput>({
      query: ({ productId, warehouseId, ...body }) => ({
        url: `/products/${productId}/warehouse-policies/${warehouseId}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: (_res, _err, { productId }) => [
        { type: 'Products', id: productId },
        { type: 'Products', id: `POLICIES_${productId}` },
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetProductsQuery,
  useGetProductByIdQuery,
  useGetProductOptionsQuery,
  useCreateProductMutation,
  useUpdateProductMutation,
  useChangeProductStatusMutation,
  useGetProductConversionsQuery,
  useCreateProductConversionMutation,
  useGetWarehousePoliciesQuery,
  useConfigureWarehousePolicyMutation,
} = productsApi;
