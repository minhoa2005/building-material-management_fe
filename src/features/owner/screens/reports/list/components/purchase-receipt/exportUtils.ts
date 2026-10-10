import { downloadCsv } from '@shared/lib/download';
import type {
  PurchaseReceiptFilterParams,
  PurchaseReceiptReportMetrics,
  PurchaseReceiptTableRow,
} from './types';

export function exportPurchaseReceiptCsv(
  rows: PurchaseReceiptTableRow[],
  metrics: PurchaseReceiptReportMetrics,
  filters: PurchaseReceiptFilterParams,
): void {
  const groupHeader =
    filters.groupBy === 'supplier'
      ? 'Nhà Cung Cấp'
      : filters.groupBy === 'product'
      ? 'Sản Phẩm'
      : 'Tháng Đặt Hàng';

  const dateNow = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const filename = `Bao_cao_mua_hang_nhap_hang_${dateNow}.csv`;

  const headerRow = [
    groupHeader,
    'Mã Phân Loại',
    'Số PO',
    'SL Đặt (Hộp)',
    'm2 Đặt',
    'Giá Trị Đặt (VNĐ)',
    'SL Nhận (Hộp)',
    'm2 Nhận',
    'Giá Trị Nhận (VNĐ)',
    'SL Còn Lại (Hộp)',
    'm2 Còn Lại',
    'Giá Trị Còn Lại (VNĐ)',
    'SL Lỗi (Hộp)',
    'Tỉ Lệ Đạt (%)',
    'Số Ngày Giao TB',
  ];

  const dataRows = rows.map((r) => [
    r.groupName,
    r.groupSubtext || '',
    r.poCount,
    r.orderedBoxes,
    r.orderedSqm,
    r.orderedValue,
    r.receivedBoxes,
    r.receivedSqm,
    r.receivedValue,
    r.remainingBoxes,
    r.remainingSqm,
    r.remainingValue,
    r.defectiveBoxes,
    r.passRate,
    r.avgDeliveryDays,
  ]);

  const summaryRow = [
    'TỔNG CỘNG',
    '',
    metrics.poCount,
    metrics.totalOrderedBoxes,
    '',
    metrics.totalOrderedValue,
    metrics.totalReceivedBoxes,
    '',
    metrics.totalReceivedValue,
    metrics.totalRemainingBoxes,
    '',
    metrics.remainingValue,
    metrics.defectiveBoxes,
    metrics.passedQualityRate,
    metrics.avgDeliveryDays,
  ];

  downloadCsv([headerRow, ...dataRows, summaryRow], filename);
}

export function triggerReportPrint(): void {
  window.print();
}
