export interface WarehouseLocation {
  id: string;
  code: string;
  warehouseId: string;
  warehouseName: string;
  zone: string;
  type: 'pallet_rack' | 'floor' | 'yard' | 'defect' | 'quarantine';
  capacityPallets: number;
  maxWeightKg: number;
  pickOrder: number;
  allowMixProducts: boolean;
  allowMixLots: boolean;
  currentBoxes: number;
  currentSqm: number;
  fillPercent: number;
  status: 'active' | 'inactive';
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  address: string;
  zones: string[];
}
