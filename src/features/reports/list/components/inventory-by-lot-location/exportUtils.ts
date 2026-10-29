import type { InventoryBalance } from '@features/inventory/inventoryTypes';
import type {
  InventoryByLotLocationFilterParams,
  InventoryByLotLocationMetrics,
} from './types';

export function exportInventoryByLotLocationCsv(
  balances: InventoryBalance[],
  metrics: InventoryByLotLocationMetrics,
  filters: InventoryByLotLocationFilterParams,
): void {
  if (balances.length === 0) {
    throw new Error('Không có dữ liệu để xuất file.');
  }

  const statusLabels: Record<string, string> = {
    available: 'Khả dụng',
    reserved: 'Giữ chỗ',
    pending: 'Chờ xử lý',
    damaged: 'Hư hỏng',
  };

  const headers = [
    'Tên sản phẩm',
    'Mã SKU',
    'Quy cách',
    'Mã lô',
    'Phân loại lô',
    'Tone màu',
    'Calibre',
    'Kho hàng',
    'Mã vị trí',
    'Tên vị trí',
    'Trạng thái',
    'Số lượng (hộp)',
    'Số lượng (m²)',
    'Số ngày lưu kho',
    'Đơn giá vốn (đ)',
    'Thành tiền (đ)',
  ];

  const rows = balances.map((b) => [
    `"${b.productName.replace(/"/g, '""')}"`,
    b.productSku,
    b.nominalSize,
    b.lotNumber,
    b.isOddLot ? 'Lô lẻ' : 'Lô nguyên',
    b.colorTone,
    b.calibre,
    `"${b.warehouseName.replace(/"/g, '""')}"`,
    b.locationCode,
    `"${(b.locationName || '').replace(/"/g, '""')}"`,
    statusLabels[b.status] || b.status,
    b.boxes,
    b.sqm,
    b.agingDays || 0,
    b.unitCost,
    b.totalValue,
  ]);

  // Grand summary row
  const summaryRow = [
    '"TỔNG CỘNG"',
    '""',
    '""',
    '""',
    '""',
    '""',
    '""',
    '""',
    '""',
    '""',
    '""',
    metrics.totalBoxes,
    metrics.totalSqm,
    '""',
    '""',
    metrics.totalValue,
  ];

  const csvContent =
    '\uFEFF' +
    [
      `"BÁO CÁO TỒN THEO LÔ & VỊ TRÍ - THỜI ĐIỂM: ${filters.snapshotDate}"`,
      headers.join(','),
      ...rows.map((r) => r.join(',')),
      summaryRow.join(','),
    ].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute(
    'download',
    `Bao_Cao_Ton_Lo_Vi_Tri_${filters.snapshotDate || new Date().toISOString().slice(0, 10)}.csv`,
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function triggerReportPrint(): void {
  window.print();
}

