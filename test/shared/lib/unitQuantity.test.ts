import { describe, expect, it } from 'vitest';
import {
  baseToUnitQty,
  isWholeUnit,
  normalizeQuantity,
  quantityBreakdown,
  roundsAreaUnit,
} from '@shared/lib/unitQuantity';

const piece = { id: 'u1', code: 'PIECE', name: 'Viên', basePerUnit: '1', isBase: true };
const carton = { id: 'u2', code: 'BOX', name: 'Thùng', basePerUnit: '4', isCarton: true };
const sqm600 = { id: 'u3', code: 'M2', name: 'm²', basePerUnit: '2.777777777778', areaMm2: '1000000' };

describe('unitQuantity', () => {
  it('identifies whole units and area rounding units', () => {
    expect(isWholeUnit(piece, true)).toBe(true);
    expect(isWholeUnit(piece, false)).toBe(false);
    expect(isWholeUnit(carton, true)).toBe(true);
    expect(isWholeUnit(carton, false)).toBe(true);
    expect(isWholeUnit(sqm600, true)).toBe(false);

    expect(roundsAreaUnit(sqm600, true)).toBe(true);
    expect(roundsAreaUnit(sqm600, false)).toBe(false);
    expect(roundsAreaUnit(piece, true)).toBe(false);
  });

  it('rounds area quantities up to whole pieces and overwrites enteredQty (600x600 tile)', () => {
    expect(normalizeQuantity('20', sqm600, true)).toEqual({ enteredQty: '20.16', qtyBase: '56' });
    expect(normalizeQuantity('10', sqm600, true)).toEqual({ enteredQty: '10.08', qtyBase: '28' });
    expect(normalizeQuantity('4', sqm600, true)).toEqual({ enteredQty: '4.32', qtyBase: '12' });
    expect(normalizeQuantity('100', sqm600, true)).toEqual({ enteredQty: '100.08', qtyBase: '278' });
    expect(normalizeQuantity('0.36', sqm600, true)).toEqual({ enteredQty: '0.36', qtyBase: '1' });
    expect(normalizeQuantity('20,5', { ...sqm600, basePerUnit: '4' }, true)).toEqual({
      enteredQty: '20.5',
      qtyBase: '82',
    });
  });

  it('rejects fractional input for carton and whole-base units', () => {
    expect(normalizeQuantity('3.5', carton, true).error).toBe('Số thùng phải là số nguyên');
    expect(normalizeQuantity('3,5', carton, true).error).toBe('Số thùng phải là số nguyên');
    expect(normalizeQuantity('55.5', piece, true).error).toBe(
      'Số lượng theo đơn vị gốc phải là số nguyên',
    );
    expect(normalizeQuantity('55,5', piece, true).error).toBe(
      'Số lượng theo đơn vị gốc phải là số nguyên',
    );
    expect(normalizeQuantity('55.5', piece, false)).toEqual({
      enteredQty: '55.5',
      qtyBase: '55.5',
    });
  });

  it('converts base quantity back to unit quantity', () => {
    expect(baseToUnitQty('56', sqm600)).toBe('20.16');
    expect(baseToUnitQty('28', sqm600)).toBe('10.08');
    expect(baseToUnitQty('12', sqm600)).toBe('4.32');
    expect(baseToUnitQty('278', sqm600)).toBe('100.08');
    expect(baseToUnitQty('56', carton)).toBe('14');
    expect(baseToUnitQty('2', { ...sqm600, basePerUnit: '3' }, true, 'down')).toBe('0.666666');
  });

  it('builds consistent breakdown with whole cartons + loose pieces', () => {
    // QĐ-02: cartons and loose pieces only, never m².
    expect(quantityBreakdown('56', [piece, carton, sqm600])).toBe('14 Thùng = 56 Viên');
    expect(quantityBreakdown('58', [piece, carton, sqm600])).toBe('14 Thùng + 2 Viên = 58 Viên');
    expect(quantityBreakdown('2', [piece, carton, sqm600])).toBe('2 Viên');
    expect(quantityBreakdown('56', [piece, carton, sqm600], null)).toBe('56 Viên');
    expect(quantityBreakdown('4350', [piece, carton, sqm600], 40)).toBe('108 Thùng + 30 Viên = 4.350 Viên');
  });
});
