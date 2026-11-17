import { triggerDownload } from '@shared/lib/download';

export const openingColumns = {
  sku: 'SKU', manufacturerCode: 'Hãng', color: 'Màu', name: 'Tên sản phẩm mới', categoryCode: 'Mã nhóm sản phẩm', baseUnit: 'Đơn vị gốc',
  lengthMm: 'Dài sản phẩm (mm)', widthMm: 'Rộng sản phẩm (mm)', heightMm: 'Cao sản phẩm (mm)',
  wholeBaseUnits: 'Chỉ nguyên đơn vị gốc (true/false)',
  manufacturerLot: 'Mã lô', piecesPerCarton: 'Số viên mỗi thùng', cartonLengthMm: 'Dài thùng (mm)', cartonWidthMm: 'Rộng thùng (mm)', cartonHeightMm: 'Cao thùng (mm)',
  locationCode: 'Mã vị trí', enteredUnit: 'Đơn vị nhập', enteredQty: 'Số lượng', qualityStatus: 'Chất lượng', packagingState: 'Bao bì', measuredVolumeMm3: 'Thể tích thực đo (mm³)',
};
export type OpeningRow = Partial<Record<keyof typeof openingColumns, string>>;
export async function openingTemplate(categories: { code: string; name: string }[], units: { code: string; name: string }[]) {
  const { default: ExcelJS } = await import('exceljs');
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('TonDau', { views: [{ state: 'frozen', ySplit: 1 }] });
  sheet.columns = Object.entries(openingColumns).map(([key, header]) => ({ header, key, width: 24, style: { numFmt: '@' } }));
  sheet.getRow(1).font = { bold: true };
  const help = book.addWorksheet('HuongDan');
  help.addRows([
    ['Nhập tồn đầu kỳ', 'Một dòng cho mỗi sản phẩm / lô / vị trí / chất lượng / bao bì. Tối đa 1.000 dòng.'],
    ['Chuẩn bị', 'Tạo kho và vị trí trước. Chọn kho và mốc khởi tạo trên màn hình.'],
    ['Sản phẩm đã có', 'Điền đúng SKU, hãng, màu. Không tìm gần đúng theo tên.'],
    ['Sản phẩm mới', 'Điền thêm tên, mã nhóm, đơn vị gốc và ba kích thước. Chỉ người có quyền tạo sản phẩm được nhập mới.'],
    ['Lô mới', 'Điền số viên mỗi thùng và ba kích thước ngoài thùng. Kiểm tra đúng quy cách thực tế trước khi xác nhận.'],
    ['Đơn vị nhập', 'Mã đơn vị gốc hoặc mã đơn vị thùng được cấu hình. Không làm tròn diện tích để tăng tồn.'],
    ['Chất lượng', 'GOOD / PENDING / DAMAGED / BLOCKED. DAMAGED phải ở vị trí QUARANTINE.'],
    ['Bao bì', 'SEALED (nguyên thùng) / OPEN (thùng mở) / LOOSE (hàng lẻ). OPEN và LOOSE cần thể tích thực đo mm³.'],
    ['Phạm vi', 'Chỉ hàng thuộc cửa hàng. Hàng giữ hộ, đang chuyển, đơn còn mở và giữ hàng cần đối chiếu riêng.'],
    ['Xác nhận', 'Tải file không đổi tồn. Lưu nháp có thể tạo sản phẩm/lô mới. Chỉ Chủ cửa hàng được nhập và tự xác nhận ghi tồn. Mỗi kho chỉ được ghi tồn đầu một lần, kể cả kho trống.'],
    ['Kho trống', 'Không cần dòng hàng; dùng xác nhận kho trống trên màn hình.'],
    ['Lưu ý', 'Không dùng công thức. Giữ mã và số lượng ở định dạng văn bản; không dùng dấu phân cách hàng nghìn.'],
  ]);
  help.columns = [{ width: 25 }, { width: 110 }];
  for (const [name, values] of [['NhomSanPham', categories], ['DonVi', units]] as const) {
    const tab = book.addWorksheet(name); tab.addRow(['Mã', 'Tên']); values.forEach(v => tab.addRow([v.code, v.name])); tab.columns = [{ width: 25 }, { width: 50 }];
  }
  const bytes = await book.xlsx.writeBuffer();
  triggerDownload(URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })), 'Mau-ton-dau-ky.xlsx');
}
export async function parseOpeningFile(file: File): Promise<OpeningRow[]> {
  if (!file.name.toLowerCase().endsWith('.xlsx') || file.size > 5 * 1024 * 1024) throw new Error('Chọn file .xlsx không quá 5 MB.');
  const { default: ExcelJS } = await import('exceljs');
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(await file.arrayBuffer());
  const sheet = book.getWorksheet('TonDau');
  if (!sheet) throw new Error('Thiếu trang TonDau. Hãy tải và dùng file mẫu.');
  if (sheet.rowCount > 1001) throw new Error('File vượt 1.000 dòng.');
  const keys = Object.keys(openingColumns) as (keyof typeof openingColumns)[];
  if (sheet.columnCount > keys.length) throw new Error('File có cột ngoài mẫu. Hãy dùng đúng các cột của file mẫu.');
  const header = sheet.getRow(1);
  if (keys.some((key, index) => header.getCell(index + 1).text.trim() !== openingColumns[key])) throw new Error('Tên hoặc thứ tự cột khác file mẫu. Hãy tải lại mẫu.');
  const rows: OpeningRow[] = [];
  let blankRow: number | undefined;
  for (let number = 2; number <= sheet.rowCount; number++) {
    const row = sheet.getRow(number), result: OpeningRow = {};
    keys.forEach((key, index) => {
      const value = row.getCell(index + 1).value;
      if (value != null && typeof value !== 'string' && typeof value !== 'number') throw new Error(`Dòng ${number}: không dùng công thức hoặc kiểu ô đặc biệt.`);
      if (typeof value === 'number' && (!Number.isFinite(value) || Math.abs(value) >= 1e14)) throw new Error(`Dòng ${number}: số quá lớn; hãy dùng văn bản chính xác.`);
      const text = value == null ? '' : String(value).trim();
      if (text) result[key] = text;
    });
    if (Object.keys(result).length) {
      if (blankRow) throw new Error(`Dòng ${blankRow} trống giữa vùng dữ liệu. Xóa dòng trống rồi chọn lại file.`);
      rows.push(result);
    } else blankRow ??= number;
  }
  return rows;
}
