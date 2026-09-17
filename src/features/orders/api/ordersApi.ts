import { baseApi } from '@shared/lib';
import type {
  BackendOrderDto,
  BackendOrdersResponseDto,
  Order,
  OrderFilter,
  OrdersResponse,
  UpdateOrderStatusDto,
} from '../types';
import {
  mapBackendOrderToOrder,
  mapBackendOrdersResponseToOrdersResponse,
} from './orderMapping';

export const ordersApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getOrders: build.query<OrdersResponse, OrderFilter | void>({
      query: (filter) => ({
        url: '/orders/search',
        method: 'POST',
        body: filter ?? {},
      }),
      transformResponse: (response: BackendOrdersResponseDto) =>
        mapBackendOrdersResponseToOrdersResponse(response),
      providesTags: (result) =>
        result
          ? [
              ...result.data.map(({ id }) => ({ type: 'Orders' as const, id })),
              { type: 'Orders', id: 'LIST' },
            ]
          : [{ type: 'Orders', id: 'LIST' }],
    }),

    getOrderById: build.query<Order, string>({
      query: (id) => `/orders/${id}`,
      transformResponse: (response: BackendOrderDto) =>
        mapBackendOrderToOrder(response),
      providesTags: (_result, _error, id) => [{ type: 'Orders', id }],
    }),

    updateOrderStatus: build.mutation<Order, UpdateOrderStatusDto>({
      query: ({ id, status }) => ({
        url: `/orders/${id}/status`,
        method: 'PATCH',
        body: { status },
      }),
      transformResponse: (response: BackendOrderDto) =>
        mapBackendOrderToOrder(response),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Orders', id },
        { type: 'Orders', id: 'LIST' },
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetOrdersQuery,
  useGetOrderByIdQuery,
  useUpdateOrderStatusMutation,
} = ordersApi;
