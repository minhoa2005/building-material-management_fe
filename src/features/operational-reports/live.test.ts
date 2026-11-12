import { describe, expect, it } from 'vitest';
import { csvCell, reportCsv } from './live';
describe('operational report export', () => {
    it('exports each document line without summing unrelated units', () => {
        const csv = reportCsv([{ id: 'one', documentNo: 'SO-1', items: [{ product: 'Tile', qtyBase: '4', unit: 'PIECE', customerReceivedQtyBase: '3' }, { product: 'Adhesive', qtyBase: '25', unit: 'KG', customerReceivedQtyBase: '25' }] }]);
        expect(csv.split('\r\n')).toHaveLength(3);
        expect(csv).toContain('"PIECE"');
        expect(csv).toContain('"KG"');
        expect(csv).toContain('Khách thực nhận');
    });
    it('quotes separators and neutralizes spreadsheet formulas', () => {
        expect(csvCell('=CMD()')).toBe('"\'=CMD()"');
        expect(csvCell('a,"b"')).toBe('"a,""b"""');
    });
});
