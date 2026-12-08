import { triggerDownload } from './download';
import { mm2ToM2, mm3ToM3, mmToM } from './units';
import type { UnitName } from './useUnitName';

export type ExportRow = Record<string, unknown>;
export const exportLabels: Record<string, string> = {
  documentNo: 'Mã chứng từ', code: 'Mã', sku: 'SKU', name: 'Tên', product: 'Sản phẩm', productNameSnapshot: 'Tên sản phẩm',
  manufacturerCode: 'Hãng', color: 'Màu', category: 'Nhóm sản phẩm', manufacturerLot: 'Mã lô', batch: 'Lô',
  warehouse: 'Kho', warehouseName: 'Tên kho', sourceWarehouseName: 'Kho nguồn', destinationWarehouseName: 'Kho đích',
  location: 'Vị trí', locationCode: 'Mã vị trí', locationType: 'Loại vị trí', areaCode: 'Khu vực',
  supplierName: 'Nhà cung cấp', customerName: 'Khách hàng', phone: 'Điện thoại', email: 'Email', address: 'Địa chỉ',
  workflowStatus: 'Trạng thái', status: 'Trạng thái', qualityStatus: 'Chất lượng', quality: 'Chất lượng', ownerType: 'Chủ hàng', owner: 'Chủ hàng',
  baseUnit: 'Đơn vị gốc', baseUnitSnapshot: 'Đơn vị gốc', uomName: 'Đơn vị', uomCode: 'Mã đơn vị', unit: 'Đơn vị', enteredUnit: 'Đơn vị nhập', enteredQty: 'Số lượng nhập',
  qtyBase: 'Số lượng gốc', quantityBase: 'Số lượng gốc', baseUnitsPerUnit: 'Hệ số quy đổi', piecesPerCarton: 'SL gốc / đơn vị đóng gói',
  openingQtyBase: 'Tồn đầu kỳ', incomingQtyBase: 'Nhập trong kỳ', outgoingQtyBase: 'Xuất trong kỳ', closingQtyBase: 'Tồn cuối kỳ',
  physicalQtyBase: 'Tồn vật lý', ownedQtyBase: 'Tồn cửa hàng', availableQtyBase: 'Khả dụng', reservedQtyBase: 'Đã giữ',
  heldQtyBase: 'Bị chặn', pendingQtyBase: 'Lệnh đang chờ', custodyQtyBase: 'Giữ hộ', transitQtyBase: 'Đang chuyển',
  usableQtyBase: 'Có thể sử dụng', frozen: 'Đang kiểm kê', receivedQtyBase: 'Đã nhận', outstandingQtyBase: 'Còn chờ',
  customerReceivedQtyBase: 'Khách thực nhận', grossIssuedQtyBase: 'Thực xuất', returnedQtyBase: 'Giao thất bại đã về',
  operation: 'Loại giao dịch', occurredAt: 'Thời điểm nghiệp vụ', recordedAt: 'Thời điểm ghi', createdAt: 'Ngày lập',
  postedAt: 'Ngày ghi sổ', plannedAt: 'Ngày dự kiến', cutoffAt: 'Mốc chốt số sổ', updatedAt: 'Cập nhật lúc', reason: 'Lý do', discrepancyReason: 'Lý do chênh lệch', note: 'Ghi chú',
  origin: 'Nguồn mốc',
  isActive: 'Đang hoạt động', isPickable: 'Cho phép lấy hàng', identificationStatus: 'Xác minh lô',
  lengthMm: 'Dài (m)', widthMm: 'Rộng (m)', heightMm: 'Cao (m)', nominalSize: 'Kích thước',
  cartonLengthMm: 'Dài đóng gói (m)', cartonWidthMm: 'Rộng đóng gói (m)', cartonHeightMm: 'Cao đóng gói (m)',
  locationCount: 'Số vị trí', activeLocationCount: 'Vị trí hoạt động', lineCount: 'Số dòng',
  bookQtyBase: 'Tồn sổ', countedQtyBase: 'Thực đếm', differenceBase: 'Chênh lệch', attemptCount: 'Số lần đếm', deltaQty: 'Chênh lệch', cutoverKey: 'Đợt khởi tạo', openingAt: 'Mốc tồn đầu',
  productName: 'Sản phẩm', productSku: 'SKU', lotLabelSnapshot: 'Lô', lotNumber: 'Lô', counterpartyName: 'Đối tác',
  customerPhone: 'Điện thoại khách', deliveryAddress: 'Địa chỉ giao', deliveryDate: 'Ngày giao',
  totalBoxes: 'Tổng đơn vị đóng gói', totalSqm: 'Tổng m²', totalWeightKg: 'Tổng khối lượng (kg)',
  bookQty: 'Tồn sổ', actualQty: 'Thực đếm', diffQty: 'Chênh lệch', notes: 'Ghi chú',
  sourceDoc: 'Chứng từ nguồn', plannedQtyBase: 'Lượng dự kiến', actualQtyBase: 'Lượng thực hiện', remainingQtyBase: 'Lượng còn lại',
  packagingState: 'Bao bì', measuredVolumeMm3: 'Thể tích thực đo (m³)',
  fromWarehouse: 'Kho nguồn', fromLocation: 'Vị trí nguồn', toWarehouse: 'Kho đích', toLocation: 'Vị trí đích',
  fromBefore: 'Tồn nguồn trước', fromAfter: 'Tồn nguồn sau', toBefore: 'Tồn đích trước', toAfter: 'Tồn đích sau',
  sourceDocumentNo: 'Chứng từ nguồn',
};

