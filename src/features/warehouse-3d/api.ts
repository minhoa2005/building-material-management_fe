import { baseApi } from '@shared/lib';
import type { Layout } from './types';
const api=baseApi.injectEndpoints({endpoints:builder=>({
  saveWarehouseLayout:builder.mutation<{data:{layout:Layout;updatedAt:string;appliedAt?:string;issues?:string[];warnings?:string[];syncedLocations?:string[];createdLocations?:string[]}},{id:string;layout:Layout;expectedUpdatedAt:string;apply?:boolean;createLocationForSlots?:string[]}>({
    query:({id,...body})=>({url:`/warehouse-catalogue/${id}/layout`,method:'PUT',body}),invalidatesTags:['NativeStock','WarehouseLocations'],
  }),
})});
export const {useSaveWarehouseLayoutMutation}=api;
