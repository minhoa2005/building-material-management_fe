import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { flattenExport, makeWorkbook } from '@shared/lib/excel';

describe('Excel workbooks', () => {
  it('writes a genuine workbook, literal formulas, exact long numbers, and separate units', async () => {
    const workbook = await makeWorkbook('Tồn kho', [{ documentNo: '0000123', items: [
      { productNameSnapshot: '=HYPERLINK("bad")', qtyBase: '8', baseUnitSnapshot: 'PIECE' },
      { productNameSnapshot: 'Adhesive', qtyBase: '12345678901234.123456', baseUnitSnapshot: 'KG' },
    ] }], { warehouseId: 'WH1', page: 4 });
    const bytes = await workbook.xlsx.writeBuffer();
    const reloaded = new ExcelJS.Workbook(); await reloaded.xlsx.load(bytes);
    const sheet = reloaded.getWorksheet('Du lieu')!;
    expect(sheet.rowCount).toBe(3);
    const values = sheet.getRow(2).values as unknown[];
    expect(values).toContain('0000123');
    expect(values).toContain('=HYPERLINK("bad")');
    expect(values).toContain(8);
    expect(sheet.getRow(3).values).toContain('12345678901234.123456');
    expect(sheet.getRow(3).values).toContain('KG');
    expect(sheet.views[0].state).toBe('frozen');
    expect(reloaded.getWorksheet('Thong tin')!.getSheetValues().flat()).toContain('WH1');
  });
  it('preserves movement endpoints and totals by unit without exporting arbitrary nested data', () => {
    const rows = flattenExport([{ quantityBase: '4', from: { warehouse: 'A', location: 'A1', before: '8', after: '4', sku: 'SKU', unit: 'PIECE' }, to: { warehouse: 'B', location: 'B1', before: '0', after: '4' }, source: { documentNo: 'MOVE-1' }, passwordHash: 'private' }]);
    expect(rows[0]).toMatchObject({ fromWarehouse: 'A', toLocation: 'B1', sourceDocumentNo: 'MOVE-1', unit: 'PIECE' });
    expect(rows[0]).not.toHaveProperty('passwordHash');
    expect(flattenExport([{ documentNo: 'GR', totalsByBaseUnit: [{ quantity: '8', unit: 'PIECE' }, { quantity: '2.5', unit: 'KG' }] }])).toHaveLength(2);
  });

  it('writes negative and decimal differenceBase values as numeric Excel cells', async () => {
    const workbook = await makeWorkbook('Kiem ke', [{ documentNo: 'KK-1', items: [
      { sku: 'A', bookQtyBase: '12', countedQtyBase: '9', differenceBase: '-3', discrepancyReason: 'Mất/thất lạc' },
    ] }]);
    const bytes = await workbook.xlsx.writeBuffer();
    const reloaded = new ExcelJS.Workbook(); await reloaded.xlsx.load(bytes);
    const sheet = reloaded.getWorksheet('Du lieu')!;
    const headers = sheet.getRow(1).values as unknown[];
    const values = sheet.getRow(2).values as unknown[];
    expect(headers).toContain('Chênh lệch');
    expect(headers).toContain('Lý do chênh lệch');
    expect(values).toContain(-3);
    expect(values).toContain('Mất/thất lạc');
  });
});
