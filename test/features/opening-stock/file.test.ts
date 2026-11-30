import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { openingColumns, parseOpeningFile } from '@features/opening-stock/file';

async function file(formula = false) {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('TonDau');
  sheet.addRow(Object.values(openingColumns));
  const row: Record<string, unknown> = {
    rowNo: '1',
    sku: '00012',
    manufacturerCode: 'TEST',
    color: 'White',
    manufacturerLot: 'B1',
    locationCode: 'A-01',
    warehouseCode: '',
    enteredQty: formula ? { formula: '1+1', result: 2 } : '8',
    enteredUnit: 'PIECE',
  };
  sheet.addRow(Object.keys(openingColumns).map((key) => row[key] ?? ''));
  const bytes = await book.xlsx.writeBuffer();
  return { name: 'opening.xlsx', size: bytes.byteLength, arrayBuffer: async () => bytes } as unknown as File;
}

describe('opening workbook reader', () => {
  it('keeps leading zeros, exact text quantities and empty optional columns', async () => {
    const rows = await parseOpeningFile(await file());
    expect(rows).toHaveLength(1);
    expect(rows[0].values).toMatchObject({
      sku: '00012',
      enteredQty: '8',
      manufacturerLot: 'B1',
      locationCode: 'A-01',
      enteredUnit: 'PIECE',
    });
    expect(rows[0].values).not.toHaveProperty('warehouseCode');
  });

  it('offers the 9 opening stock columns', () => {
    expect(Object.keys(openingColumns)).toEqual([
      'rowNo',
      'sku',
      'manufacturerCode',
      'color',
      'manufacturerLot',
      'locationCode',
      'warehouseCode',
      'enteredQty',
      'enteredUnit',
    ]);
  });

  it('rejects workbooks with extra columns', async () => {
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet('TonDau');
    sheet.addRow([...Object.values(openingColumns), 'Giá vốn']);
    sheet.addRow(['1', '00012']);
    const bytes = await book.xlsx.writeBuffer();
    const bad = { name: 'old.xlsx', size: bytes.byteLength, arrayBuffer: async () => bytes } as unknown as File;
    await expect(parseOpeningFile(bad)).rejects.toThrow('cột ngoài mẫu');
  });

  it('rejects formula cells instead of trusting cached results', async () => {
    await expect(parseOpeningFile(await file(true))).rejects.toThrow('không dùng công thức');
  });
});