function scalarFields(row: ExportRow): ExportRow {
  const result: ExportRow = {};
  for (const [key, value] of Object.entries(row)) {
    if (key in exportLabels && (value == null || ['string', 'number', 'boolean'].includes(typeof value))) result[key] = value;
  }
  for (const key of ['warehouse', 'supplier', 'customer', 'category', 'product', 'lot', 'fromLocation', 'toLocation']) {
    const value = row[key];
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const ref = value as ExportRow;
      result[key === 'lot' ? 'batch' : key] = [ref.code, ref.name || ref.manufacturerLot].filter(Boolean).join(', ');
    }
  }
  for (const side of ['from', 'to']) {
    const endpoint = row[side] as ExportRow | undefined;
    if (!endpoint || typeof endpoint !== 'object') continue;
    for (const key of ['warehouse', 'location', 'before', 'after']) result[side + key[0].toUpperCase() + key.slice(1)] = endpoint[key];
    for (const key of ['product', 'sku', 'batch', 'unit']) result[key] ??= endpoint[key];
  }
  const source = row.source as ExportRow | undefined;
  if (source?.documentNo) result.sourceDocumentNo = source.documentNo;
  return result;
}
export function flattenExport(rows: ExportRow[]): ExportRow[] {
  return rows.flatMap(row => {
    const header = row.header && typeof row.header === 'object' ? scalarFields(row.header as ExportRow) : {};
    const base = { ...header, ...scalarFields(row) };
    const items = row.items ?? row.lines;
    if (Array.isArray(items) && items.length) return items.map((item: ExportRow) => ({ ...base, ...scalarFields(item) }));
    if (Array.isArray(row.totalsByBaseUnit) && row.totalsByBaseUnit.length) return row.totalsByBaseUnit.map((total: { quantity: string; unit: string }) => ({ ...base, quantityBase: total.quantity, unit: total.unit }));
    return [base];
  });
}
/** API fields keep mm / mm² / mm³; the file shows m / m² / m³ like the screens (29/11/2026). */
function metricValue(key: string, value: unknown): unknown {
  if (typeof value !== 'string' && typeof value !== 'number') return value;
  const converted = key.endsWith('Mm') ? mmToM(value) : key.endsWith('Mm2') ? mm2ToM2(value) : key.endsWith('Mm3') ? mm3ToM3(value) : undefined;
  return converted === undefined ? value : converted ?? value;
}
export async function makeWorkbook(
  title: string,
  rows: ExportRow[],
  filters: Record<string, unknown> = {},
  options?: { unitName?: UnitName },
) {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'WMSD';
  workbook.created = new Date();
  const sheet = workbook.addWorksheet('Du lieu', { views: [{ state: 'frozen', ySplit: 1 }] });
  const flat = flattenExport(rows);
  const keys = [...new Set(flat.flatMap(row => Object.keys(row)))];
  sheet.columns = keys.map(key => ({ header: exportLabels[key] || key, key, width: 24 }));
  for (const row of flat) {
    // Explicit strings remain literal Excel text, including formula-like product names and long IDs.
    sheet.addRow(Object.fromEntries(keys.map(key => {
      const raw = row[key];
      const value = typeof raw === 'string' && raw.trim() && ['baseUnit', 'baseUnitSnapshot', 'uomCode', 'uomName', 'unit', 'enteredUnit'].includes(key)
        ? (options?.unitName ? options.unitName(raw) : raw)
        : metricValue(key, raw);
      if (typeof value === 'boolean') return [key, value ? 'Có' : 'Không'];
      const numeric = /Qty|qty|quantity|differenceBase|deltaQty|Mm[23]?$|Per|Count$/.test(key) && typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value) && value.replace(/[^0-9]/g, '').replace(/^0+/, '').length <= 15;
      return [key, numeric ? Number(value) : value ?? ''];
    })));
  }
  if (keys.length) { sheet.autoFilter = { from: 'A1', to: { row: 1, column: keys.length } }; sheet.getRow(1).font = { bold: true }; }
  const info = workbook.addWorksheet('Thong tin');
  info.addRows([['Báo cáo', title], ['Xuất lúc (UTC)', workbook.created.toISOString()], ['Số bản ghi', rows.length], ['Số dòng Excel', flat.length],
    ...Object.entries(filters).filter(([key, value]) => !['page', 'limit'].includes(key) && value !== undefined && value !== '').map(([key, value]) => [key, String(value)])]);
  info.columns = [{ width: 28 }, { width: 70 }];
  return workbook;
}
export async function downloadWorkbook(
  title: string,
  rows: ExportRow[],
  filters?: Record<string, unknown>,
  options?: { unitName?: UnitName },
) {
  const workbook = await makeWorkbook(title, rows, filters, options);
  await saveWorkbook(workbook, title);
}
async function saveWorkbook(workbook: import('exceljs').Workbook, title: string) {
  const bytes = await workbook.xlsx.writeBuffer();
  const blob = new Blob([new Uint8Array(bytes)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  triggerDownload(URL.createObjectURL(blob), `${title.replace(/[\\/:*?"<>|]/g, '-')}-${new Date().toISOString().slice(0, 10)}.xlsx`);
}
export async function downloadTableWorkbook(title: string, headings: string[], rows: (string | number)[][]) {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Du lieu', { views: [{ state: 'frozen', ySplit: 1 }] });
  sheet.addRow(headings); sheet.addRows(rows); sheet.getRow(1).font = { bold: true };
  sheet.columns.forEach(column => { column.width = 24; });
  sheet.autoFilter = { from: 'A1', to: { row: 1, column: headings.length } };
  workbook.addWorksheet('Thong tin').addRows([['Báo cáo', title], ['Xuất lúc (UTC)', new Date().toISOString()], ['Số bản ghi', rows.length]]);
  await saveWorkbook(workbook, title);
}
