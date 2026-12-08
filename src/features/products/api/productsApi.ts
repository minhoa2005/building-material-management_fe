import { baseApi } from '@shared/lib';

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  code?: string;
  fieldErrors?: Array<{ path: string; message: string }>;
  details?: Record<string, unknown>;
}

export interface ProductUom {
  id: string;
  code: string;
  name: string;
  isCarton?: boolean;
}

export interface ProductConversionItem {
  id: string;
  version: number;
  uom: ProductUom | null;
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
  baseUnit?: string;
  manufacturerCode?: string;
  categoryId?: string;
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
  heightMm?: string | number | null;
  /** 09/12/2026 (Phase 5D): kg per base unit; missing means the load of a location cannot be checked. */
  unitWeightKg?: string | number | null;
  origin?: string | null;
  color?: string | null;
  imageUrls?: string[];
  description?: string | null;
  createdAt: string;
  updatedAt?: string | null;
}

export interface ProductDetailItem extends ProductListItem {
  currentConversions: ProductConversionItem[];
}

function normalizeProductItem<
  T extends Partial<ProductListItem> & {
    baseUomId?: string;
    category?: string | { name?: string | null; code?: string | null } | null;
    categoryName?: string | null;
  },
>(raw: T): Omit<T, 'category'> & {
  name: string;
  brand: string | null;
  category: string | null;
  baseUom: ProductUom;
  baseUnit: string;
  thicknessMm: string | number | null;
} {
  const baseUnit = raw.baseUnit || raw.baseUom?.code || raw.baseUom?.name || 'Viên';
  const baseUom: ProductUom =
    raw.baseUom && typeof raw.baseUom === 'object' && raw.baseUom.name
      ? raw.baseUom
      : {
          id: raw.baseUomId || raw.baseUom?.id || baseUnit,
          code: raw.baseUom?.code || baseUnit,
          name: raw.baseUom?.name || baseUnit,
        };
  const rawCategory: unknown = raw.category;
  const category =
    typeof rawCategory === 'object' && rawCategory !== null
      ? (rawCategory as { name?: string | null; code?: string | null }).name ??
        (rawCategory as { name?: string | null; code?: string | null }).code ??
        null
      : (rawCategory as string | null | undefined) ?? raw.categoryName ?? null;

  return {
    ...raw,
    name: raw.name || raw.sku || 'Sản phẩm',
    brand: raw.brand || raw.manufacturerCode || null,
    category,
    baseUom,
    baseUnit,
    thicknessMm: raw.thicknessMm ?? raw.heightMm ?? null,
  };
}

export interface ListProductsParams {
  page?: number;
  limit?: number;
  search?: string;
  nominalSize?: string;
  categoryId?: string;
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
  baseUnit: string;
  wholeBaseUnits?: boolean;
  lengthMm?: string;
  widthMm?: string;
  thicknessMm?: string;
  heightMm?: string;
  categoryId: string;
  brand?: string;
  manufacturerCode?: string;
  color?: string;
  material?: string;
  surface?: string;
  origin?: string;
  description?: string;
  imageUrls?: string[];
  images?: File[];
  conversions?: Array<{
    uomId: string;
    basePerUnit: string;
    validFrom?: string;
    verificationReference?: string;
  }>;
  stockThresholds?: Array<{
    warehouseId: string;
    minimumQty: string;
    targetQty?: string;
  }>;
}

export interface UpdateProductInput {
  id: string;
  expectedUpdatedAt: string;
  name: string;
  lengthMm: string;
  widthMm: string;
  heightMm: string;
  categoryId: string;
  manufacturerCode: string;
  color: string;
  baseUnit: string;
  wholeBaseUnits: boolean;
  /** null clears the weight; leave out to keep it. */
  unitWeightKg?: string | null;
  material?: string | null;
  surface?: string | null;
  origin?: string | null;
  description?: string | null;
}

export interface ChangeProductStatusInput {
  id: string;
  expectedUpdatedAt: string;
  isActive: boolean;
  reason: string;
}

export interface CreateConversionInput {
  productId: string;
  expectedProductVersion?: number;
  expectedUpdatedAt?: string;
  uomId: string;
  basePerUnit: string;
  validFrom: string;
  verificationReference: string;
}

export interface WarehousePolicyItem {
  warehouseId?: string;
  id?: string;
  warehouse: {
    id: string;
    code: string;
    name: string;
  };
  minimumQtyBase?: string;
  targetQtyBase?: string;
  minimumQty?: string;
  targetQty?: string;
  version?: number;
  expectedUpdatedAt?: string;
  updatedAt?: string;
  updatedBy?: { id: string; fullName: string };
}

export interface ConfigurePolicyInput {
  productId: string;
  warehouseId: string;
  expectedVersion?: number;
  expectedUpdatedAt?: string;
  minimumQtyBase?: string;
  targetQtyBase?: string;
  minimumQty?: string;
  targetQty?: string;
}

export interface ProductOptionsResponse {
  categories: Array<{ id: string; code: string; name: string }>;
  uoms: ProductUom[];
  warehouses?: Array<{ id: string; code: string; name: string }>;
}

