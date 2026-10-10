export interface ReceiptDraftItem {
  purchaseOrderItemId: string;
  productId: string;
  productSku: string;
  productName: string;
  qtyBoxes: number;
  sqmPerBox: number;
  unitPrice: number;
  colorTone?: string;
}

export interface ReceiptDraftInput {
  purchaseOrderId: string;
  receivedAt: string;
  supplierDocumentNumber: string;
  deliveredBy: string;
  quantities: Record<string, number>;
}

export interface ReceiptDraftPreview {
  purchaseOrderId: string;
  purchaseOrderCode: string;
  supplierId: string;
  supplierName: string;
  warehouseName: string;
  receivedAt: string;
  supplierDocumentNumber: string;
  deliveredBy: string;
  createdBy: string;
  items: ReceiptDraftItem[];
}

export interface ReceiptDraft extends ReceiptDraftPreview {
  id: string;
  code: string;
  createdAt: string;
  status: 'draft';
}
