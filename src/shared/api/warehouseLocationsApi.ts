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

export const { useGetWarehouseOptionsQuery, useGetWarehouseLocationsQuery } = warehouseLocationsApi;
