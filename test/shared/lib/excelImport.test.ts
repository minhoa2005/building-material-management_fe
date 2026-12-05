import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { checkImportBodySize, loadWorkbook, readSheet } from '@shared/lib/excelImport';
import { lotColumns, parseProductImportFile } from '@features/products/import/file';

const testCols = {
  sku: 'SKU',
  qty: 'Số lượng',
  manufacturedOn: 'Ngày sản xuất',
} as const;

async function makeBookFile(
  setup: (book: ExcelJS.Workbook) => void,
  name = 'test.xlsx',
): Promise<File> {
  const book = new ExcelJS.Workbook();
  setup(book);
  const bytes = await book.xlsx.writeBuffer();
  return {
    name,
    size: bytes.byteLength,
    arrayBuffer: async () => bytes,
  } as unknown as File;
}

describe('excelImport', () => {
  it.each(['hộp', 'thùng'])('reads a lot sheet with %s packaging headers', async unit => {
    const file = await makeBookFile(book => {
      const sheet = book.addWorksheet('Lo');
      sheet.addRow(Object.values(lotColumns).map(label => label.replace('hộp', unit)));
      sheet.addRow(['SKU-1', '', '', 'LOT-1', '', '', '4', '610', '610', '50']);
    });
    const { lots } = await parseProductImportFile(file);
    expect(lots[0].values).toMatchObject({ piecesPerCarton: '4', cartonHeightMm: '50' });
  });
  it('keeps leading zeros and converts Date cells in dateColumns to UTC YYYY-MM-DD', async () => {
    const file = await makeBookFile((book) => {
      const sheet = book.addWorksheet('Data');
      sheet.addRow(Object.values(testCols));
      sheet.addRow(['00012', '10', new Date(Date.UTC(2026, 4, 15))]);
    });
    const book = await loadWorkbook(file);
    const rows = readSheet(book, 'Data', testCols, { dateColumns: ['manufacturedOn'] });
    expect(rows).toHaveLength(1);
    expect(rows[0].rowNo).toBe(2);
    expect(rows[0].values).toEqual({
      sku: '00012',
      qty: '10',
      manufacturedOn: '2026-05-15',
    });
  });

  it('rejects formula cells, wrong columns, blank rows in between, and oversized files', async () => {
    const formulaFile = await makeBookFile((book) => {
      const sheet = book.addWorksheet('Data');
      sheet.addRow(Object.values(testCols));
      sheet.addRow(['001', { formula: '1+1', result: 2 }, '']);
    });
    await expect(
      loadWorkbook(formulaFile).then((b) => readSheet(b, 'Data', testCols)),
    ).rejects.toThrow('không dùng công thức');

    const badColFile = await makeBookFile((book) => {
      const sheet = book.addWorksheet('Data');
      sheet.addRow([...Object.values(testCols), 'Thừa']);
      sheet.addRow(['001', '1', '', 'x']);
    });
    await expect(
      loadWorkbook(badColFile).then((b) => readSheet(b, 'Data', testCols)),
    ).rejects.toThrow('cột ngoài mẫu');

    const blankMidFile = await makeBookFile((book) => {
      const sheet = book.addWorksheet('Data');
      sheet.addRow(Object.values(testCols));
      sheet.addRow(['001', '1', '']);
      sheet.addRow(['', '', '']);
      sheet.addRow(['002', '2', '']);
    });
    await expect(
      loadWorkbook(blankMidFile).then((b) => readSheet(b, 'Data', testCols)),
    ).rejects.toThrow('trống giữa vùng dữ liệu');

    await expect(loadWorkbook({ name: 'bad.csv', size: 10 } as File)).rejects.toThrow('.xlsx');
    await expect(
      loadWorkbook({ name: 'big.xlsx', size: 6 * 1024 * 1024 } as File),
    ).rejects.toThrow('5 MB');
  });

  it('detects JSON payload exceeding 8 MB', () => {
    expect(checkImportBodySize({ ok: true })).toBeNull();
    const huge = { data: 'a'.repeat(8 * 1024 * 1024 + 100) };
    expect(checkImportBodySize(huge)).toContain('hãy tách file');
  });
});
