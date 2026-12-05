import { loadWorkbook, readSheet, writeTemplate, type ImportRow } from '@shared/lib/excelImport';

const originalColumns = {
  rowNo: 'STT',
  sku: 'SKU',
  manufacturerCode: 'Hãng',
  color: 'Màu',
  manufacturerLot: 'Số lô',
  locationCode: 'Vị trí',
  warehouseCode: 'Kho',
  enteredQty: 'Số lượng',
  enteredUnit: 'ĐVT',
} as const;

export const openingColumns = { ...originalColumns,
  loadLengthMm:'Dài khối gồm đế (mm)', loadWidthMm:'Rộng khối gồm đế (mm)', loadHeightMm:'Cao khối gồm đế (mm)',
} as const;

export type OpeningCol = keyof typeof openingColumns;

export async function parseOpeningFile(file: File): Promise<ImportRow<OpeningCol>[]> {
  const book = await loadWorkbook(file);
  if (book.getWorksheet('TonDau')?.columnCount === Object.keys(originalColumns).length)
    return readSheet(book,'TonDau',originalColumns);
  return readSheet(book, 'TonDau', openingColumns);
}

export async function openingTemplate(
  warehouse: { code: string; name: string },
  locations: Array<{ code: string; name: string | null }>,
  units: Array<{ code: string; name: string }>,
): Promise<void> {
  const guideRows: Array<[string, string]> = [
    ['Kho đích', `Mẫu này dành cho kho ${warehouse.code} (${warehouse.name}). Cột Kho có thể để trống hoặc ghi đúng ${warehouse.code}.`],
    ['Danh mục bắt buộc', 'Sản phẩm/lô phải tạo trước bằng Nhập danh mục. File tồn đầu chỉ tham chiếu mã đã có.'],
    ['Phạm vi file', 'Mỗi file dùng cho kho đã chọn trên màn hình. Tối đa 1.000 dòng.'],
    ['Nhập từng phần', 'Nhập được nhiều lần cho đến khi Chốt tồn đầu.'],
    ['Mốc tồn đầu (D1b)', 'Số lượng là số đếm thực tế tại mốc tồn đầu. Hàng nhập hoặc xuất trên WMS sau mốc đã được hệ thống tính, đừng cộng hoặc trừ lại. Báo cáo của phần mềm cũ chỉ để tham khảo.'],
    ['Hãng và Màu', 'Hãng và Màu chỉ bắt buộc khi một SKU có nhiều sản phẩm.'],
    ['Số lượng & ĐVT', 'Số lượng theo ĐVT gốc hoặc ĐVT thùng; hộp lẻ phải ra số viên nguyên.'],
    ['Không quản lý giá (D8)', 'WMS chỉ quản lý số lượng, không quản lý giá vốn. Không thêm cột giá vào file.'],
    ['Lưu ý', 'Không dùng công thức. Giữ mã và số lượng ở định dạng văn bản; không dùng dấu phân cách hàng nghìn.'],
  ];

  await writeTemplate(
    `Mau-ton-dau-ky-${warehouse.code}.xlsx`,
    [{ name: 'TonDau', columns: openingColumns }],
    guideRows,
    [
      { name: 'ViTri', rows: locations.map((l) => [l.code, l.name ?? '']) },
      { name: 'DonVi', rows: units.map((u) => [u.code, u.name]) },
    ],
  );
}
