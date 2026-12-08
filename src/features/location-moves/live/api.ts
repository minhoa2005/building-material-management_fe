import type { MeasuredLoad } from '@shared/components/MeasuredLoadFields';
import type { ProductDimensions, SlotDimensions } from '@shared/lib/rackFit';
import type {
  MovementListData,
  MovementQuery,
} from "@shared/hooks/useMovementFilters";
import {
  presentMove,
  presentMoveOptions,
  presentMoveSummary,
} from "./presentation";
import { baseApi } from "@shared/lib";

type Envelope<T> = { success: boolean; message: string; data: T };
export type LocationMoveStatus = "OPEN" | "PARTIAL" | "CONFIRMED" | "CANCELLED";
export type LocationMoveSummary = {
  id: string;
  documentNo: string;
  warehouseId: string;
  warehouseName: string | null;
  workflowStatus: LocationMoveStatus;
  version: number;
  reason: string | null;
  cancelReason?: string;
  createdBy: string;
  createdAt: string;
};
export type LocationMoveLine = {
  id: string;
  lineNo: number;
  productName: string;
  lot: { manufacturerLot: string } | null;
  fromLocationId: string;
  fromLocationCode: string | null;
  toLocationCode: string | null;
  fromLocationLabel: string;
  toLocationLabel: string;
  sourceBalanceId: string;
  sourceBalanceVersion: number | null;
  toLocationId: string;
  enteredUnit: string;
  enteredQty: string;
  enteredUomCode: string | null;
  baseUnit: string;
  perCarton?: string;
  packagingState?: "SEALED" | "LOOSE";
  plannedQtyBase: string;
  actualQtyBase: string;
  remainingQtyBase: string;
};
export type LocationMoveDetail = LocationMoveSummary & {
  lines: LocationMoveLine[];
  operations: {
    id: string;
    operation: string;
    reason: string | null;
    performedBy: string;
    performedAt: string;
    documentVersion: number;
  }[];
  postings: {
    id: string;
    postedAt: string;
    operation: string;
    performedByName?: string;
    movements: { lineId: string; qtyBase: string }[];
  }[];
};
export type LocationMoveOptions = {
  warehouses: { id: string; name: string; code: string }[];
  locations: (SlotDimensions & {
    id: string;
    code: string;
    name?: string;
    kind: string;
    allocatable: boolean;
    /** Frozen by an active stocktake: neither a source nor a destination. */ lockedByStocktake?: boolean; rackOccupied?: boolean;
  })[];
  balances: { batchId:string; productDimensions?:ProductDimensions; measuredLoad?:MeasuredLoad;
    id: string;
    version: number;
    qtyBase: string;
    locationId: string;
    locationCode: string | null;
    productName: string | null;
    productSku: string | null;
    manufacturerLot: string | null;
    qualityCode: string;
    baseUnit: string;
    piecesPerCarton: string;
    sealedOnly: boolean;
    ownerType: string;
    packaging?: {
      sealedCartons: string;
      openQtyBase: string;
      looseQtyBase: string;
    };
    units: { unit: string; name?:string; basePerUnit: string; isCarton: boolean }[];
  }[];
};
export type LocationMoveFormLine = {
  sourceBalanceId: string;
  sourceBalanceVersion: number;
  toLocationId: string;
  enteredUnit: string;
  enteredQty: string;
  packagingState?: "SEALED" | "LOOSE";
};
export type LocationMoveCreate = {
  idempotencyKey: string;
  warehouseId: string;
  reason: string;
  lines: LocationMoveFormLine[];
};
export type LocationMoveResult = {
  id: string;
  documentNo: string;
  workflowStatus: LocationMoveStatus;
  version: number;
  replayed: boolean;
  batchId?: string;
};

export const locationMoveApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getLiveLocationMoves: build.query<
      MovementListData<ReturnType<typeof presentMoveSummary>>,
      MovementQuery
    >({
      query: (params) => ({
        url: "/location-movements",
        params: { ...params, view: "summary" },
      }),
      transformResponse: (
        response: Envelope<
          MovementListData<Parameters<typeof presentMoveSummary>[0]>
        >,
      ) => ({
        ...response.data,
        items: response.data.items.map(presentMoveSummary),
      }),
      providesTags: ["NativeStock"],
    }),
    getLiveLocationMove: build.query<LocationMoveDetail, string>({
      query: (id) => `/location-movements/${id}`,
      transformResponse: (
        response: Envelope<Parameters<typeof presentMove>[0]>,
      ) => presentMove(response.data),
      providesTags: ["NativeStock"],
    }),
    getLocationMoveOptions: build.query<
      LocationMoveOptions,
      string | undefined
    >({
      query: (warehouseId) => ({
        url: "/location-movements/options",
        params: warehouseId ? { warehouseId } : {},
      }),
      transformResponse: (
        response: Envelope<Parameters<typeof presentMoveOptions>[0]>,
      ) => presentMoveOptions(response.data),
      providesTags: ["NativeStock"],
    }),
    createLiveLocationMove: build.mutation<
      LocationMoveResult,
      LocationMoveCreate
    >({
      query: (body) => ({ url: "/location-movements", method: "POST", body }),
      transformResponse: (response: Envelope<LocationMoveResult>) =>
        response.data,
      invalidatesTags: ["NativeStock"],
    }),
    editLiveLocationMove: build.mutation<
      LocationMoveResult,
      {
        id: string;
        body: Omit<LocationMoveCreate, "warehouseId"> & {
          expectedVersion: number;
        };
      }
    >({
      query: ({ id, body }) => ({
        url: `/location-movements/${id}`,
        method: "PATCH",
        body,
      }),
      transformResponse: (response: Envelope<LocationMoveResult>) =>
        response.data,
    }),
    confirmLiveLocationMove: build.mutation<
      LocationMoveResult,
      {
        id: string;
        body: {
          expectedVersion: number;
          idempotencyKey: string;
          lines: { lineId: string; actualQtyBase: string }[];
          acceptedRackFit?:string;
        };
      }
    >({
      query: ({ id, body }) => ({
        url: `/location-movements/${id}/confirm`,
        method: "POST",
        body,
      }),
      transformResponse: (response: Envelope<LocationMoveResult>) =>
        response.data,
    }),
    cancelLiveLocationMove: build.mutation<
      LocationMoveResult,
      {
        id: string;
        body: {
          expectedVersion: number;
          idempotencyKey: string;
          reason: string;
        };
      }
    >({
      query: ({ id, body }) => ({
        url: `/location-movements/${id}/cancel`,
        method: "POST",
        body,
      }),
      transformResponse: (response: Envelope<LocationMoveResult>) =>
        response.data,
    }),
  }),
});

export const {
  useGetLiveLocationMovesQuery,
  useGetLiveLocationMoveQuery,
  useGetLocationMoveOptionsQuery,
  useCreateLiveLocationMoveMutation,
  useEditLiveLocationMoveMutation,
  useConfirmLiveLocationMoveMutation,
  useCancelLiveLocationMoveMutation,
} = locationMoveApi;
