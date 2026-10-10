export type CustomerReturnStatus =
  | 'draft'
  | 'pending_confirmation'
  | 'received'
  | 'rejected';

export type CustomerReturnReason =
  | 'broken'
  | 'manufacturing_defect'
  | 'wrong_model'
  | 'shade_variance'
  | 'excess_purchase'
  | 'other';

export const CUSTOMER_RETURN_REASON_LABELS: Record<CustomerReturnReason, string> = {
  broken: 'Vỡ / mẻ khi giao',
  manufacturing_defect: 'Lỗi sản xuất (cong vênh, rỗ men, sai cỡ)',
  wrong_model: 'Sai mẫu mã',
  shade_variance: 'Lệch tone / lệch màu',
  excess_purchase: 'Khách mua dư sau thi công',
  other: 'Khác',
};

export type CustomerReturnCondition =
  | 'intact_unopened'
  | 'intact_opened'
  | 'damaged'
  | 'needs_inspection';

export const CUSTOMER_RETURN_CONDITION_LABELS: Record<CustomerReturnCondition, string> = {
  intact_unopened: 'Còn tốt – nguyên hộp',
  intact_opened: 'Còn tốt – hộp đã mở',
  damaged: 'Hư hỏng (vỡ, mẻ, lỗi)',
  needs_inspection: 'Cần kiểm tra',
};

export type ProposedHandling =
  | 'restock'
  | 'scrap'
  | 'pending_inspection';

export const PROPOSED_HANDLING_LABELS: Record<ProposedHandling, string> = {
  restock: 'Nhập lại khả dụng',
  scrap: 'Chuyển hư hỏng',
  pending_inspection: 'Chờ xử lý',
};

export interface CustomerReturnLineItem {
  id: string;
  sourceLineId: string;
  productId: string;
  productSku: string;
  productName: string;
  brand: string;
  lotId?: string;
  lotNumber?: string;
  lotTone?: string;
  issuedBoxes: number;
  previouslyReturnedBoxes: number;
  piecesPerBox: number;
  sqmPerBox: number;
  returnBoxes: number;
  returnLoosePieces: number;
  totalReturnBoxes: number; // = returnBoxes + returnLoosePieces / piecesPerBox
  totalReturnSqm: number;
  reason: CustomerReturnReason;
  condition: CustomerReturnCondition;
  proposedHandling: ProposedHandling;
  unitPrice: number;
  totalAmount: number;
  lineNotes?: string;
}

export interface CustomerReturnHistoryItem {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  fromStatus?: CustomerReturnStatus;
  toStatus?: CustomerReturnStatus;
  note?: string;
}

export interface CustomerReturn {
  id: string;
  code: string; // PTH-YYYY-XXXX
  status: CustomerReturnStatus;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  sourceIssueRequestId: string;
  sourceIssueRequestCode: string;
  sourceIssueDate: string; // YYYY-MM-DD
  returnDate: string; // YYYY-MM-DD
  warehouseId: string;
  warehouseName: string;
  mainReason: CustomerReturnReason;
  notes?: string;
  photos: string[];
  items: CustomerReturnLineItem[];
  totalBoxes: number;
  totalLoosePieces: number;
  totalSqm: number;
  totalAmount: number;
  totalWeightKg: number;
  createdAt: string;
  createdBy: string;
  confirmedBy?: string;
  confirmedAt?: string;
  rejectReason?: string;
  history?: CustomerReturnHistoryItem[];
}
