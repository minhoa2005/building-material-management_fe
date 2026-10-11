import type { PurchaseOrder } from './purchaseOrderTypes';

export type TileGrade = 'A1' | 'A2' | 'A3';
export type TileSurface = 'Bóng' | 'Mờ' | 'Nhám' | 'Khác';
export type TileMaterial = 'Ceramic' | 'Porcelain' | 'Granite' | 'Khác';
export type TileCategory =
  | 'Gạch lát nền'
  | 'Gạch ốp tường'
  | 'Gạch ngoại thất'
  | 'Gạch trang trí';

export interface PackagingLevel {
  id: string;
  name: string; // 'Viên' | 'Hộp' | 'Pallet'
  factor: number; // Tỉ lệ quy đổi về Viên
  sqm: number; // m²/đơn vị
  barcode?: string;
  isDefaultImport: boolean;
  isDefaultExport: boolean;
  dimensions?: string; // D x R x C
  weightKg?: number; // kg
}

export interface TileProductDetail {
  id: string;
  sku: string;
  name: string;
  barcode?: string;
  category: TileCategory;
  description?: string;
  images?: string[];
  dimensions: {
    length: number; // mm
    width: number; // mm
    thickness?: number; // mm
  };
  surface: TileSurface;
  material: TileMaterial;
  grade: TileGrade;
  usageLocation?: string[];
  brand: string;
  origin?: string;
  baseUnit: 'Viên';
  sqmPerPiece: number; // mm * mm / 1,000,000
  isLotManaged: boolean;
  oddLotThreshold: number; // m²
  minStockSqm: number;
  maxStockSqm: number;
  refPrice: number; // đ/m²
  defaultSupplier: string;
  status: 'active' | 'inactive';
  packaging: PackagingLevel[];
  currentStockSqm: number;
  currentBoxes: number;
  createdAt: string;
  priceHistory?: { date: string; oldPrice: number; newPrice: number; changedBy: string }[];
}

export interface TileLot {
  id: string;
  lotNumber: string;
  productId: string;
  productSku: string;
  productName: string;
  colorTone: string; // ví dụ: 'Tone A2 (Vàng Kem)'
  calibre: string; // Cỡ gạch: ví dụ 'Cỡ 01 (799x799 mm)'
  manufactureDate: string;
  firstImportDate: string;
  initialImportBoxes: number;
  remainingBoxes: number;
  remainingSqm: number;
  isOddLot: boolean;
  qualityStatus: 'normal' | 'monitoring' | 'quarantine';
  supplierName: string;
  importDocNumber: string;
  warehouseName: string;
  locationName: string;
  notes?: string;
  quarantineReason?: string;
  toneChangeReason?: string;
  reservedBoxes?: number;
  // Chi tiết mở rộng chuyên sâu ngành gạch ốp lát:
  factoryBatchCode?: string; // Mã mẻ nung nhà máy (VD: #M-PR-9921)
  shadeVariation?: 'V1' | 'V2' | 'V3' | 'V4'; // Mức độ biến đổi sắc độ
  hexColor?: string; // Mã màu mẫu swatch (#E8D8C8)
  nominalSize?: string; // Kích thước danh nghĩa (800x800, 600x600...)
  actualSizeMm?: string; // Kích thước thực tế đo KCS (799x799 mm)
  dimensionToleranceMm?: number; // Sai số dung sai đo đạc mm (-1.0 mm)
  grade?: 'A1' | 'A2' | 'B'; // Phẩm cấp kiểm định
  surface?: string; // Bề mặt (Men bóng, Men Matt, Vi tinh...)
  material?: string; // Chất liệu xương (Porcelain, Granite, Ceramic)
  sqmPerBox?: number; // Định mức m²/hộp
  weightKgPerBox?: number; // Khối lượng kg/hộp
  palletsCount?: number; // Số pallet lưu kho
  boxesPerPallet?: number; // Quy cách hộp/pallet
  agingDays?: number; // Tuổi kho thực tế (ngày)
  fifoPriority?: number; // Thứ tự ưu tiên xuất FIFO (1, 2, 3...)
  inspectorName?: string; // Chuyên viên KCS nghiệm thu
  inspectionDate?: string; // Ngày nghiệm thu KCS
  salesDiscountSuggested?: number; // % chiết khấu xả hàng đề xuất nếu là lô lẻ
  historyLogs?: {
    id: string;
    timestamp: string;
    type: 'import' | 'export' | 'quarantine' | 'transfer' | 'adjust';
    docCode: string;
    description: string;
    boxChange: number;
    actor: string;
  }[];
}

