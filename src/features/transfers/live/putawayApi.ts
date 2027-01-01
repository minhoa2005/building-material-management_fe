import { baseApi } from '@shared/lib';
import type { CommandReceipt } from '@shared/lib/commandReceipt';
import type { MeasuredLoad } from '@shared/components/MeasuredLoadFields';
import type { PutawaySuggestions, PutawaySummary, ReservationReleaseReason, TransferOptions, TransferPutawayTask } from './api';

type Versioned = { idempotencyKey: string; expectedVersion: number };
type Destination = { receiptLineId: string; locationId: string; qtyBase: string };
type Request = { id: string; body: Versioned };
type Event = {
  id: string; action: string; at: string; actor: { name: string | null } | null; result?: string; reason?: string;
  lines: { receiptLineId: string | null; locationCode: string | null; qtyBase: string }[];
};
const data = <T,>(response: { data: T }) => response.data;
const taskUrl = (id: string) => '/putaway/tasks/' + encodeURIComponent(id);
const tags = ['Transfers', 'NativeStock', 'WarehouseLocations', 'Lots'] as const;
const invalidates = (_result: unknown, error: unknown) => error ? [] : tags;

const api = baseApi.injectEndpoints({ endpoints: builder => ({
  putawayList: builder.query<{ items: PutawaySummary[]; total: number }, { status: string; page: number; limit: number; q?: string }>({
    query: params => ({ url: '/putaway/tasks', params }), transformResponse: data, providesTags: ['Transfers'],
  }),
  transferPutawayTask: builder.query<TransferPutawayTask, string>({
    query: taskUrl, transformResponse: data, providesTags: ['Transfers', 'NativeStock'],
  }),
  putawayActivity: builder.query<{ events: Event[] }, string>({
    query: id => taskUrl(id) + '/activity', transformResponse: data, providesTags: ['Transfers'],
  }),
  putawayLocations: builder.query<Pick<TransferOptions, 'locations'>, string>({
    query: warehouseId => ({ url: '/putaway/locations', params: { warehouseId } }),
    transformResponse: data, providesTags: ['WarehouseLocations', 'NativeStock'],
  }),
  putawaySuggestions: builder.query<PutawaySuggestions, { id: string; receiptLineId?: string }>({
    query: ({ id, receiptLineId }) => ({ url: taskUrl(id) + '/putaway-suggestions', params: { receiptLineId } }),
    transformResponse: data, keepUnusedDataFor: 0, providesTags: ['Transfers', 'NativeStock'],
  }),
  openPutawayTask: builder.mutation<CommandReceipt, Request>({
    query: ({ id, body }) => ({ url: '/putaway/documents/' + encodeURIComponent(id) + '/internal-requirements', method: 'POST', body }),
    transformResponse: data, invalidatesTags: invalidates,
  }),
  confirmPutawayTask: builder.mutation<CommandReceipt, Request & {
    body: { destinations: (Destination & { cartonQtyBase?: string; measuredLoad?: MeasuredLoad })[] };
  }>({
    query: ({ id, body }) => ({ url: taskUrl(id) + '/confirm', method: 'POST', body }),
    transformResponse: data, invalidatesTags: invalidates,
  }),
  reservePutawayDestinations: builder.mutation<CommandReceipt, Request & { body: { destinations: Destination[] } }>({
    query: ({ id, body }) => ({ url: taskUrl(id) + '/destination-reservations', method: 'POST', body }),
    transformResponse: data, invalidatesTags: invalidates,
  }),
  releasePutawayReservation: builder.mutation<CommandReceipt, Request & {
    reservationId: string; body: { reasonCode: ReservationReleaseReason; note?: string };
  }>({
    query: ({ id, reservationId, body }) => ({
      url: taskUrl(id) + '/destination-reservations/' + encodeURIComponent(reservationId) + '/release', method: 'POST', body,
    }),
    transformResponse: data, invalidatesTags: invalidates,
  }),
}) });

export const { usePutawayListQuery, useTransferPutawayTaskQuery, usePutawayActivityQuery, usePutawayLocationsQuery,
  usePutawaySuggestionsQuery, useOpenPutawayTaskMutation, useConfirmPutawayTaskMutation,
  useReservePutawayDestinationsMutation, useReleasePutawayReservationMutation } = api;
