export interface PurchaseOrderItem {
  id: string;
  sourceLineId: string;
  productId: string;
  productSku: string;
  productName: string;
  qtyBoxes: number;
  sqmPerBox: number;
  unitPrice: number;
  receivedBoxes: number;
  confirmedBoxes?: number;
  colorTone?: string;
  calibre?: string;
}

export interface PurchaseOrderHistoryEntry {
  id: string;
  timestamp: string;
  actor: string;
  role: string;
  action: string;
  fromStatus?: PurchaseOrder['status'];
  toStatus?: PurchaseOrder['status'];
  note?: string;
}

export interface PurchaseOrder {
  id: string;
  code: string;
  supplierId: string;
  supplierName: string;
  sourceRequestId: string;
  sourceRequestCode: string;
  orderedAt: string;
  expectedDeliveryDate: string;
  paymentTerms: string;
  status: 'draft' | 'sent' | 'confirmed' | 'partially_received' | 'completed' | 'cancelled';
  items: PurchaseOrderItem[];
  totalAmount?: number | null;
  currency?: string;
  version?: number;
  vatRate?: number;
  discountAmount?: number;
  notes?: string;
  confirmedAt?: string;
  confirmedDeliveryDate?: string;
  confirmationNotes?: string;
  discrepancyReason?: string;
  cancelReason?: string;
  cancelledAt?: string;
  smtpStatus?: 'not_sent' | 'sending' | 'sent' | 'failed';
  sentAt?: string;
  history?: PurchaseOrderHistoryEntry[];
}

export const PURCHASE_ORDER_STATUS_LABELS: Record<PurchaseOrder['status'], string> = {
  draft: 'Nháp',
  sent: 'Đã gửi NCC',
  confirmed: 'NCC đã xác nhận',
  partially_received: 'Nhận một phần',
  completed: 'Hoàn tất',
  cancelled: 'Đã huỷ',
};

export interface PurchaseOrderSourceLine {
  lineId: string;
  supplierId: string;
  unitPrice: number;
}

export interface PurchaseOrderGroup {
  supplierId: string;
  expectedDeliveryDate: string;
  paymentTerms: string;
}