export interface ReplenishmentItem {
  id: string;
  productId: string;
  productSku: string;
  productName: string;
  unit: string;
  currentStockSqm: number;
  minStockSqm: number;
  incomingPOQty: number;
  avgSale30Days: number;
  requestedQty: number; // SL đề xuất (hộp / m²)
  approvedQty?: number; // SL duyệt (0 đến requested)
  sqmPerBox?: number;
  supplierName?: string;
  supplierId?: string;
  purchaseOrderId?: string;
  notes?: string;
  estUnitPrice?: number; // đ/m² hoặc đ/hộp
  leadTimeDays?: number; // Thời gian giao hàng từ nhà máy
  urgency?: 'critical' | 'high' | 'normal';
  daysUntilStockout?: number; // Số ngày dự kiến cạn tồn
  colorTone?: string;
  calibre?: string;
}

export interface ReplenishmentOrder {
  id: string;
  code: string;
  warehouseName: string;
  createdAt: string;
  daysPending: number;
  status: 'draft' | 'pending' | 'approved' | 'rejected' | 'po_created';
  createdBy: string;
  notes?: string;
  rejectionReason?: string;
  items: ReplenishmentItem[];
  priority?: 'urgent' | 'high' | 'normal'; // Mức độ ưu tiên
  supplierName?: string; // Nhà máy cung ứng chính
  estimatedTotalBudget?: number; // Tổng dự toán kinh phí đ
  accountingPOCode?: string; // Mã PO kế toán lập sau khi duyệt
  approvalNotes?: string; // Ghi chú chỉ đạo của Store Owner khi duyệt
  approvedBy?: string;
  approvedAt?: string;
  purchaseOrders?: PurchaseOrder[];
  expectedDeliveryDate?: string; // Dự kiến ngày giao
}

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
  colorTone?: string; // Ví dụ: T02, V04, W01
  calibre?: string; // Ví dụ: C1, C2, C3
  sqmPerBox?: number; // Hệ số m²/hộp (1.44, 1.92, 0.96)
  boxesCount?: number; // Số hộp
  totalSqm?: number; // Tổng diện tích m²
  stockQty: number;
  requestedQty: number; // Hộp hoặc m²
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
  penaltyRatePercent?: number; // Thường là 5%
  penaltyAmount?: number;
  finalSettlementValue?: number; // Giá trị sau khi trừ hoặc cộng phạt
  exchangeRequirement?: string; // Yêu cầu đổi bù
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

export interface WarehouseLocation {
  id: string;
  code: string;
  warehouseId: string;
  warehouseName: string;
  zone: string;
  type: 'pallet_rack' | 'floor' | 'yard' | 'defect' | 'quarantine';
  capacityPallets: number;
  maxWeightKg: number;
  pickOrder: number;
  allowMixProducts: boolean;
  allowMixLots: boolean;
  currentBoxes: number;
  currentSqm: number;
  fillPercent: number;
  status: 'active' | 'inactive';
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  address: string;
  zones: string[];
}

export interface TransferItem {
  id: string;
  productSku: string;
  productName: string;
  lotNumber: string;
  colorTone?: string;
  calibre?: string;
  sqmPerBox?: number;
  exportBoxes: number;
  importBoxes: number;
  diffBoxes: number;
  totalSqm?: number;
  unitPrice: number;
  diffValue: number;
  palletNo?: string;
  reason?: string;
  sourceLocation?: string;
  destLocation?: string;
  note?: string;
}

export interface TransferEvidence {
  id: string;
  title: string;
  description: string;
  tag: string;
  imageUrl?: string;
}

