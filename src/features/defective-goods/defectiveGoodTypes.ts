export type DefectSeverity = 'minor' | 'major' | 'critical';

export type DefectType =
  | 'broken_cracked'
  | 'chipped_edge'
  | 'glaze_flaw'
  | 'tone_mismatch'
  | 'warped_deformed'
  | 'moisture_stained'
  | 'other';

export type DefectSourceType =
  | 'receipt'
  | 'issue'
  | 'stocktake'
  | 'customer_return'
  | 'transfer'
  | 'manual';

export type DefectResolution =
  | 'quarantine_storage'
  | 'return_to_supplier'
  | 'adjustment_writeoff'
  | 'pending_decision';

export type DefectiveGoodStatus = 'pending' | 'processing' | 'resolved' | 'closed';

export interface DefectiveEvidencePhoto {
  id: string;
  title: string;
  description: string;
  url: string;
  capturedAt: string;
  capturedBy: string;
  severity?: DefectSeverity;
}

export interface DefectiveGoodHistoryEntry {
  id: string;
  timestamp: string;
  actor: string;
  role: string;
  action: string;
  description: string;
  previousStatus?: DefectiveGoodStatus;
  newStatus?: DefectiveGoodStatus;
  note?: string;
}

export interface DefectiveGood {
  id: string;
  code: string; // e.g. HL-2026-0042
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
  unitPrice: number;

  // Lot Info
  lotId: string;
  lotNumber: string;
  colorTone: string;
  calibre: string;

  // Warehouse & Location
  warehouseId: string;
  warehouseName: string;
  locationId: string;
  locationCode: string;
  locationName: string;

  // Quantity & Loss Value
  boxes: number;
  sqm: number;
  loosePieces?: number;
  estimatedLossValue: number;

  // Defect Detail
  defectType: DefectType;
  defectSeverity: DefectSeverity;
  description: string;

  // Source Info
  sourceType: DefectSourceType;
  sourceDocId: string;
  sourceDocCode: string;
  sourceDocDate: string;
  sourceDocLink?: string;

  // Supplier Info (if related to receipt or vendor)
  supplierId: string;
  supplierCode: string;
  supplierName: string;

  // Detection & KCS
  inspectorName: string;
  detectedAt: string;
  notes?: string;

  // Resolution & Status
  resolution: DefectResolution;
  status: DefectiveGoodStatus;
  resolutionNotes?: string;
  resolvedAt?: string;
  resolvedBy?: string;

  // Evidence Photos & History
  photos: DefectiveEvidencePhoto[];
  history: DefectiveGoodHistoryEntry[];
}
