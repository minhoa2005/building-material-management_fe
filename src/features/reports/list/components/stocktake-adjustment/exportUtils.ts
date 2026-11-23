import { formatCurrency } from '@shared/lib/format';
import type {
  StocktakeAdjustmentFilterParams,
  StocktakeAdjustmentMetrics,
  StocktakeReportRow,
} from './types';

export function exportStocktakeAdjustmentCsv(
  rows: StocktakeReportRow[],
  metrics: StocktakeAdjustmentMetrics,
  filters: StocktakeAdjustmentFilterParams,
): void {
  if (rows.length === 0) {
    throw new Error('Không có dữ liệu đợt kiểm kê để xuất file.');
  }

  const headers = [
    'Mã đợt',
    'Tiêu đề đợt kiểm kê',
    'Ngày kiểm kê',
    'Kho hàng',
    'Số dòng đếm',
    'Số dòng lệch',
    'Tỉ lệ chính xác (%)',
    'SL tăng (hộp)',
    'SL tăng (m²)',
    'SL giảm (hộp)',
    'SL giảm (m²)',
    'Giá trị ảnh hưởng',
    'Nguyên nhân chính',
    'Mã phiếu điều chỉnh',
  ];

  const dataRows = rows.map((r) => [
    r.code,
    `"${r.title.replace(/"/g, '""')}"`,
    r.date,
    `"${r.warehouseName.replace(/"/g, '""')}"`,
    r.totalLines,
    r.discrepancyLinesCount,
    `${r.accuracyRatePercent}%`,
    r.increaseBoxes,
    r.increaseSqm,
    r.decreaseBoxes,
    r.decreaseSqm,
    `"${formatCurrency(r.totalDiffValue)}"`,
    `"${r.primaryReason.replace(/"/g, '""')}"`,
    r.adjustmentCode || '',
  ]);

  const summaryRow = [
    '"TỔNG CỘNG"',
    `"${metrics.totalStocktakes} đợt kiểm kê"`,
    '""',
    '""',
    metrics.totalLinesCount,
    metrics.totalDiscrepancyLinesCount,
    `${metrics.avgAccuracyPercent}%`,
    metrics.totalIncreaseBoxes,
    '""',
    metrics.totalDecreaseBoxes,
    '""',
    `"${formatCurrency(metrics.totalNetDiffValue)}"`,
    '""',
    '""',
  ];

  const csvContent =
    '\uFEFF' +
    [
      `"BÁO CÁO KIỂM KÊ & ĐIỀU CHỈNH KHO - TỪ: ${filters.dateFrom} ĐẾN: ${filters.dateTo}"`,
      headers.join(','),
      ...dataRows.map((r) => r.join(',')),
      summaryRow.join(','),
    ].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute(
    'download',
    `Bao_Cao_Kiem_Ke_Dieu_Chinh_${new Date().toISOString().slice(0, 10)}.csv`,
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function triggerReportPrint(): void {
  window.print();
}
