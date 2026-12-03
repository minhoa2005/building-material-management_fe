import type { PurchaseOrder } from '@features/purchase-orders/purchaseOrderTypes';

export type * from '@shared/types/replenishments/replenishment.types';

export interface ReplenishmentItem {
  id: string;
  productId: string;
  productSku: string;
  productName: string;
  unit: string;
  currentStockSqm: number;
  minStockSqm: number;
  incomingPOQty: number;
  avgSale30Days: number;
  requestedQty: number;
  approvedQty?: number;
  sqmPerBox?: number;
  supplierName?: string;
  supplierId?: string;
  purchaseOrderId?: string;
  notes?: string;
  estUnitPrice?: number;
  leadTimeDays?: number;
  urgency?: 'critical' | 'high' | 'normal';
  daysUntilStockout?: number;
  colorTone?: string;
  calibre?: string;
}

export interface ReplenishmentOrder {
  id: string;
  code: string;
  warehouseName: string;
  createdAt: string;
  daysPending: number;
  status: 'draft' | 'pending' | 'approved' | 'rejected' | 'po_created';
  createdBy: string;
  notes?: string;
  rejectionReason?: string;
  items: ReplenishmentItem[];
  priority?: 'urgent' | 'high' | 'normal';
  supplierName?: string;
  estimatedTotalBudget?: number;
  accountingPOCode?: string;
  approvalNotes?: string;
  approvedBy?: string;
  approvedAt?: string;
  purchaseOrders?: PurchaseOrder[];
  expectedDeliveryDate?: string;
}
