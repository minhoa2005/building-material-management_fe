export type LocationMoveReason =
  | 'Gom lô lẻ'
  | 'Dọn vị trí'
  | 'Tối ưu lấy hàng'
  | 'Cách ly hàng lỗi'
  | 'Khác';

export type LocationMoveStatus =
  | 'draft'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export interface LocationMoveItem {
  id: string;
  productId: string;
  productSku: string;
  productName: string;
  brand?: string;
  category?: string;
  dimensions?: {
    length: number;
    width: number;
    thickness?: number;
  };
  grade: 'A1' | 'A2' | 'A3';
  sqmPerBox: number;
  piecesPerBox: number;
  lotId: string;
  lotNumber: string;
  colorTone: string;
  calibre: string;
  fromLocationId: string;
  fromLocationCode: string;
  fromLocationName?: string;
  toLocationId: string;
  toLocationCode: string;
  toLocationName?: string;
  quantityBoxes: number;
  quantitySqm: number;
  notes?: string;
}

export interface LocationMoveEvent {
  id: string;
  timestamp: string;
  actor: string;
  actorRole: string;
  action: string;
  notes?: string;
}

export interface LocationMove {
  id: string;
  code: string;
  createdAt: string;
  completedAt?: string;
  warehouseId: string;
  warehouseName: string;
  reason: LocationMoveReason;
  status: LocationMoveStatus;
  creator: string;
  creatorRole: string;
  assignedTo?: string;
  notes?: string;
  totalLines: number;
  totalBoxes: number;
  totalSqm: number;
  items: LocationMoveItem[];
  events: LocationMoveEvent[];
}

export interface CreateLocationMoveInput {
  warehouseId: string;
  warehouseName?: string;
  reason: LocationMoveReason;
  creator: string;
  creatorRole?: string;
  assignedTo?: string;
  notes?: string;
  items: Omit<LocationMoveItem, 'id'>[];
}

export interface LocationMoveFilterOptions {
  search?: string;
  warehouseId?: string;
  status?: LocationMoveStatus | 'all';
  fromLocationCode?: string;
  toLocationCode?: string;
  productSku?: string;
  dateFrom?: string;
  dateTo?: string;
  actor?: string;
}

