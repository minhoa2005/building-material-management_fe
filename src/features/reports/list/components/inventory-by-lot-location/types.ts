import type { InventoryBalance, InventoryStockStatus } from '@features/inventory/inventoryTypes';

export type ReportGroupBy = 'location' | 'lot' | 'none';

export interface InventoryByLotLocationFilterParams {
  snapshotDate: string;
  warehouseId: string;
  locationQuery: string;
  productId: string;
  colorTone: string;
  status: 'all' | InventoryStockStatus;
  onlyOddLots: boolean;
  groupBy: ReportGroupBy;
}

export interface InventoryByLotLocationMetrics {
  totalBoxes: number;
  totalSqm: number;
  totalValue: number;
  totalLotsCount: number;
  totalLocationsCount: number;
  oddLotsCount: number;
  agingOver90Count: number;
  statusCounts: {
    available: { boxes: number; sqm: number; value: number };
    reserved: { boxes: number; sqm: number; value: number };
    pending: { boxes: number; sqm: number; value: number };
    damaged: { boxes: number; sqm: number; value: number };
  };
}

export interface LocationGroup {
  locationKey: string;
  locationCode: string;
  locationName: string;
  warehouseName: string;
  totalBoxes: number;
  totalSqm: number;
  totalValue: number;
  itemCount: number;
  items: InventoryBalance[];
}

export interface LotGroup {
  lotKey: string;
  lotId: string;
  lotNumber: string;
  productName: string;
  productSku: string;
  colorTone: string;
  calibre: string;
  warehouseName: string;
  totalBoxes: number;
  totalSqm: number;
  totalValue: number;
  locationsCount: number;
  items: InventoryBalance[];
}

