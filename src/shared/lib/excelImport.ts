import { triggerDownload } from '@shared/lib/download';
import type { Workbook } from 'exceljs';

export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_IMPORT_BODY_BYTES = 8 * 1024 * 1024;

export type ImportRow<K extends string> = {
  _key: string;
  rowNo: number;
  values: Partial<Record<K, string>>;
};

export function createEmptyImportRow<K extends string>(rowNo: number): ImportRow<K> {
  return {
    _key: crypto.randomUUID(),
    rowNo,
    values: {},
  };
}

export function checkImportBodySize(body: unknown): string | null {
  const bytes = new TextEncoder().encode(JSON.stringify(body)).length;
  if (bytes > MAX_IMPORT_BODY_BYTES) {
    const mb = (bytes / (1024 * 1024)).toFixed(1).replace('.', ',');
    return `Dữ liệu quá lớn (${mb} MB, vượt giới hạn 8 MB), hãy tách file.`;
  }
  return null;
}

function formatUtcDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function loadWorkbook(file: File): Promise<Workbook> {
  if (!file.name.toLowerCase().endsWith('.xlsx') || file.size > MAX_IMPORT_FILE_BYTES) {
    throw new Error('Chọn file .xlsx không quá 5 MB.');
  }
  const { default: ExcelJS } = await import('exceljs');
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(await file.arrayBuffer());
  return book;
}

export function readSheet<K extends string>(
  book: Workbook,
  sheetName: string,
  columns: Record<K, string>,
  options?: {
    maxRows?: number;
    dateColumns?: readonly K[];
    legacyHeaders?: Partial<Record<K, string>>;
    optional?: boolean;
  },
): ImportRow<K>[] {
  const maxRows = options?.maxRows ?? 1000;
  const dateColumns = new Set<K>(options?.dateColumns ?? []);
  const sheet = book.getWorksheet(sheetName);
  if (!sheet) {
    if (options?.optional) return [];
    throw new Error(`Thiếu trang ${sheetName}. Hãy tải và dùng file mẫu.`);
  }
  if (sheet.rowCount > maxRows + 1) {
    throw new Error(`Trang ${sheetName} vượt ${maxRows.toLocaleString('vi-VN')} dòng.`);
  }

  const keys = Object.keys(columns) as K[];
  if (sheet.columnCount > keys.length) {
    throw new Error('File có cột ngoài mẫu. Hãy dùng đúng các cột của file mẫu.');
  }
  const header = sheet.getRow(1);
  if (keys.some((key, index) => {
    const text = header.getCell(index + 1).text.trim();
    return text !== columns[key] && text !== options?.legacyHeaders?.[key];
  })) {
    throw new Error('Tên hoặc thứ tự cột khác file mẫu. Hãy tải lại mẫu.');
  }

  const rows: ImportRow<K>[] = [];
  let blankRow: number | undefined;
  for (let number = 2; number <= sheet.rowCount; number++) {
    const row = sheet.getRow(number);
    const values: Partial<Record<K, string>> = {};
    let hasValue = false;

    keys.forEach((key, index) => {
      const value = row.getCell(index + 1).value;
      if (value instanceof Date && dateColumns.has(key)) {
        const formatted = formatUtcDate(value);
        values[key] = formatted;
        hasValue = true;
        return;
      }
      if (value != null && typeof value !== 'string' && typeof value !== 'number') {
        throw new Error(`Dòng ${number}: không dùng công thức hoặc kiểu ô đặc biệt.`);
      }
      if (typeof value === 'number' && (!Number.isFinite(value) || Math.abs(value) >= 1e14)) {
        throw new Error(`Dòng ${number}: số quá lớn; hãy dùng văn bản chính xác.`);
      }
      const text = value == null ? '' : String(value).trim();
      if (text) {
        values[key] = text;
        hasValue = true;
      }
    });

    if (hasValue) {
      if (blankRow) {
        throw new Error(`Dòng ${blankRow} trống giữa vùng dữ liệu. Xóa dòng trống rồi chọn lại file.`);
      }
      rows.push({
        _key: crypto.randomUUID(),
        rowNo: number,
        values,
      });
    } else {
      blankRow ??= number;
    }
  }
  return rows;
}

export async function writeTemplate(
  fileName: string,
  sheets: Array<{ name: string; columns: Record<string, string> }>,
  guideRows: Array<[string, string]>,
  lookupSheets: Array<{ name: string; headers?: [string, string]; rows: Array<[string, string]> }> = [],
): Promise<void> {
  const { default: ExcelJS } = await import('exceljs');
  const book = new ExcelJS.Workbook();

  for (const sheetDef of sheets) {
    const sheet = book.addWorksheet(sheetDef.name, { views: [{ state: 'frozen', ySplit: 1 }] });
    sheet.columns = Object.entries(sheetDef.columns).map(([key, header]) => ({
      header,
      key,
      width: 24,
      style: { numFmt: '@' },
    }));
    sheet.getRow(1).font = { bold: true };
  }

  const help = book.addWorksheet('HuongDan');
  help.addRows(guideRows);
  help.columns = [{ width: 25 }, { width: 110 }];

  for (const lookup of lookupSheets) {
    const tab = book.addWorksheet(lookup.name);
    tab.addRow(lookup.headers ?? ['Mã', 'Tên']);
    tab.getRow(1).font = { bold: true };
    lookup.rows.forEach((r) => tab.addRow(r));
    tab.columns = [{ width: 25 }, { width: 50 }];
  }

  const bytes = await book.xlsx.writeBuffer();
  triggerDownload(
    URL.createObjectURL(
      new Blob([new Uint8Array(bytes)], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
    ),
    fileName,
  );
}
