import { baseApi } from '@shared/lib';

type Envelope<T> = { success: boolean; message: string; data: T };
export type LocationMoveStatus = 'OPEN' | 'PARTIAL' | 'CONFIRMED' | 'CANCELLED';
export type LocationMoveSummary = { id: string; documentNo: string; warehouseId: string;
  warehouseName: string | null; workflowStatus: LocationMoveStatus; version: number;
  reason: string | null; createdBy: string; createdAt: string };
export type LocationMoveLine = { id: string; lineNo: number; productName: string;
  lot: { manufacturerLot: string; tone: string; calibre: string } | null;
  fromLocationCode: string | null; toLocationCode: string | null;
  sourceBalanceId: string; sourceBalanceVersion: number | null; toLocationId: string;
  conversionId: string; enteredQty: string; enteredUomCode: string | null;
  plannedQtyBase: string; actualQtyBase: string; remainingQtyBase: string };
export type LocationMoveDetail = LocationMoveSummary & { lines: LocationMoveLine[];
  operations: { id: string; operation: string; reason: string | null;
    performedBy: string; performedAt: string; documentVersion: number }[];
  postings: { id: string; postedAt: string; operation: string;
    movements: { lineId: string; qtyBase: string }[] }[] };
export type LocationMoveOptions = {
  warehouses: { id: string; name: string; code: string }[];
  locations: { id: string; code: string; kind: string; allocatable: boolean }[];
  balances: { id: string; version: number; qtyBase: string; locationId: string; locationCode: string | null;
    productName: string | null; productSku: string | null; manufacturerLot: string | null;
    tone: string | null; calibre: string | null; qualityCode: string; held: boolean;
    conversions: { id: string; uomCode: string | null; basePerUnit: string }[] }[];
};
export type LocationMoveFormLine = { sourceBalanceId: string; sourceBalanceVersion: number;
  toLocationId: string; conversionId: string; enteredQty: string };
export type LocationMoveCreate = { idempotencyKey: string; warehouseId: string;
  reason: string; lines: LocationMoveFormLine[] };
export type LocationMoveResult = { id: string; documentNo: string; workflowStatus: LocationMoveStatus;
  version: number; replayed: boolean; batchId?: string };

export const locationMoveApi = baseApi.injectEndpoints({ endpoints: (build) => ({
  getLiveLocationMoves: build.query<{ items: LocationMoveSummary[]; total: number; page: number; limit: number },
    { page: number; limit: number; q?: string; status?: string; warehouseId?: string }>({
    query: (params) => ({ url: '/location-movements', params }),
    transformResponse: (response: Envelope<{ items: LocationMoveSummary[]; total: number; page: number; limit: number }>) => response.data,
  }),
  getLiveLocationMove: build.query<LocationMoveDetail, string>({
    query: (id) => `/location-movements/${id}`,
    transformResponse: (response: Envelope<LocationMoveDetail>) => response.data,
  }),
  getLocationMoveOptions: build.query<LocationMoveOptions, string | undefined>({
    query: (warehouseId) => ({ url: '/location-movements/options', params: warehouseId ? { warehouseId } : {} }),
    transformResponse: (response: Envelope<LocationMoveOptions>) => response.data,
  }),
  createLiveLocationMove: build.mutation<LocationMoveResult, LocationMoveCreate>({
    query: (body) => ({ url: '/location-movements', method: 'POST', body }),
    transformResponse: (response: Envelope<LocationMoveResult>) => response.data,
  }),
  editLiveLocationMove: build.mutation<LocationMoveResult, { id: string; body: Omit<LocationMoveCreate, 'warehouseId'> & { expectedVersion: number } }>({
    query: ({ id, body }) => ({ url: `/location-movements/${id}`, method: 'PATCH', body }),
    transformResponse: (response: Envelope<LocationMoveResult>) => response.data,
  }),
  confirmLiveLocationMove: build.mutation<LocationMoveResult, { id: string; body: { expectedVersion: number; idempotencyKey: string;
    lines: { lineId: string; actualQtyBase: string }[] } }>({
    query: ({ id, body }) => ({ url: `/location-movements/${id}/confirm`, method: 'POST', body }),
    transformResponse: (response: Envelope<LocationMoveResult>) => response.data,
  }),
  cancelLiveLocationMove: build.mutation<LocationMoveResult, { id: string; body: { expectedVersion: number;
    idempotencyKey: string; reason: string } }>({
    query: ({ id, body }) => ({ url: `/location-movements/${id}/cancel`, method: 'POST', body }),
    transformResponse: (response: Envelope<LocationMoveResult>) => response.data,
  }),
}) });

export const { useGetLiveLocationMovesQuery, useGetLiveLocationMoveQuery,
  useGetLocationMoveOptionsQuery, useCreateLiveLocationMoveMutation, useEditLiveLocationMoveMutation,
  useConfirmLiveLocationMoveMutation, useCancelLiveLocationMoveMutation } = locationMoveApi;
