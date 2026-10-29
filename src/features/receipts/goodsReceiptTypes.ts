export type GoodsReceiptStatus =
  | 'draft'
  | 'inspecting'
  | 'discrepancy_pending'
  | 'completed'
  | 'cancelled';

export const GOODS_RECEIPT_STATUS_LABELS: Record<GoodsReceiptStatus, string> = {
  draft: 'Nháp',
  inspecting: 'Đang kiểm hàng',
  discrepancy_pending: 'Chờ xử lý chênh lệch',
  completed: 'Hoàn tất',
  cancelled: 'Đã huỷ',
};

export type InspectionResult = 'pending' | 'passed' | 'failed' | 'partial';

export const INSPECTION_RESULT_LABELS: Record<InspectionResult, string> = {
  pending: 'Chưa kiểm',
  passed: 'Đạt',
  failed: 'Không đạt',
  partial: 'Đạt một phần',
};

export type ReceiptDefectType =
  | 'broken_cracked'
  | 'chipped_edge'
  | 'glaze_flaw'
  | 'tone_mismatch'
  | 'warped_deformed'
  | 'missing_label'
  | 'other';

export const RECEIPT_DEFECT_TYPE_LABELS: Record<ReceiptDefectType, string> = {
  broken_cracked: 'Vỡ / mẻ',
  chipped_edge: 'Mẻ cạnh viền',
  glaze_flaw: 'Lỗi men (rỗ, lệch màu trong hộp, cong vênh)',
  tone_mismatch: 'Sai tone so với PO',
  warped_deformed: 'Sai kích thước / cỡ',
  missing_label: 'Thiếu tem nhãn',
  other: 'Khác',
};

export type ReceiptDefectSeverity = 'minor' | 'major' | 'critical';

export const RECEIPT_DEFECT_SEVERITY_LABELS: Record<ReceiptDefectSeverity, string> = {
  minor: 'Nhẹ',
  major: 'Nặng',
  critical: 'Nghiêm trọng',
};

export type ReceiptDefectResolution =
  | 'quarantine_storage'
  | 'return_to_supplier'
  | 'pending_decision';

export const RECEIPT_DEFECT_RESOLUTION_LABELS: Record<ReceiptDefectResolution, string> = {
  quarantine_storage: 'Nhận vào kho hư hỏng',
  return_to_supplier: 'Trả lại NCC',
  pending_decision: 'Chờ quyết định',
};

export type ReceiptDiscrepancyType = 'shortage' | 'excess';

export type ReceiptDiscrepancyReason =
  | 'supplier_shortage'
  | 'transit_loss'
  | 'document_error'
  | 'other';

export const RECEIPT_DISCREPANCY_REASON_LABELS: Record<ReceiptDiscrepancyReason, string> = {
  supplier_shortage: 'NCC giao thiếu / thừa',
  transit_loss: 'Thất thoát vận chuyển',
  document_error: 'Sai chứng từ giao nhận',
  other: 'Khác',
};

export type ReceiptDiscrepancyResolution =
  | 'accept_keep_po_open'
  | 'accept_close_po'
  | 'reject_excess';

export const RECEIPT_DISCREPANCY_RESOLUTION_LABELS: Record<ReceiptDiscrepancyResolution, string> = {
  accept_keep_po_open: 'Nhận theo thực tế, giữ PO mở',
  accept_close_po: 'Nhận theo thực tế, đóng PO',
  reject_excess: 'Từ chối phần thừa',
};

export interface GoodsReceiptItem {
  id: string;
  purchaseOrderItemId: string;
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

  // Expected from PO
  expectedBoxes: number;
  expectedSqm: number;
  expectedTone?: string;
  expectedCalibre?: string;

  // UC-36: Actual Received & Lot
  receivedBoxes: number;
  receivedSqm: number;
  piecesPerBoxActual?: number;
  lotId: string;
  lotNumber: string;
  colorTone: string;
  calibre: string;
  isSplitLine?: boolean;
  originalLineId?: string;

  // UC-37: Inspection Results
  inspectionResult: InspectionResult;
  passedBoxes: number;
  passedSqm: number;
  storageLocationId?: string;
  storageLocationCode?: string;
  storageLocationName?: string;

  // UC-38: Defect Information (Required when not passed)
  defectBoxes: number;
  defectSqm: number;
  defectType?: ReceiptDefectType;
  defectSeverity?: ReceiptDefectSeverity;
  defectResolution?: ReceiptDefectResolution;
  defectLocationId?: string;
  defectLocationCode?: string;
  defectLocationName?: string;
  defectPhotos?: string[];
  defectDescription?: string;

  // UC-39: Discrepancy Information (Auto triggered when receivedBoxes !== expectedBoxes)
  discrepancyBoxes?: number;
  discrepancyType?: ReceiptDiscrepancyType;
  discrepancyReason?: ReceiptDiscrepancyReason;
  discrepancyResolution?: ReceiptDiscrepancyResolution;
  discrepancyNotes?: string;
}

export interface GoodsReceiptAttachment {
  id: string;
  name: string;
  size: number;
  uploadedBy: string;
  uploadedAt: string;
  url?: string;
}

export interface GoodsReceiptHistoryEntry {
  id: string;
  timestamp: string;
  actor: string;
  role: string;
  action: string;
  description: string;
  note?: string;
}

export interface GoodsReceipt {
  id: string;
  code: string;
  purchaseOrderId: string;
  purchaseOrderCode: string;
  supplierId: string;
  supplierCode?: string;
  supplierName: string;
  warehouseId: string;
  warehouseName: string;
  receivedAt: string;
  supplierDocumentNumber: string;
  deliveredBy: string;
  createdBy: string;
  status: GoodsReceiptStatus;
  cancelReason?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  completedAt?: string;
  completedBy?: string;
  items: GoodsReceiptItem[];
  attachments: GoodsReceiptAttachment[];
  history: GoodsReceiptHistoryEntry[];
  notes?: string;
}
