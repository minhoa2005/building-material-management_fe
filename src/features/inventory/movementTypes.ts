export type MovementDocType =
  | 'receipt'
  | 'issue'
  | 'location_move'
  | 'transfer'
  | 'adjustment'
  | 'stocktake'
  | 'customer_return'
  | 'supplier_return'
  | 'status_change';

export type MovementStockStatus = 'available' | 'reserved' | 'pending' | 'damaged';

export interface StockMovement {
  id: string;
  code: string;
  timestamp: string;
  docType: MovementDocType;
  docId: string;
  docCode: string;
  docLink?: string;

  // Product specification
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
  grade: 'A1' | 'A2' | 'A3';
  sqmPerBox: number;
  piecesPerBox: number;

  // Lot specification
  lotId: string;
  lotNumber: string;
  colorTone: string;
  calibre: string;

  // Warehouse & Locations
  warehouseId: string;
  warehouseName: string;
  fromLocationId?: string;
  fromLocationCode?: string;
  fromLocationName?: string;
  toLocationId?: string;
  toLocationCode?: string;
  toLocationName?: string;

  // Quantities
  qtyInBoxes: number;
  qtyInSqm: number;
  qtyOutBoxes: number;
  qtyOutSqm: number;
  balanceAfterBoxes: number;
  balanceAfterSqm: number;

  // Status transitions
  statusBefore: MovementStockStatus;
  statusAfter: MovementStockStatus;

  // Financial impact
  unitCost: number; // VND / m2
  totalValueImpact: number; // +/- VND

  // Operational actor
  actor: string;
  actorRole: string;
  department?: string;
  notes?: string;
}

export interface MovementFilterOptions {
  warehouseName?: string;
  productSku?: string;
  lotNumber?: string;
  docType?: string;
  locationCode?: string;
  dateFrom?: string;
  dateTo?: string;
  actor?: string;
  search?: string;
}

export interface AppendMovementParams {
  docType: MovementDocType;
  docId: string;
  docCode?: string;
  docLink?: string;
  productId: string;
  productSku?: string;
  productName?: string;
  brand?: string;
  category?: string;
  dimensions?: { length: number; width: number; thickness?: number };
  grade?: 'A1' | 'A2' | 'A3';
  sqmPerBox?: number;
  piecesPerBox?: number;

  lotId?: string;
  lotNumber?: string;
  colorTone?: string;
  calibre?: string;

  warehouseId?: string;
  warehouseName?: string;

  fromLocation?: string;
  fromLocationId?: string;
  fromLocationCode?: string;
  fromLocationName?: string;

  toLocation?: string;
  toLocationId?: string;
  toLocationCode?: string;
  toLocationName?: string;

  qtyIn?: number;
  qtyInBoxes?: number;
  qtyInSqm?: number;

  qtyOut?: number;
  qtyOutBoxes?: number;
  qtyOutSqm?: number;

  balanceAfter?: number;
  balanceAfterBoxes?: number;
  balanceAfterSqm?: number;

  statusBefore?: MovementStockStatus;
  statusAfter?: MovementStockStatus;

  unitCost?: number;
  totalValueImpact?: number;

  actor?: string;
  actorRole?: string;
  department?: string;
  notes?: string;
  at?: string;
  timestamp?: string;
  code?: string;
}
