import { loadWorkbook, readSheet, writeTemplate, type ImportRow } from '@shared/lib/excelImport';

export const productColumns = {
  sku: 'SKU',
  name: 'Tên sản phẩm',
  manufacturerCode: 'Hãng',
  color: 'Màu',
  categoryCode: 'Mã nhóm',
  baseUnit: 'Đơn vị gốc',
  lengthMm: 'Dài (mm)',
  widthMm: 'Rộng (mm)',
  heightMm: 'Cao (mm)',
  material: 'Chất liệu',
  surface: 'Bề mặt',
  origin: 'Xuất xứ',
  description: 'Mô tả',
} as const;

export const lotColumns = {
  sku: 'SKU',
  manufacturerCode: 'Hãng SP',
  color: 'Màu SP',
  manufacturerLot: 'Mã lô',
  tone: 'Tone',
  calibre: 'Calibre',
  piecesPerCarton: 'Số viên/hộp',
  cartonLengthMm: 'Dài hộp (mm)',
  cartonWidthMm: 'Rộng hộp (mm)',
  cartonHeightMm: 'Cao hộp (mm)',
  manufacturedOn: 'Ngày sản xuất',
  notes: 'Ghi chú',
} as const;

export type ProductImportCol = keyof typeof productColumns;
export type LotImportCol = keyof typeof lotColumns;

export async function parseProductImportFile(file: File): Promise<{
  products: ImportRow<ProductImportCol>[];
  lots: ImportRow<LotImportCol>[];
}> {
  const book = await loadWorkbook(file);
  const hasProducts = Boolean(book.getWorksheet('SanPham'));
  const hasLots = Boolean(book.getWorksheet('Lo'));
  if (!hasProducts && !hasLots) {
    throw new Error('Thiếu trang SanPham hoặc Lo. Hãy tải và dùng file mẫu.');
  }
  const products = hasProducts ? readSheet(book, 'SanPham', productColumns) : [];
  const lots = hasLots
    ? readSheet<LotImportCol>(book, 'Lo', lotColumns, { dateColumns: ['manufacturedOn'], legacyHeaders: {
      piecesPerCarton: 'Số viên/thùng', cartonLengthMm: 'Dài thùng (mm)',
      cartonWidthMm: 'Rộng thùng (mm)', cartonHeightMm: 'Cao thùng (mm)',
    } })
    : [];
  if (products.length === 0 && lots.length === 0) {
    throw new Error('File không có dòng dữ liệu nào trong SanPham hoặc Lo.');
  }
  return { products, lots };
}

export async function downloadProductImportTemplate(
  categories: Array<{ code: string; name: string }>,
  uoms: Array<{ code: string; name: string }>,
): Promise<void> {
  const guideRows: Array<[string, string]> = [
    ['Mục đích', 'Import danh mục sản phẩm mới và lô đã xác minh. Tối đa 1.000 dòng mỗi sheet.'],
    ['Sheet SanPham', 'Bắt buộc đủ SKU, Tên sản phẩm, Hãng, Màu, Mã nhóm, Đơn vị gốc và 3 kích thước (mm).'],
    ['Sheet Lo', 'Hãng SP và Màu SP có thể để trống nếu SKU chỉ khớp đúng một sản phẩm. Nếu SKU có nhiều sản phẩm, bắt buộc điền đủ Hãng SP và Màu SP.'],
    ['Chỉ tạo mới', 'Sản phẩm hoặc lô đã có và khớp thông số sẽ được bỏ qua (trạng thái Đã có). Nếu khác thông số, hệ thống báo lỗi, không ghi đè.'],
    ['Ngày sản xuất', 'Định dạng YYYY-MM-DD (không sau hôm nay).'],
    ['Lưu ý', 'Không dùng công thức Excel. Giữ mã và số lượng ở định dạng văn bản.'],
  ];

  await writeTemplate(
    'Mau-import-san-pham-lo.xlsx',
    [
      { name: 'SanPham', columns: productColumns },
      { name: 'Lo', columns: lotColumns },
    ],
    guideRows,
    [
      { name: 'NhomSanPham', rows: categories.map((c) => [c.code, c.name]) },
      { name: 'DonVi', rows: uoms.map((u) => [u.code, u.name]) },
    ],
  );
}
