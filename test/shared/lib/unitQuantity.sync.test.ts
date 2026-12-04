import { describe, expect, it } from 'vitest';
import { normalizeQuantity, type UnitDescriptor } from '@shared/lib/unitQuantity';

const piece: UnitDescriptor = { id: 'u1', code: 'PIECE', name: 'Viên', basePerUnit: '1', isBase: true };
const kg: UnitDescriptor = { id: 'u-kg', code: 'KG', name: 'Kg', basePerUnit: '1', isBase: true };
const carton: UnitDescriptor = { id: 'u2', code: 'BOX', name: 'Thùng', basePerUnit: '4', isCarton: true };
const sqm600: UnitDescriptor = { id: 'u3', code: 'M2', name: 'm²', basePerUnit: '2.777777777778', areaMm2: '1000000' };

describe('unitQuantity FE/BE sync rules', () => {
  it('accepts decimal comma/dot and strips leading zeros and trailing fractional zeros', () => {
    expect(normalizeQuantity('1,5', kg, false)).toEqual({ enteredQty: '1.5', qtyBase: '1.5' });
    expect(normalizeQuantity('1.5', kg, false)).toEqual({ enteredQty: '1.5', qtyBase: '1.5' });
    expect(normalizeQuantity('05', piece, true)).toEqual({ enteredQty: '5', qtyBase: '5' });
    expect(normalizeQuantity('001.5', kg, false)).toEqual({ enteredQty: '1.5', qtyBase: '1.5' });
    expect(normalizeQuantity('00,5', kg, false)).toEqual({ enteredQty: '0.5', qtyBase: '0.5' });
    expect(normalizeQuantity('1.500000000', kg, false)).toEqual({ enteredQty: '1.5', qtyBase: '1.5' });
    expect(normalizeQuantity('1,500000000', kg, false)).toEqual({ enteredQty: '1.5', qtyBase: '1.5' });
    expect(normalizeQuantity('5.0000000', piece, true)).toEqual({ enteredQty: '5', qtyBase: '5' });
  });

  it('outputs plain decimal strings without scientific notation for small valid values', () => {
    const result = normalizeQuantity('0.000001', kg, false);
    expect(result).toEqual({ enteredQty: '0.000001', qtyBase: '0.000001' });
    expect(result.enteredQty).not.toMatch(/e/i);
    expect(result.qtyBase).not.toMatch(/e/i);
  });

  it('rejects negative numbers, scientific notation, multiple separators, and trailing separators', () => {
    for (const bad of ['-1', '-0.5', '1e3', '1E-2', '1.234,56', '1,234.56', '1..5', '1,,5', '1,', '1.', 'abc']) {
      const result = normalizeQuantity(bad, kg, false);
      expect(result.error, `expected "${bad}" to fail`).toBeTruthy();
    }
  });

  it('rejects empty input and zero variants for positive quantities', () => {
    for (const emptyOrZero of ['', '   ', '0', '0.0', '0,0', '00.000000']) {
      const result = normalizeQuantity(emptyOrZero, kg, false);
      expect(result.error, `expected "${emptyOrZero}" to fail`).toBeTruthy();
    }
  });

  it('enforces the < 100000000000000 technical ceiling and <= 6 significant decimal places', () => {
    expect(normalizeQuantity('99999999999999.999999', kg, false)).toEqual({
      enteredQty: '99999999999999.999999',
      qtyBase: '99999999999999.999999',
    });
    expect(normalizeQuantity('100000000000000', kg, false).error).toBeTruthy();
    expect(normalizeQuantity('100000000000000', piece, true).error).toBeTruthy();
    expect(normalizeQuantity('0.0000001', kg, false).error).toBeTruthy();
    expect(normalizeQuantity('0,0000001', kg, false).error).toBeTruthy();
  });

  it('rejects converted qtyBase or normalized area enteredQty reaching 100000000000000', () => {
    // 50,000,000,000,000 cartons * 4 = 200,000,000,000,000 >= 1e14
    expect(normalizeQuantity('50000000000000', carton, true).error).toBeTruthy();
    // Area rounding whose converted base quantity exceeds 1e14
    expect(normalizeQuantity('50000000000000', sqm600, true).error).toBeTruthy();
  });

  it('differentiates wholeBaseUnits = true vs false for base unit and always enforces integer cartons', () => {
    expect(normalizeQuantity('1,5', piece, true).error).toBeTruthy();
    expect(normalizeQuantity('1,5', piece, false)).toEqual({ enteredQty: '1.5', qtyBase: '1.5' });
    expect(normalizeQuantity('1,5', carton, false).error).toBeTruthy();
    expect(normalizeQuantity('1.5', carton, true).error).toBeTruthy();
  });
});
