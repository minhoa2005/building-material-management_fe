/**
 * Issue requests are VND-only: the mock store holds `unitPrice` as đ/m² and has no per-request currency field,
 * so every amount on these screens is shown with this explicit currency.
 */
export const ISSUE_REQUEST_CURRENCY = 'VND';

export type IssueRequestStatus =
  | 'draft'
  | 'pending'
  | 'picking'
  | 'dispatched'
  | 'delivered'
  | 'cancelled';

export type IssueRequestPriority = 'normal' | 'urgent';

export type IssueRequestDeliveryMethod = 'delivery' | 'pickup';

export interface AllocatedLotItem {
  lotId: string;
  lotNumber: string;
  tone: string;
  calibre?: string;
  nominalSize?: string;
  locationCode?: string;
  availableBoxes?: number;
  boxes: number; // SL gán (hộp)
  actualPickedBoxes?: number; // SL thực xuất (hộp, ≤ boxes)
  discrepancyReason?: 'Vỡ khi bốc xếp' | 'Thiếu hàng tại vị trí' | 'Khác';
  discrepancyNote?: string;
}

export interface IssueRequestLineItem {
  id: string;
  productId: string;
  productSku: string;
  productName: string;
  brand: string;
  unit: 'sqm' | 'box';
  requiredQty: number; // m² (2 số lẻ) hoặc Hộp (số nguyên)
  lossRate: number; // 0-15%, chỉ áp khi unit = 'sqm'
  issueQtyBoxes: number; // = ceil(requiredQty * (1 + lossRate/100) / sqmPerBox) nếu m², hoặc requiredQty nếu Hộp
  actualSqm: number; // = issueQtyBoxes * sqmPerBox
  assignedLotId?: string; // Lô chỉ định tại kho xuất do Sales chọn
  assignedLotNumber?: string;
  assignedLotTone?: string;
  allocatedLots?: AllocatedLotItem[]; // Kho gán khi soạn hàng (nếu >1 lô => hiện tag "Khác tone")
  actualPickedBoxes?: number; // SL thực xuất (hộp) do kho điền
  differenceBoxes?: number; // Chênh lệch = actualPickedBoxes - issueQtyBoxes
  acceptMultiLot?: boolean; // Khách đồng ý nhận khác lô (khi không có lô nào đủ một mình)
  unitPrice: number; // đ/m²
  totalAmount: number; // = actualSqm * unitPrice
  weightKg: number; // = issueQtyBoxes * weightKgPerBox
  notes?: string;
  discrepancyReason?: 'Vỡ khi bốc xếp' | 'Thiếu hàng tại vị trí' | 'Khác';
  discrepancyNote?: string;
}

export interface IssueRequestHistoryItem {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  fromStatus?: IssueRequestStatus;
  toStatus?: IssueRequestStatus;
  note?: string;
}

export interface IssueRequest {
  id: string;
  code: string; // YCXK-YYYY-XXXX
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  deliveryAddress: string;
  warehouseId: string;
  warehouseName: string;
  deliveryDate: string; // YYYY-MM-DD
  priority: IssueRequestPriority;
  deliveryMethod: IssueRequestDeliveryMethod;
  notes?: string;
  status: IssueRequestStatus;
  createdAt: string;
  createdBy: string;
  // Processing block (Khối trạng thái xử lý kho)
  pickerName?: string;
  pickingStartedAt?: string;
  pickingCompletedAt?: string;
  returnToSalesReason?: string;
  cancelReason?: string;
  items: IssueRequestLineItem[];
  totalBoxes: number;
  totalSqm: number;
  totalWeightKg: number;
  totalAmount: number;
  history?: IssueRequestHistoryItem[];
}

export interface CustomerPreset {
  id: string;
  name: string;
  phone: string;
  address: string;
}
