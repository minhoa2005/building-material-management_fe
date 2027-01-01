import type { LotSpecInfo, ProductSpecInfo } from '@shared/components';
import type { PackagingSnapshot, ReceivingDocument } from '@shared/types/receiving/receiving.types';

export type GoodsReceiptKind =
  | 'PURCHASE'
  | 'CUSTOMER_RETURN'
  | 'FAILED_DELIVERY'
  | 'TRANSFER'
  | 'OTHER';

export interface ReceiptLineItem {
  _id?: string;
  id?: string;
  lineNo?: number;
  productId: string;
  productNameSnapshot?: string;
  productSkuSnapshot?: string;
  productSpec?: ProductSpecInfo | null;
  lotId?: string;
  inspectionId?: string;
  lotLabelSnapshot?: string;
  lotSpec?: LotSpecInfo | null;
  packagingSnapshot?: PackagingSnapshot;
  fallbackPiecesPerCarton?: string | null;
  fallbackPackageUnit?: string | null;
  enteredQty: string;
  qtyBase?: string;
  enteredUomCodeSnapshot?: string;
  enteredUnit?: string;
  baseUnitSnapshot?: string;
  note?: string;
  details?: { qualityCode?: string; receivingLocationId?: string };
  destinationLocationId?: string;
  destinationLocationCode?: string;
  destinationLocationName?: string | null;
  qualityCode?: string;
}

export interface GenericReceiptDocument {
  _id: string;
  documentNo: string;
  documentKind: GoodsReceiptKind;
  workflowStatus: string;
  version: number;
  createdAt?: string;
  occurredAt?: string;
  note?: string;
  evidenceIds?: string[];
  lineCount?: number;
  putawayTaskId?: string;
  putawayStatus?: string;
  totalQtyBase?: string;
  totalsByBaseUnit?: Array<{ unit: string | null; quantity: string }>;
  updatedAt?: string;
  capabilities?: {
    edit?: boolean;
    submit?: boolean;
    cancel?: boolean;
    approve?: boolean;
    post?: boolean;
    reverse?: boolean;
    putaway?: boolean;
  };
  header: {
    warehouseId?: string;
    warehouseName?: string;
    purchaseOrderId?: string;
    supplierId?: string;
    supplierName?: string;
    returnId?: string;
    failedDeliveryId?: string;
    goodsIssueId?: string;
    dispatchId?: string;
    transferRequestId?: string;
    reason?: string;
    receivedAt?: string;
    postedAt?: string;
    delivererName?: string;
  };
  lines?: ReceiptLineItem[];
  purchase?: ReceivingDocument;
}

export interface OtherReceiptLine {
  productId: string;
  lotId: string;
  enteredUnit: string;
  enteredQty: string;
  destinationLocationId: string;
  qualityCode: 'GOOD' | 'DAMAGED' | 'PENDING' | 'BLOCKED';
}

type SourceKind = 'CUSTOMER_RETURN' | 'FAILED_DELIVERY';

export type SourceQuality = 'GOOD' | 'DAMAGED' | 'BLOCKED';

type SourceReceiptLineInput = { lineId: string; qtyBase: string; locationId: string; qualityCode: SourceQuality;
  portions?: Array<{ packagingState: 'OPEN' | 'LOOSE'; quantityBase: string; measuredVolumeMm3?: string }> };

export type SourceReceiptInput = { kind: SourceKind; id: string; body: {
  expectedVersion: number; idempotencyKey: string; note?: string; evidenceIds: string[]; lines: SourceReceiptLineInput[];
} };
