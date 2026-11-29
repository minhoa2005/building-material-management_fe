import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { openingColumns, parseOpeningFile } from './file';

async function file(formula = false) {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('TonDau');
  sheet.addRow(Object.values(openingColumns));
  const row: Record<string, unknown> = { sku: '00012', manufacturerCode: 'TEST', color: 'White', manufacturerLot: 'B1', cartonLengthMm: '0,62', enteredQty: formula ? { formula: '1+1', result: 2 } : '8' };
  sheet.addRow(Object.keys(openingColumns).map(key => row[key] || ''));
  const bytes = await book.xlsx.writeBuffer();
  return { name: 'opening.xlsx', size: bytes.byteLength, arrayBuffer: async () => bytes } as unknown as File;
}
describe('opening workbook reader', () => {
  it('keeps leading zeros, exact text quantities and empty optional columns', async () => {
    const rows = await parseOpeningFile(await file());
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ sku: '00012', enteredQty: '8', manufacturerLot: 'B1', cartonLengthMm: '620' });
    expect(rows[0]).not.toHaveProperty('name');
  });
  it('offers only product, lot and quantity columns', () => {
    for (const key of ['locationCode', 'wholeBaseUnits', 'enteredUnit', 'qualityStatus', 'packagingState', 'measuredVolumeMm3']) expect(openingColumns).not.toHaveProperty(key);
    expect(openingColumns.enteredQty).toBe('Số lượng tồn (đơn vị gốc)');
    expect(openingColumns).toMatchObject({ tone: 'Tone', calibre: 'Calibre' });
  });
  it('rejects workbooks made from the previous 20-column template', async () => {
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet('TonDau');
    sheet.addRow([...Object.values(openingColumns), 'Mã vị trí', 'Đơn vị nhập', 'Chất lượng', 'Bao bì', 'Thể tích thực đo (mm³)']);
    sheet.addRow(['00012']);
    const bytes = await book.xlsx.writeBuffer();
    const old = { name: 'old.xlsx', size: bytes.byteLength, arrayBuffer: async () => bytes } as unknown as File;
    await expect(parseOpeningFile(old)).rejects.toThrow('cột ngoài mẫu');
  });
  it('rejects formula cells instead of trusting cached results', async () => {
    await expect(parseOpeningFile(await file(true))).rejects.toThrow('không dùng công thức');
  });
  it('rejects unsupported and oversized files before parsing', async () => {
    await expect(parseOpeningFile({ name: 'bad.csv', size: 4 } as File)).rejects.toThrow('.xlsx');
    await expect(parseOpeningFile({ name: 'bad.xlsx', size: 6 * 1024 * 1024 } as File)).rejects.toThrow('5 MB');
  });
});
