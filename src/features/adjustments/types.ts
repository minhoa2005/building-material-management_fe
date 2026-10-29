export interface AdjustmentItem {
  id: string;
  productSku: string;
  productName: string;
  lotNumber: string;
  colorTone?: string;
  calibre?: string;
  sqmPerBox?: number;
  locationCode?: string;
  bookQty: number; // hộp
  actualQty: number; // hộp
  diffQty: number; // hộp
  diffSqm?: number;
  adjustedQty?: number;
  costPrice: number;
  impactValue: number;
  diffHistory90d: string;
  reason?: string;
}

export interface StockAdjustment {
  id: string;
  code: string;
  sourceDoc: string;
  sourceDocType: 'stocktake' | 'defect_note' | 'transfer_discrepancy' | 'manual';
  warehouseName: string;
  warehouseZone?: string;
  createdAt: string;
  status: 'pending' | 'approved' | 'applied' | 'rejected';
  totalIncreaseQty: number;
  totalDecreaseQty: number;
  totalImpactValue: number;
  totalImpactSqm?: number;
  accountingAccount?: 'Hao hụt định mức' | 'Mất mát' | 'Hư hỏng' | 'Sai lệch nhập liệu';
  approvedBy?: string;
  approvalDate?: string;
  notes?: string;
  approvalNotes?: string;
  rejectionReason?: string;
  createdBy?: string;
  department?: string;
  reasonCategory?: 'forklift_breakage' | 'moisture_damage' | 'count_error' | 'transit_loss' | 'normal_tolerance' | 'other';
  severity?: 'critical' | 'medium' | 'low';
  evidencePhotos?: {
    id: string;
    title: string;
    description: string;
    tag: string;
    imageUrl?: string;
  }[];
  items: AdjustmentItem[];
}
