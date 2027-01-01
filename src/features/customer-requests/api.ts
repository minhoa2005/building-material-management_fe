import { baseApi } from '@shared/lib';
import type { CommandReceipt } from '@shared/lib/commandReceipt';

export type DraftLine = { id?: string; productId: string; enteredUnit: string; enteredQty: string };
export type Draft = {
  customerName: string; customerPhone: string; neededOn: string; deliveryAddress: string; note: string; lines: DraftLine[];
};
export type Summary = {
  _id?: string; id?: string; documentNo: string; workflowStatus: string; version: number; createdAt: string;
  header: { customerName: string; customerPhone: string; neededOn: string; deliveryAddressSnapshot?: string };
};
export type Detail = Summary & {
  note?: string;
  items: (Omit<DraftLine, 'id'> & { _id: string; productNameSnapshot?: string; qtyBase: string; baseUnitSnapshot: string })[];
  lineProgress?: { lineId: string; orderableQtyBase: string; remainingQtyBase: string; issuedQtyBase: string; pickableQtyBase?: string }[];
  goodsIssues?: { id: string; documentNo: string; workflowStatus: string }[];
  goodsIssueWarehouseError?: string;
};
type Product = { _id: string; sku: string; name: string; baseUnit: string };
type ProductOption = Product & { units: { code: string; name: string }[] };
type Activity = { id: string; action: string; at: string; actor: { name: string } | null; reason?: string; statusAfter?: string; result?: string };
type Command = { idempotencyKey: string; expectedVersion: number };
type Update =
  | { action: 'update'; body: Draft & Command }
  | { action: 'confirm' | 'reopen'; body: Command }
  | { action: 'close-short' | 'cancel'; body: Command & { reason: string } }
  | { action: 'goods-issues'; body: Command & { lines: { customerRequestLineId: string; qtyBase: string }[] } };

const data = <T,>(response: { data: T }) => response.data;
const path = '/customer-requests';
const detail = (id: string) => path + '/' + encodeURIComponent(id);
const tags = ['Orders', 'NativeStock', 'Replenishments'] as const;
const invalidates = (_result: unknown, error: unknown) => error ? [] : tags;
export const requestId = (request: Summary) => request._id ?? request.id ?? request.documentNo;
export const requestPath = (id: string) => '/orders/' + encodeURIComponent(id);

const api = baseApi.injectEndpoints({ endpoints: builder => ({
  customerRequests: builder.query<{ items: Summary[]; total: number; page: number; limit: number }, {
    page: number; limit: number; q?: string; status?: string; neededFrom?: string; neededTo?: string;
  }>({ query: params => ({ url: path, params }), transformResponse: data, providesTags: ['Orders'] }),
  customerRequest: builder.query<Detail, string>({
    query: detail, transformResponse: data, providesTags: ['Orders'],
  }),
  customerRequestActivity: builder.query<{ events: Activity[] }, string>({
    query: id => detail(id) + '/activity', transformResponse: data, providesTags: ['Orders'],
  }),
  customerRequestProducts: builder.query<{ items: Product[] }, string>({
    query: q => ({ url: path + '/options/products', params: { q } }), transformResponse: data,
  }),
  customerRequestProduct: builder.query<ProductOption, string>({
    query: id => path + '/options/products/' + encodeURIComponent(id), transformResponse: data,
  }),
  customerRequestAvailability: builder.mutation<{ productId: string; availableBase: string; shortageBase: string }[], {
    lines: Omit<DraftLine, 'id'>[]; excludeOrderId?: string;
  }>({ query: body => ({ url: path + '/availability', method: 'POST', body }), transformResponse: data }),
  createCustomerRequest: builder.mutation<CommandReceipt, Draft & { idempotencyKey: string }>({
    query: body => ({ url: path, method: 'POST', body }), transformResponse: data, invalidatesTags: invalidates,
  }),
  updateCustomerRequest: builder.mutation<CommandReceipt, { id: string } & Update>({
    query: ({ id, action, body }) => ({
      url: action === 'update' ? detail(id) : detail(id) + '/' + action,
      method: action === 'update' ? 'PUT' : 'POST', body,
    }),
    transformResponse: data, invalidatesTags: invalidates,
  }),
}) });

export const {
  useCustomerRequestsQuery, useCustomerRequestQuery, useCustomerRequestActivityQuery, useCustomerRequestProductsQuery,
  useCustomerRequestProductQuery, useCustomerRequestAvailabilityMutation, useCreateCustomerRequestMutation,
  useUpdateCustomerRequestMutation,
} = api;