export interface TransferDiscrepancy {
  productSku: string;
  productName: string;
  lotNumber: string;
  colorTone?: string;
  calibre?: string;
  exportQty: number;
  importQty: number;
  diffQty: number; // số hộp chênh lệch
  diffValue: number;
  reason: string;
  proposal: string;
  resolvedType?: 'source_loss' | 'dest_excess' | 'transit_damage' | 'tone_calibre_mismatch' | 'recount';
  notes?: string;
  faultParty?: 'transporter' | 'source_warehouse' | 'dest_warehouse';
}

export type TransferStatus =
  | 'draft'
  | 'shipped'
  | 'in_transit'
  | 'received'
  | 'discrepancy_pending'
  | 'completed'
  | 'rejected';

export interface StockTransfer {
  id: string;
  code: string;
  fromWarehouse: string;
  toWarehouse: string;
  transferDate: string;
  senderName?: string;
  receiverName?: string;
  exportDate?: string;
  receiveDate?: string;
  driverName?: string;
  driverPhone?: string;
  vehiclePlate?: string;
  vehicleType?: string; // Xe tải 2.5T, Xe cẩu 5T
  distanceKm?: number;
  departureTime?: string;
  arrivalTime?: string;
  totalBoxes?: number;
  totalSqm?: number;
  totalValue?: number;
  status: TransferStatus;
  discrepancy?: TransferDiscrepancy;
  items?: TransferItem[];
  evidencePhotos?: TransferEvidence[];
  discrepancyHistoryCount90d: number;
  cumulativeDiscrepancyValue: number;
  rejectionReason?: string;
  approvalNotes?: string;
  createdAdjustmentCode?: string;
}

export type StocktakeStatus =
  | 'draft'
  | 'locked_book'
  | 'in_progress'
  | 'counted'
  | 'adjustment_created'
  | 'completed';

export interface StocktakeItem {
  id: string;
  productSku: string;
  productName: string;
  lotNumber: string;
  colorTone?: string;
  calibre?: string;
  locationCode?: string; // K1-A-01-02
  sqmPerBox?: number;
  piecesPerBox?: number;
  bookBoxes: number;
  count1Boxes?: number;
  count1Pieces?: number;
  count2Boxes?: number;
  count2Pieces?: number;
  finalActualBoxes: number;
  finalActualPieces?: number;
  diffBoxes: number;
  diffSqm: number;
  costPrice: number;
  diffValue: number;
  status: 'matched' | 'over' | 'short';
  defectReason?: string;
  countedBy?: string;
  countedAt?: string;
}

export interface StocktakeAudit {
  id: string;
  code: string;
  title: string;
  warehouseName: string;
  type: 'all' | 'zone' | 'category' | 'product' | 'cycle';
  scope: string;
  cutOffTime: string;
  countStartDate: string;
  managerName: string;
  participants: string[];
  blindCount: boolean;
  countTimes: number;
  lockTransactions: boolean;
  totalLines: number;
  totalProducts: number;
  estValue: number;
  accuracyRatePercent?: number; // Ví dụ: 98.6%
  discrepancyLinesCount?: number;
  totalDiffValue?: number;
  status: StocktakeStatus;
  bookLockedAt?: string;
  bookLockedBy?: string;
  adjustmentCreated?: boolean;
  adjustmentCode?: string;
  items?: StocktakeItem[];
}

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
  diffQty: number; // hộp (-6 hoặc +2)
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

export interface SalesPolicy {
  allowOverStockOrder: boolean;
  suggestedLossRate: number; // 0-15 %
  defaultOddLotThreshold: number; // m²
  returnDaysWindow: number; // ngày
  agingInventoryThresholdDays: number; // ngày
  changeLog: {
    id: string;
    changedAt: string;
    changedBy: string;
    field: string;
    oldValue: string | number | boolean;
    newValue: string | number | boolean;
  }[];
}

export interface SupplierPartner {
  id: string;
  code: string;
  name: string;
  categories: string;
  phone: string;
  email: string;
  defectRate90d: number;
  status: 'active' | 'suspended';
  statusReason?: string;
  openPoCount?: number;
  paymentTerms?: string;
  taxCode?: string;
  address?: string;
  contactPerson?: string;
  leadTimeDays?: number;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}
