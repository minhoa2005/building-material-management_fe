export type IssueRequestStatus =
  | 'draft'
  | 'pending'
  | 'picking'
  | 'dispatched'
  | 'delivered'
  | 'cancelled';

export type IssueRequestPriority = 'normal' | 'urgent';

export type IssueRequestDeliveryMethod = 'delivery' | 'pickup';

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
  assignedLotId?: string; // Lô chỉ định tại kho xuất
  assignedLotNumber?: string;
  assignedLotTone?: string;
  acceptMultiLot?: boolean; // Khách đồng ý nhận khác lô (khi không có lô nào đủ một mình)
  unitPrice: number; // đ/m²
  totalAmount: number; // = actualSqm * unitPrice
  weightKg: number; // = issueQtyBoxes * weightKgPerBox
  notes?: string;
}

export interface IssueRequest {
  id: string;
  code: string; // YCXK-YYYY-XXXX
  customerId?: string;
  customerName: string;
  customerPhone: string;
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
  items: IssueRequestLineItem[];
  totalBoxes: number;
  totalSqm: number;
  totalWeightKg: number;
  totalAmount: number;
  history?: {
    id: string;
    timestamp: string;
    actor: string;
    action: string;
    note?: string;
  }[];
}

export interface CustomerPreset {
  id: string;
  name: string;
  phone: string;
  address: string;
}
