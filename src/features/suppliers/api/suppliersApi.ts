import { baseApi } from '@shared/lib';

export interface ApiFieldError {
  path: string;
  message: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  code?: string;
  fieldErrors?: ApiFieldError[];
  details?: Record<string, unknown>;
}

export type SupplierCooperationStatus = 'ACTIVE' | 'SUSPENDED' | 'TERMINATED';

export interface SupplierListItem {
  id: string;
  _id?: string;
  code: string;
  name: string;
  contactName?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  taxCode?: string | null;
  notes?: string | null;
  status: SupplierCooperationStatus;
  statusReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type SupplierDetailItem = SupplierListItem;

export interface ListSuppliersParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: SupplierCooperationStatus | 'ALL';
}

export interface ListSuppliersResponse {
  items: SupplierListItem[];
  total: number;
  page: number;
  limit: number;
}

export interface CreateSupplierInput {
  code: string;
  name: string;
  contactName?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  taxCode?: string | null;
  notes?: string | null;
}

export interface UpdateSupplierInput {
  id: string;
  expectedUpdatedAt: string;
  name: string;
  contactName?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  taxCode?: string | null;
  notes?: string | null;
}

export interface ChangeSupplierStatusInput {
  id: string;
  expectedUpdatedAt: string;
  status: SupplierCooperationStatus;
  reason: string;
}

export interface SupplierHistoryChange {
  field: string;
  before?: unknown;
  after?: unknown;
}

export interface SupplierHistoryEvent {
  id: string;
  _id?: string;
  action: string;
  actorId?: string | null;
  actorSnapshot?: { username?: string; roleCode?: string } | null;
  actor?: { id: string; fullName: string } | null;
  reason?: string | null;
  changes?: SupplierHistoryChange[];
  occurredAt: string;
  recordedAt?: string;
  details?: Record<string, unknown> | null;
}

export type SupplierDocumentKind = 'PO' | 'GR_PURCHASE' | 'SUPPLIER_RETURN';

export interface SupplierDocumentItem {
  id: string;
  _id?: string;
  documentNo: string;
  documentKind: SupplierDocumentKind | string;
  workflowStatus: string;
  version?: number;
  header?: { warehouseId?: string | null } | null;
  createdAt: string;
  updatedAt?: string;
}

export interface SupplierNameItem {
  id: string;
  _id?: string;
  name: string;
}

function normalizeOptionalField(value?: string | null): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

function normalizeSupplier(raw: SupplierListItem & {
  cooperationStatus?: SupplierCooperationStatus;
  contactPerson?: string | null;
}): SupplierListItem {
  return {
    ...raw,
    id: raw.id || raw._id || '',
    contactName: raw.contactName ?? raw.contactPerson ?? null,
    status: raw.status ?? raw.cooperationStatus ?? 'ACTIVE',
  };
}