export const productsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getProducts: builder.query<ApiResponse<ListProductsResponse>, ListProductsParams | void>({
      query: (params) => {
        const queryParams: Record<string, string | number> = {};
        if (params?.page) queryParams.page = params.page;
        if (params?.limit) queryParams.limit = params.limit;
        if (params?.search?.trim()) queryParams.search = params.search.trim();
        if (params?.categoryId) queryParams.categoryId = params.categoryId;
        if (typeof params?.isActive === 'boolean') {
          queryParams.isActive = params.isActive ? 'true' : 'false';
        }
        if (params?.sortBy) queryParams.sortBy = params.sortBy;
        if (params?.sortOrder) queryParams.sortOrder = params.sortOrder;
        return {
          url: '/products',
          params: queryParams,
        };
      },
      transformResponse: (response: ApiResponse<ListProductsResponse>) => {
        if (!response?.data?.items) return response;
        return {
          ...response,
          data: {
            ...response.data,
            items: response.data.items.map((item) => normalizeProductItem(item)),
          },
        };
      },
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
      transformResponse: (response: ApiResponse<ProductDetailItem>) => {
        if (!response?.data) return response;
        const normalized = normalizeProductItem(response.data);
        return {
          ...response,
          data: {
            ...normalized,
            currentConversions: response.data.currentConversions || [],
          },
        };
      },
      providesTags: (_res, _err, id) => [{ type: 'Products', id }],
    }),

    getProductOptions: builder.query<ApiResponse<ProductOptionsResponse>, void>({
      query: () => '/products/options',
    }),

    createProduct: builder.mutation<ApiResponse<ProductListItem>, CreateProductInput>({
      query: (raw) => {
        const body: Record<string, unknown> = {
          sku: raw.sku,
          name: raw.name,
          manufacturerCode: raw.manufacturerCode || raw.brand || 'OEM',
          categoryId: raw.categoryId,
          baseUnit: raw.baseUnit,
          wholeBaseUnits: raw.wholeBaseUnits ?? true,
          lengthMm: String(raw.lengthMm || '600'),
          widthMm: String(raw.widthMm || '600'),
          heightMm: String(raw.heightMm || raw.thicknessMm || '10'),
          color: raw.color || 'Mặc định',
          material: raw.material || undefined,
          surface: raw.surface || undefined,
          origin: raw.origin || undefined,
          description: raw.description || undefined,
          imageUrls: raw.imageUrls && raw.imageUrls.length > 0 ? raw.imageUrls : undefined,
          conversions: raw.conversions && raw.conversions.length > 0 ? raw.conversions : undefined,
          stockThresholds:
            raw.stockThresholds && raw.stockThresholds.length > 0
              ? raw.stockThresholds
              : undefined,
        };

        if (Array.isArray(raw.images) && raw.images.length > 0) {
          const formData = new FormData();
          raw.images.forEach((file) => {
            formData.append('images', file);
          });
          formData.append('payload', JSON.stringify(body));
          return {
            url: '/products',
            method: 'POST',
            body: formData,
          };
        }

        return {
          url: '/products',
          method: 'POST',
          body,
        };
      },
      transformResponse: (response: ApiResponse<ProductListItem>) => {
        if (!response?.data) return response;
        return {
          ...response,
          data: normalizeProductItem(response.data),
        };
      },
      invalidatesTags: [{ type: 'Products', id: 'LIST' }],
    }),

    updateProduct: builder.mutation<ApiResponse<ProductListItem>, UpdateProductInput>({
      query: ({ id, ...body }) => ({
        url: `/products/${id}`,
        method: 'PUT',
        body,
      }),
      transformResponse: (response: ApiResponse<ProductListItem>) => {
        if (!response?.data) return response;
        return {
          ...response,
          data: normalizeProductItem(response.data),
        };
      },
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Products', id },
        { type: 'Products', id: 'LIST' },
        { type: 'Products', id: `CONVERSIONS_${id}` },
      ],
    }),

    changeProductStatus: builder.mutation<ApiResponse<ProductListItem>, ChangeProductStatusInput>({
      query: ({ id, ...body }) => ({
        url: `/products/${id}/status`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (response: ApiResponse<ProductListItem>) => {
        if (!response?.data) return response;
        return {
          ...response,
          data: normalizeProductItem(response.data),
        };
      },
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
      transformResponse: (response: ApiResponse<WarehousePolicyItem[] | { items: WarehousePolicyItem[] }>) => {
        const items = Array.isArray(response?.data) ? response.data : response?.data?.items || [];
        return {
          ...response,
          data: items,
        };
      },
      providesTags: (_res, _err, productId) => [{ type: 'Products', id: `POLICIES_${productId}` }],
    }),

    configureWarehousePolicy: builder.mutation<ApiResponse<WarehousePolicyItem>, ConfigurePolicyInput>({
      query: ({ productId, warehouseId, ...raw }) => ({
        url: `/products/${productId}/warehouse-policies/${warehouseId}`,
        method: 'PUT',
        body: {
          expectedUpdatedAt: raw.expectedUpdatedAt || new Date().toISOString(),
          minimumQty: String(raw.minimumQty ?? raw.minimumQtyBase ?? '0'),
          targetQty: String(raw.targetQty ?? raw.targetQtyBase ?? '0'),
        },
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
