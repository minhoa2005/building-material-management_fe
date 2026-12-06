import { baseApi } from '@shared/lib';

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  code?: string;
  fieldErrors?: Array<{ field: string; message: string }>;
  details?: Record<string, unknown>;
}

export type LotOption = {
  id: string;
  manufacturerLot: string;
  identificationStatus: string;
  tone?: string;
  calibre?: string;
};

export interface LotListItem {
  stacking?:import('@shared/lib/rackFit').Stacking;
  id: string;
  _id?: string;
  productId?: string;
  product?: {
    id: string;
    sku: string;
    name: string;
  };
  manufacturerLot: string;
  /** Product base unit: the unit of every `quantityBase` of the lot. */
  uomCode?: string | null;
  uomName?: string | null;
  piecesPerCarton?: number;
  tone?: string;
  calibre?: string;
  identificationStatus: 'VERIFIED' | 'UNKNOWN' | string;
  hasScopedStock?: boolean;
  manufacturedOn?: string | null;
  version?: number;
  createdAt?: string;
  updatedAt?: string;
};

export interface LotStockDetail {
  warehouse: {
    id: string;
    code: string;
    name: string;
  };
  location?: {
    id: string;
    code: string;
    name: string;
  } | null;
  quality: string;
  owner?: {
    id: string;
    code: string;
    name: string;
  } | null;
  quantityBase: string | null;
}

export interface LotDetailItem extends LotListItem {
  identityLocked?: boolean;
  verificationReference?: string | null;
  verifiedAt?: string | null;
  verifiedBy?: { id: string; fullName: string } | null;
  notes?: string | null;
  stock?: LotStockDetail[];
}

export interface LotMovementItem {
  id: string;
  movementType: string;
  occurredAt: string;
  warehouse: {
    id: string;
    code: string;
    name: string;
  };
  location?: {
    id: string;
    code: string;
    name: string;
  } | null;
  changeQtyBase: string;
  resultingBalanceQtyBase: string;
  /** Set when quantities are withheld because a location is being blind counted. */
  document?: {
    id: string;
    documentNo: string;
    documentKind: string;
    access: 'READABLE' | 'UNAVAILABLE';
  } | null;
}

export interface ListLotsParams {
  page?: number;
  limit?: number;
  productId?: string;
  manufacturerLot?: string;
  tone?: string;
  calibre?: string;
  identificationStatus?: 'VERIFIED' | 'UNKNOWN';
  warehouseId?: string;
}

export interface ListLotsResponse {
  items: LotListItem[];
  total: number;
  page: number;
  limit: number;
}

// Khớp createLotSchema của BE (strict).
export interface CreateLotInput {
  stacking?: { cartonsPerLayer:number; maxLayers:number; lengthMm:string; widthMm:string; baseHeightMm:string; layerHeightMm:string };
  productId: string;
  manufacturerLot: string;
  tone?: string;
  calibre?: string;
  identificationStatus: 'VERIFIED' | 'UNKNOWN';
  verificationReference?: string;
  notes?: string;
  manufacturedOn?: string | null;
  piecesPerCarton: number;
  cartonLengthMm: string;
  cartonWidthMm: string;
  cartonHeightMm: string;
}

export interface UpdateLotInput {
  stacking?:import('@shared/lib/rackFit').Stacking;
  id: string;
  expectedVersion?: number;
  expectedUpdatedAt?: string;
  manufacturerLot?: string;
  tone?: string;
  calibre?: string;
  identificationStatus?: 'VERIFIED' | 'UNKNOWN';
  manufacturedOn?: string | null;
  piecesPerCarton?: number;
  cartonLengthMm?: string;
  cartonWidthMm?: string;
  cartonHeightMm?: string;
  verificationReference?: string | null;
  notes?: string | null;
}

