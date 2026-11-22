import { baseApi } from '@shared/lib';
import type { ApiResponse } from '@features/purchase-orders/api/purchaseOrdersApi';

export type WarehouseOption = { id: string; _id: string; code: string; name: string; isActive?: boolean };
export type LocationKind = 'RECEIVING' | 'STORAGE' | 'STAGING' | 'QUARANTINE' | 'CUSTODY';
export type WarehouseLocationOption = WarehouseOption & { warehouseId: string; locationType: LocationKind; kind: LocationKind };

export const warehouseLocationsApi = baseApi.injectEndpoints({
  endpoints: builder => ({
    getWarehouseOptions: builder.query<ApiResponse<{ warehouses: WarehouseOption[] }>, void>({
      query: () => '/warehouses',
    }),
    getCustodyLocations: builder.query<ApiResponse<{ items: WarehouseLocationOption[]; total: number }>, string>({
      async queryFn(warehouseId, _api, _extra, baseQuery) {
        const byId = new Map<string, WarehouseLocationOption>();
        for (const type of ['CUSTODY', 'QUARANTINE'] as const) {
          for (let page = 1; ; page++) {
            const response = await baseQuery({ url: '/warehouse-locations', params: { warehouseId, type, active: true, page, limit: 100 } });
            if (response.error) return { error: response.error };
            const data = response.data as ApiResponse<{ items: Omit<WarehouseLocationOption, 'kind'>[]; total: number }>;
            for (const row of data.data.items) {
              if (row.locationType === 'CUSTODY' || row.locationType === 'QUARANTINE')
                byId.set(row.id ?? row._id, { ...row, kind: row.locationType });
            }
            if (page * 100 >= data.data.total || !data.data.items.length) break;
          }
        }
        const items = [...byId.values()];
        return { data: { success: true, message: 'Success', data: { items, total: items.length } } };
      },
      providesTags: ['WarehouseLocations'],
    }),
    getWarehouseLocations: builder.query<ApiResponse<{ items: WarehouseLocationOption[]; total: number }>,
      { warehouseId: string; type?: LocationKind; active?: boolean }>({
      query: ({ active = true, ...params }) => ({
        url: '/warehouse-locations', params: { limit: 100, active, ...params },
      }),
      transformResponse: (response: ApiResponse<{ items: Omit<WarehouseLocationOption, 'kind'>[]; total: number }>) => ({
        ...response, data: { ...response.data, items: response.data.items.map(location => ({ ...location, kind: location.locationType })) },
      }),
    }),
  }),
});

export const { useGetWarehouseOptionsQuery, useGetWarehouseLocationsQuery, useGetCustodyLocationsQuery } = warehouseLocationsApi;
