export interface TileProduct {
  id: string;
  sku: string;
  name: string;
  brand: 'Prime' | 'Viglacera' | 'Taicera' | 'Đồng Tâm';
  category: string;
  dimensions: string; // e.g. '800x800 mm'
  packaging: string; // e.g. '3 viên/hộp • 1.92 m²'
  batchNumber: string; // Số lô (L01, L02,...)
  colorTone: string; // Mã màu / Tone sắc độ (vd: A1, A2)
  manufactureDate: string;
  warehouseLocation: string; // Vị trí kệ (K1-A02)
  importPriceAvg: number; // Giá vốn bình quân gia quyền
  sellingPrice: number; // Giá bán niêm yết
  stockQty: number; // Tồn thực tế (m²)
  availableQty: number; // Tồn khả dụng (m²)
  reservedQty: number; // Đã chốt đơn chờ giao (m²)
  status: 'available' | 'low_stock' | 'out_of_stock';
  shadeVariation?: 'V1' | 'V2' | 'V3' | 'V4';
  calibre?: string;
  supplierName?: string;
  qualityGrade?: string;
  totalBoxes?: number;
  importDocNumber?: string;
  notes?: string;
}

export interface SalesOrderDelivery {
  id: string;
  orderCode: string;
  customerName: string;
  phone: string;
  productName: string;
  batchAllocated: string;
  colorTone: string;
  isDifferentBatchWarning?: boolean;
  totalQty: number; // Tổng m²
  deliveredQty: number; // Đã giao m²
  remainingQty: number; // Còn phải giao m²
  totalAmount: number; // Tổng tiền
  depositAmount: number; // Tiền cọc đã nhận
  remainingAmount: number; // Tiền còn phải thu
  deliveryPhases: number; // Số đợt giao
  currentPhase: number;
  driverName?: string;
  truckPlate?: string;
  cashCollectedByDriver?: number;
  deliveryPhotoAttached?: boolean;
  misaInvoiceStatus: 'unexported' | 'exported' | 'draft';
  status: 'preparing' | 'delivering_phase' | 'completed' | 'returned';
}

export interface SupplierOrder {
  id: string;
  poCode: string;
  supplierName: string;
  productName: string;
  orderQty: number;
  confirmedQty: number;
  receivedQty: number;
  batchReceived: string;
  colorTone: string;
  totalValue: number;
  paidAmount: number;
  debtRemaining: number;
  vatInvoiceNumber: string;
  vatInvoicePdfAttached: boolean;
  expectedDate: string;
  status: 'ordered' | 'confirmed' | 'receiving' | 'imported';
}

export interface StoreOwnerKpi {
  totalRevenue: number;
  grossProfit: number;
  profitMarginPercent: number;
  inventoryValuation: number;
  totalInventoryM2: number;
  receivablesCustomer: number;
  payablesSupplier: number;
  netCashflow: number;
  activeOrdersCount: number;
  splitDeliveryOrdersCount: number;
  differentBatchAlertsCount: number;
}
