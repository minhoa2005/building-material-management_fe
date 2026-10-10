export type PurchaseReceiptGroupBy = 'supplier' | 'product' | 'month';

export interface PurchaseReceiptFilterParams {
  dateFrom: string;
  dateTo: string;
  supplierId: string;
  productId: string;
  warehouseId: string;
  status: string;
  groupBy: PurchaseReceiptGroupBy;
}

export interface PurchaseReceiptReportMetrics {
  totalOrderedValue: number;
  totalReceivedValue: number;
  remainingValue: number;
  totalOrderedBoxes: number;
  totalReceivedBoxes: number;
  totalRemainingBoxes: number;
  onTimeDeliveryRate: number;
  passedQualityRate: number;
  defectiveBoxes: number;
  avgDeliveryDays: number;
  poCount: number;
}

export interface MonthlyPurchaseChartItem {
  monthKey: string;
  monthLabel: string;
  orderedValue: number;
  receivedValue: number;
  poCount: number;
  isPeak?: boolean;
}

export interface PurchaseReceiptTableRow {
  key: string;
  groupId: string;
  groupName: string;
  groupSubtext?: string;
  poCount: number;
  orderedBoxes: number;
  orderedSqm: number;
  orderedValue: number;
  receivedBoxes: number;
  receivedSqm: number;
  receivedValue: number;
  remainingBoxes: number;
  remainingSqm: number;
  remainingValue: number;
  defectiveBoxes: number;
  passRate: number;
  avgDeliveryDays: number;
}