export const suppliersApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getSupplierNames: builder.query<ApiResponse<SupplierNameItem[]>, void>({
      query: () => '/suppliers/names',
      transformResponse: (response: ApiResponse<Array<{ _id?: string; id?: string; name: string }>>) => ({
        ...response,
        data: (response.data || []).map((item) => ({
          id: item.id || item._id || '',
          _id: item._id || item.id || '',
          name: item.name,
        })),
      }),
      providesTags: ['Suppliers', { type: 'Suppliers' as const, id: 'NAMES' }],
    }),

    getSuppliers: builder.query<ApiResponse<ListSuppliersResponse>, ListSuppliersParams | void>({
      query: (params) => {
        const queryParams: Record<string, string | number> = {};
        if (params?.page) queryParams.page = params.page;
        if (params?.limit) queryParams.limit = params.limit;
        if (params?.search?.trim()) queryParams.search = params.search.trim();
        if (params?.status && params.status !== 'ALL') {
          queryParams.status = params.status;
        }
        return {
          url: '/suppliers',
          params: queryParams,
        };
      },
      transformResponse: (response: ApiResponse<ListSuppliersResponse>) => {
        if (!response?.data?.items) return response;
        return {
          ...response,
          data: {
            ...response.data,
            items: response.data.items.map(normalizeSupplier),
          },
        };
      },
      providesTags: (result) =>
        result?.data?.items
          ? [
              ...result.data.items.map(({ id }) => ({ type: 'Suppliers' as const, id })),
              { type: 'Suppliers' as const, id: 'LIST' },
            ]
          : [{ type: 'Suppliers' as const, id: 'LIST' }],
    }),

    getSupplierById: builder.query<ApiResponse<SupplierDetailItem>, string>({
      query: (id) => `/suppliers/${id}`,
      transformResponse: (response: ApiResponse<SupplierDetailItem>) =>
        response?.data ? { ...response, data: normalizeSupplier(response.data) } : response,
      providesTags: (_res, _err, id) => [{ type: 'Suppliers', id }],
    }),

    createSupplier: builder.mutation<ApiResponse<SupplierDetailItem>, CreateSupplierInput>({
      query: (raw) => {
        const body: Record<string, unknown> = {
          code: raw.code.trim().toUpperCase(),
          name: raw.name.trim(),
        };
        const contactName = normalizeOptionalField(raw.contactName);
        const phone = normalizeOptionalField(raw.phone);
        const email = normalizeOptionalField(raw.email);
        const address = normalizeOptionalField(raw.address);
        const taxCode = normalizeOptionalField(raw.taxCode);
        const notes = normalizeOptionalField(raw.notes);

        if (contactName !== undefined) body.contactName = contactName;
        if (phone !== undefined) body.phone = phone;
        if (email !== undefined) body.email = email;
        if (address !== undefined) body.address = address;
        if (taxCode !== undefined) body.taxCode = taxCode;
        if (notes !== undefined) body.notes = notes;

        return {
          url: '/suppliers',
          method: 'POST',
          body,
        };
      },
      transformResponse: (response: ApiResponse<SupplierDetailItem>) =>
        response?.data ? { ...response, data: normalizeSupplier(response.data) } : response,
      invalidatesTags: [
        { type: 'Suppliers', id: 'LIST' },
        { type: 'Suppliers', id: 'NAMES' },
      ],
    }),

    updateSupplier: builder.mutation<ApiResponse<SupplierDetailItem>, UpdateSupplierInput>({
      query: ({ id, expectedUpdatedAt, ...raw }) => ({
        url: `/suppliers/${id}`,
        method: 'PUT',
        body: {
          expectedUpdatedAt,
          name: raw.name.trim(),
          contactName: normalizeOptionalField(raw.contactName) ?? null,
          phone: normalizeOptionalField(raw.phone) ?? null,
          email: normalizeOptionalField(raw.email) ?? null,
          address: normalizeOptionalField(raw.address) ?? null,
          taxCode: normalizeOptionalField(raw.taxCode) ?? null,
          notes: normalizeOptionalField(raw.notes) ?? null,
        },
      }),
      transformResponse: (response: ApiResponse<SupplierDetailItem>) =>
        response?.data ? { ...response, data: normalizeSupplier(response.data) } : response,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Suppliers', id },
        { type: 'Suppliers', id: 'LIST' },
        { type: 'Suppliers', id: 'NAMES' },
        { type: 'Suppliers', id: `HISTORY_${id}` },
      ],
    }),

    changeSupplierStatus: builder.mutation<ApiResponse<SupplierDetailItem>, ChangeSupplierStatusInput>({
      query: ({ id, expectedUpdatedAt, status, reason }) => ({
        url: `/suppliers/${id}/status`,
        method: 'PATCH',
        body: {
          expectedUpdatedAt,
          status,
          reason: reason.trim(),
        },
      }),
      transformResponse: (response: ApiResponse<SupplierDetailItem>) =>
        response?.data ? { ...response, data: normalizeSupplier(response.data) } : response,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Suppliers', id },
        { type: 'Suppliers', id: 'LIST' },
        { type: 'Suppliers', id: 'NAMES' },
        { type: 'Suppliers', id: `HISTORY_${id}` },
      ],
    }),

    getSupplierHistory: builder.query<
      ApiResponse<{ items: SupplierHistoryEvent[]; total: number; page: number; limit: number }>,
      { supplierId: string; page?: number; limit?: number }
    >({
      query: ({ supplierId, page = 1, limit = 10 }) => ({
        url: `/suppliers/${supplierId}/history`,
        params: { page, limit },
      }),
      providesTags: (_res, _err, { supplierId }) => [{ type: 'Suppliers', id: `HISTORY_${supplierId}` }],
    }),

    getSupplierDocuments: builder.query<
      ApiResponse<{ items: SupplierDocumentItem[]; total: number; page: number; limit: number }>,
      { supplierId: string; kind?: SupplierDocumentKind; page?: number; limit?: number }
    >({
      query: ({ supplierId, kind = 'PO', page = 1, limit = 10 }) => ({
        url: `/suppliers/${supplierId}/documents`,
        params: { kind, page, limit },
      }),
      providesTags: (_res, _err, { supplierId }) => [{ type: 'Suppliers', id: `DOCS_${supplierId}` }],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetSupplierNamesQuery,
  useGetSuppliersQuery,
  useGetSupplierByIdQuery,
  useLazyGetSupplierByIdQuery,
  useCreateSupplierMutation,
  useUpdateSupplierMutation,
  useChangeSupplierStatusMutation,
  useGetSupplierHistoryQuery,
  useGetSupplierDocumentsQuery,
} = suppliersApi;
