import type { MovementStockStatus } from './movementTypes';

export type InventoryStockStatus = MovementStockStatus;

export interface InventoryBalance {
  id: string;
  productId: string;
  productSku: string;
  productName: string;
  brand: string;
  category: string;
  dimensions: {
    length: number;
    width: number;
    thickness?: number;
  };
  nominalSize: string;
  grade: 'A1' | 'A2' | 'A3';
  sqmPerBox: number;
  piecesPerBox: number;

  lotId: string;
  lotNumber: string;
  colorTone: string;
  calibre: string;

  warehouseId: string;
  warehouseName: string;
  locationId: string;
  locationCode: string;
  locationName: string;

  status: InventoryStockStatus;

  boxes: number;
  sqm: number;
  oddPieces: number;

  unitCost: number; // VND / m2
  totalValue: number; // VND = sqm * unitCost

  firstImportDate: string;
  agingDays: number;
  isOddLot: boolean;
  minStockBoxes: number;
  isBelowMinStock: boolean;
  isQuarantined?: boolean;
  lastUpdatedAt: string;
}

export type InventoryViewMode = 'by_product' | 'by_location' | 'flat';

export interface InventoryFilterOptions {
  warehouseName?: string;
  productSku?: string;
  nominalSize?: string;
  lotNumber?: string;
  colorTone?: string;
  locationCode?: string;
  status?: string;
  search?: string;
  onlyPositiveQty?: boolean;
  onlyOddLot?: boolean;
  onlyBelowMinStock?: boolean;
  onlyAgingLongerThanThreshold?: boolean;
  minLotArea?: number;
  viewMode?: InventoryViewMode;
}

export interface ChangeStockStatusInput {
  balanceId: string;
  sourceStatus: InventoryStockStatus;
  targetStatus: 'available' | 'pending' | 'damaged';
  quantityBoxes: number;
  reason:
    | 'Phát hiện vỡ / mẻ'
    | 'Lỗi men / lệch màu'
    | 'Nghi sai tone so với lô'
    | 'Chờ kiểm định'
    | 'Khác';
  targetLocationCode?: string;
  evidencePhotos?: string[];
  notes: string;
  actor: string;
  actorRole?: string;
}
