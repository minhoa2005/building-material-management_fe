import { baseApi } from '@shared/lib';

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  code?: string;
  fieldErrors?: Array<{ field: string; message: string }>;
  details?: Record<string, unknown>;
}

export type SupplierCooperationStatus = 'ACTIVE' | 'SUSPENDED' | 'TERMINATED';

export interface SupplierListItem {
  id: string;
  code: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  taxCode?: string | null;
  contactName?: string | null;
  contactPerson?: string | null;
  cooperationStatus: SupplierCooperationStatus;
  isActive: boolean;
  version?: number;
  expectedUpdatedAt?: string;
  createdAt: string;
}

export interface SupplierDetailItem extends SupplierListItem {
  address?: string | null;
  notes?: string | null;
  statusReason?: string | null;
  updatedAt?: string | null;
}

export interface ListSuppliersParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: SupplierCooperationStatus | 'ALL';
  cooperationStatus?: SupplierCooperationStatus | 'ALL';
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
  phone?: string;
  email?: string;
  address?: string;
  taxCode?: string;
  contactName?: string;
  contactPerson?: string;
  notes?: string;
}

export interface UpdateSupplierInput {
  id: string;
  expectedVersion?: number;
  expectedUpdatedAt?: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  taxCode?: string;
  contactName?: string;
  contactPerson?: string;
  notes?: string;
}

export interface ChangeSupplierStatusInput {
  id: string;
  expectedVersion?: number;
  expectedUpdatedAt?: string;
  status?: SupplierCooperationStatus;
  cooperationStatus?: SupplierCooperationStatus;
  reason: string;
}

export interface SupplierHistoryEvent {
  id: string;
  action: string;
  actor?: { id: string; fullName: string } | null;
  occurredAt: string;
  details?: Record<string, unknown>;
}

export interface SupplierDocumentItem {
  id: string;
  documentNo: string;
  documentKind: string;
  date: string;
  status: string;
  warehouse?: { id: string; code: string; name: string } | null;
  lineCount?: number;
}

export interface SupplierNameItem {
  id: string;
  _id?: string;
  name: string;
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
        const status = params?.status || params?.cooperationStatus;
        if (status && status !== 'ALL') {
          queryParams.status = status;
        }
        return {
          url: '/suppliers',
          params: queryParams,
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
      providesTags: (_res, _err, id) => [{ type: 'Suppliers', id }],
    }),

    createSupplier: builder.mutation<ApiResponse<SupplierDetailItem>, CreateSupplierInput>({
      query: (raw) => {
        const body: Record<string, unknown> = {
          code: raw.code,
          name: raw.name,
        };
        const contactName = raw.contactName || raw.contactPerson;
        if (contactName) body.contactName = contactName;
        if (raw.phone) body.phone = raw.phone;
        if (raw.email) body.email = raw.email;
        if (raw.address) body.address = raw.address;
        if (raw.taxCode) body.taxCode = raw.taxCode;
        if (raw.notes) body.notes = raw.notes;
        return {
          url: '/suppliers',
          method: 'POST',
          body,
        };
      },
      invalidatesTags: [{ type: 'Suppliers', id: 'LIST' }],
    }),

    updateSupplier: builder.mutation<ApiResponse<SupplierDetailItem>, UpdateSupplierInput>({
      query: ({ id, ...raw }) => {
        const body: Record<string, unknown> = {
          expectedUpdatedAt: raw.expectedUpdatedAt || new Date().toISOString(),
          name: raw.name,
        };
        const contactName = raw.contactName || raw.contactPerson;
        if (contactName) body.contactName = contactName;
        if (raw.phone !== undefined) body.phone = raw.phone;
        if (raw.email !== undefined) body.email = raw.email;
        if (raw.address !== undefined) body.address = raw.address;
        if (raw.taxCode !== undefined) body.taxCode = raw.taxCode;
        if (raw.notes !== undefined) body.notes = raw.notes;
        return {
          url: `/suppliers/${id}`,
          method: 'PUT',
          body,
        };
      },
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Suppliers', id },
        { type: 'Suppliers', id: 'LIST' },
      ],
    }),

    changeSupplierStatus: builder.mutation<ApiResponse<SupplierDetailItem>, ChangeSupplierStatusInput>({
      query: ({ id, ...raw }) => ({
        url: `/suppliers/${id}/status`,
        method: 'PATCH',
        body: {
          expectedUpdatedAt: raw.expectedUpdatedAt || new Date().toISOString(),
          status: raw.status || raw.cooperationStatus,
          reason: raw.reason,
        },
      }),
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Suppliers', id },
        { type: 'Suppliers', id: 'LIST' },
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
      { supplierId: string; kind?: 'PO' | 'GR_PURCHASE' | 'SUPPLIER_RETURN'; page?: number; limit?: number }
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
  useCreateSupplierMutation,
  useUpdateSupplierMutation,
  useChangeSupplierStatusMutation,
  useGetSupplierHistoryQuery,
  useGetSupplierDocumentsQuery,
} = suppliersApi;
