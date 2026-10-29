export interface SalesPolicy {
  allowOverStockOrder: boolean;
  suggestedLossRate: number; // 0-15 %
  defaultOddLotThreshold: number; // m²
  returnDaysWindow: number; // ngày
  agingInventoryThresholdDays: number; // ngày
  changeLog: {
    id: string;
    changedAt: string;
    changedBy: string;
    field: string;
    oldValue: string | number | boolean;
    newValue: string | number | boolean;
  }[];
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

export interface InventorySummaryReport {
  id: string;
  category: string;
  totalSqm: number;
  valuation: number;
  oddLotsCount: number;
  lowStockItemsCount: number;
}

export interface UserLoginAudit {
  id: string;
  userName: string;
  role: string;
  loginTime: string;
  ipAddress: string;
  device: string;
  status: 'success' | 'failed' | 'suspicious';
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
  totalQty: number;
  deliveredQty: number;
  remainingQty: number;
  totalAmount: number;
  depositAmount: number;
  remainingAmount: number;
  deliveryPhases: number;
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
