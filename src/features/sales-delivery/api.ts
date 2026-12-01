/* eslint-disable @typescript-eslint/no-explicit-any */
import { baseApi } from '@shared/lib';
import { clean } from './helpers';

type Env = { data: any };
const un = (r: Env) => r.data;
export type Page = { items: any[]; total: number; page: number; limit: number };
type ListArgs = { page?: number; limit?: number; q?: string; status?: string; from?: string; to?: string; warehouseId?: string };
const enc = encodeURIComponent;

export const salesDeliveryApi = baseApi.injectEndpoints({
  endpoints: b => ({
    sdOptions: b.query<any, void>({ query: () => '/sales-orders/options', transformResponse: un, providesTags: ['Orders'] }),
    sdOrders: b.query<Page, ListArgs>({ query: p => ({ url: '/sales-orders', params: clean({ limit: 20, ...p }) }), transformResponse: un, providesTags: ['Orders'] }),
    sdOrder: b.query<any, string>({ query: id => `/sales-orders/${enc(id)}`, transformResponse: un, providesTags: ['Orders'] }),
    sdUploadEvidence: b.mutation<{ receipt: string }, FormData>({ query: body => ({ url: '/sales-orders/source-evidence', method: 'POST', body }), transformResponse: un }),
    sdCreateOrder: b.mutation<any, any>({ query: body => ({ url: '/sales-orders', method: 'POST', body }), transformResponse: un, invalidatesTags: ['Orders'] }),
    sdUpdateOrder: b.mutation<any, { id: string; body: any }>({ query: ({ id, body }) => ({ url: `/sales-orders/${enc(id)}`, method: 'PUT', body }), transformResponse: un, invalidatesTags: ['Orders'] }),
    sdCancelOrder: b.mutation<any, { id: string; body: any }>({ query: ({ id, body }) => ({ url: `/sales-orders/${enc(id)}/cancel`, method: 'POST', body }), transformResponse: un, invalidatesTags: ['Orders'] }),
    sdSchedules: b.query<Page, ListArgs>({ query: p => ({ url: '/delivery-schedules', params: clean({ limit: 50, ...p }) }), transformResponse: un, providesTags: ['Orders'] }),
    sdDeliveryOrders: b.query<Page, ListArgs>({ query: p => ({ url: '/delivery-orders', params: clean({ limit: 20, ...p }) }), transformResponse: un, providesTags: ['Orders'] }),
    sdDeliveryOrder: b.query<any, string>({ query: id => `/delivery-orders/${enc(id)}`, transformResponse: un, providesTags: ['Orders'] }),
    sdPickOptions: b.query<any, { scheduleId: string; deliveryId: string }>({
      query: ({ scheduleId, deliveryId }) => `/delivery-schedules/${enc(scheduleId)}/deliveries/${enc(deliveryId)}/pick-options`,
      transformResponse: un, keepUnusedDataFor: 0,
    }),
    sdCreateDo: b.mutation<any, any>({ query: body => ({ url: '/delivery-orders', method: 'POST', body }), transformResponse: un, invalidatesTags: ['Orders'] }),
    sdConfirmIssue: b.mutation<any, { id: string; body: any }>({ query: ({ id, body }) => ({ url: `/delivery-orders/${enc(id)}/confirm-issue`, method: 'POST', body }), transformResponse: un, invalidatesTags: ['Orders'] }),
    sdConfirmHandover: b.mutation<any, { id: string; body: any }>({ query: ({ id, body }) => ({ url: `/delivery-orders/${enc(id)}/confirm-handover`, method: 'POST', body }), transformResponse: un, invalidatesTags: ['Orders'] }),
    sdAlternatives: b.query<any, { id: string; lineId: string; shortQty?: string }>({
      query: ({ id, lineId, shortQty }) => ({ url: `/delivery-orders/${enc(id)}/lines/${enc(lineId)}/alternatives`, params: clean({ shortQty }) }),
      transformResponse: un, keepUnusedDataFor: 0,
    }),
    sdReportIssue: b.mutation<any, { id: string; body: any }>({ query: ({ id, body }) => ({ url: `/delivery-orders/${enc(id)}/issue-reports`, method: 'POST', body }), transformResponse: un, invalidatesTags: ['Orders'] }),
  }),
});

export const {
  useSdOptionsQuery, useSdOrdersQuery, useSdOrderQuery, useSdUploadEvidenceMutation, useSdCreateOrderMutation, useSdUpdateOrderMutation, useSdCancelOrderMutation,
  useSdSchedulesQuery, useSdPickOptionsQuery, useSdDeliveryOrdersQuery, useSdDeliveryOrderQuery, useSdCreateDoMutation, useSdConfirmIssueMutation, useSdConfirmHandoverMutation,
  useSdAlternativesQuery, useSdReportIssueMutation,
} = salesDeliveryApi;
