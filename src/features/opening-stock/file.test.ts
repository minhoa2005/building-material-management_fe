import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { openingColumns, parseOpeningFile } from './file';

async function file(formula = false) {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('TonDau');
  sheet.addRow(Object.values(openingColumns));
  const row: Record<string, unknown> = { sku: '00012', manufacturerCode: 'TEST', color: 'White', manufacturerLot: 'B1', locationCode: 'A1', enteredUnit: 'PIECE', enteredQty: formula ? { formula: '1+1', result: 2 } : '8', qualityStatus: 'GOOD', packagingState: 'SEALED' };
  sheet.addRow(Object.keys(openingColumns).map(key => row[key] || ''));
  const bytes = await book.xlsx.writeBuffer();
  return { name: 'opening.xlsx', size: bytes.byteLength, arrayBuffer: async () => bytes } as unknown as File;
}
describe('opening workbook reader', () => {
  it('keeps leading zeros, exact text quantities and empty optional columns', async () => {
    const rows = await parseOpeningFile(await file());
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ sku: '00012', enteredQty: '8', manufacturerLot: 'B1' });
    expect(rows[0]).not.toHaveProperty('name');
  });
  it('rejects formula cells instead of trusting cached results', async () => {
    await expect(parseOpeningFile(await file(true))).rejects.toThrow('không dùng công thức');
  });
  it('rejects unsupported and oversized files before parsing', async () => {
    await expect(parseOpeningFile({ name: 'bad.csv', size: 4 } as File)).rejects.toThrow('.xlsx');
    await expect(parseOpeningFile({ name: 'bad.xlsx', size: 6 * 1024 * 1024 } as File)).rejects.toThrow('5 MB');
  });
});
