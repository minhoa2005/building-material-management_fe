export type DefectType =
  | 'chipping'
  | 'warpage'
  | 'glaze_crack'
  | 'shade_mismatch'
  | 'calibre_mismatch'
  | 'surface_pinhole';

export interface SupplierReturnEvidence {
  id: string;
  title: string;
  description: string;
  defectSeverity: 'critical' | 'major' | 'minor';
  tag: string;
  imageUrl?: string;
}

export interface SupplierReturnItem {
  id: string;
  productId: string;
  productSku: string;
  productName: string;
  lotNumber: string;
  colorTone?: string;
  calibre?: string;
  sqmPerBox?: number;
  boxesCount?: number;
  totalSqm?: number;
  stockQty: number;
  requestedQty: number;
  approvedQty?: number;
  shippedQty?: number;
  unit: string;
  unitPrice: number;
  totalItemValue?: number;
  locationId?: string;
  locationName?: string;
  defectType?: DefectType;
  defectTypeLabel?: string;
  defectSeverity?: 'critical' | 'major' | 'minor';
  reason: string;
  palletNo?: string;
}

export interface SupplierReturnOrder {
  id: string;
  code: string;
  supplierName: string;
  supplierCode?: string;
  supplierId?: string;
  createdAt: string;
  requestDate?: string;
  warehouseName?: string;
  warehouseZone?: string;
  status: 'draft' | 'pending' | 'approved' | 'rejected' | 'completed';
  returnReason?: string;
  sourceReceiptCode?: string;
  sourceReceiptId?: string;
  compensationType?: 'refund' | 'exchange' | 'debt_deduction';
  returnTotalValue: number;
  supplierDefectRate90d: number;
  previousReturnsCount: number;
  kcsInspector?: string;
  kcsReportCode?: string;
  supplierTotalDebt?: number;
  penaltyApplied?: boolean;
  penaltyRatePercent?: number;
  penaltyAmount?: number;
  finalSettlementValue?: number;
  exchangeRequirement?: string;
  notes?: string;
  approvalNotes?: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectionReason?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  shippedBy?: string;
  shippedAt?: string;
  shipmentDocCode?: string;
  shipmentNotes?: string;
  evidencePhotos?: SupplierReturnEvidence[];
  items: SupplierReturnItem[];
}
