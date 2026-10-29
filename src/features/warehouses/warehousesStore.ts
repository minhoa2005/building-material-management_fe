import { mockStore } from '@shared/lib';
import type { Warehouse, WarehouseLocation } from './types';

export const warehousesStore = {
  getWarehouses(): Warehouse[] {
    return mockStore.getWarehouses();
  },
  resetWarehouses(): Warehouse[] {
    return mockStore.resetWarehouses();
  },
  getLocations(): WarehouseLocation[] {
    return mockStore.getLocations();
  },
  getLocationById(id: string): WarehouseLocation | undefined {
    return mockStore.getLocationById(id);
  },
  resetLocations(): WarehouseLocation[] {
    return mockStore.resetLocations();
  },
  saveLocation(loc: WarehouseLocation): void {
    mockStore.saveLocation(loc);
  },
};