export const lotsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getLots: builder.query<ApiResponse<ListLotsResponse>, ListLotsParams | void>({
      query: (params) => {
        const queryParams: Record<string, string | number> = {};
        if (params?.page) queryParams.page = params.page;
        if (params?.limit) queryParams.limit = params.limit;
        if (params?.productId) queryParams.productId = params.productId;
        if (params?.manufacturerLot?.trim()) queryParams.manufacturerLot = params.manufacturerLot.trim();
        if (params?.tone?.trim()) queryParams.tone = params.tone.trim();
        if (params?.calibre?.trim()) queryParams.calibre = params.calibre.trim();
        if (params?.identificationStatus) queryParams.identificationStatus = params.identificationStatus;
        if (params?.warehouseId) queryParams.warehouseId = params.warehouseId;
        return {
          url: '/lots',
          params: queryParams,
        };
      },
      transformResponse: (response: ApiResponse<ListLotsResponse>) => {
        const items = (response?.data?.items || []).map((lot: LotListItem) => ({
          ...lot,
          id: lot.id || lot._id || '',
          _id: lot._id || lot.id || '',
        }));
        return {
          ...response,
          data: {
            ...response?.data,
            items,
          },
        };
      },
      providesTags: (result) =>
        result?.data?.items
          ? [
              ...result.data.items.map(({ id }) => ({ type: 'Lots' as const, id })),
              { type: 'Lots' as const, id: 'LIST' },
            ]
          : [{ type: 'Lots' as const, id: 'LIST' }],
    }),

    getLotById: builder.query<ApiResponse<LotDetailItem>, string>({
      query: (id) => `/lots/${id}`,
      providesTags: (_res, _err, id) => [{ type: 'Lots', id }],
    }),

    createLot: builder.mutation<ApiResponse<LotListItem>, CreateLotInput>({
      query: (body) => ({
        url: '/lots',
        method: 'POST',
        body: { ...body, manufacturedOn: body.manufacturedOn || undefined },
      }),
      invalidatesTags: [{ type: 'Lots', id: 'LIST' }],
    }),

    updateLot: builder.mutation<ApiResponse<LotDetailItem>, UpdateLotInput>({
      query: ({ id, ...raw }) => {
        const body: Record<string, unknown> = {
          expectedUpdatedAt: raw.expectedUpdatedAt || new Date().toISOString(),
        };
        if (raw.manufacturerLot) body.manufacturerLot = raw.manufacturerLot;
        if (raw.tone) body.tone = raw.tone;
        if (raw.calibre) body.calibre = raw.calibre;
        if (raw.identificationStatus) body.identificationStatus = raw.identificationStatus;
        if (raw.verificationReference !== undefined) body.verificationReference = raw.verificationReference;
        if (raw.notes !== undefined) body.notes = raw.notes;
        if (raw.manufacturedOn !== undefined) body.manufacturedOn = raw.manufacturedOn;
        if (raw.piecesPerCarton) body.piecesPerCarton = Number(raw.piecesPerCarton);
        if (raw.cartonLengthMm) body.cartonLengthMm = String(raw.cartonLengthMm);
        if (raw.cartonWidthMm) body.cartonWidthMm = String(raw.cartonWidthMm);
        if (raw.stacking) body.stacking=raw.stacking;
        if (raw.cartonHeightMm) body.cartonHeightMm = String(raw.cartonHeightMm);
        return {
          url: `/lots/${id}`,
          method: 'PUT',
          body,
        };
      },
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Lots', id },
        { type: 'Lots', id: 'LIST' },
      ],
    }),

    getLotMovements: builder.query<
      ApiResponse<{ items: LotMovementItem[]; total: number; page: number; limit: number }>,
      { lotId: string; page?: number; limit?: number }
    >({
      query: ({ lotId, page = 1, limit = 10 }) => ({
        url: `/lots/${lotId}/movements`,
        params: { page, limit },
      }),
      providesTags: (_res, _err, { lotId }) => [{ type: 'Lots', id: `MOVEMENTS_${lotId}` }],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetLotsQuery,
  useGetLotByIdQuery,
  useCreateLotMutation,
  useUpdateLotMutation,
  useGetLotMovementsQuery,
} = lotsApi;
