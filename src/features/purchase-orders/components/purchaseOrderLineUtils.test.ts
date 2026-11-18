import { describe, expect, it } from 'vitest';
import {
  capToApprovedEntered,
  exceedsQuantityLimit,
  formatLineAmount,
  formatUomLabel,
  maxEnteredQty,
  orderedBaseNote,
  orderedBaseQuantity,
  parseDecimalToScaled,
  quantityLimitText,
} from './purchaseOrderLineUtils';

describe('PO quantity limit', () => {
  it('allows only the smallest whole-package overage', () => {
    const limit = maxEnteredQty(10, 3);
    expect(limit).toEqual({ exact: 3.333333, packaged: 4 });
    expect(quantityLimitText(limit, 'Bao')).toBe('Tối đa 4 Bao');
    for (const [qty, exceeded] of [['3.333333', false], ['4', false], ['3.333334', true], ['5', true]] as const) {
      expect(exceedsQuantityLimit(parseDecimalToScaled(qty)!, limit)).toBe(exceeded);
    }
  });

  it('does not round up a whole-unit division with decimal factors', () => {
    const limit = maxEnteredQty(0.9, '0.3');
    expect(limit).toEqual({ exact: 3, packaged: 3 });
    expect(quantityLimitText(limit, 'M3')).toBe('Tối đa 3 M3');
  });

  it('matches the backend whole-piece area conversion', () => {
    expect(maxEnteredQty(278, '2.777777777778', true)).toEqual({ exact: 100.08, packaged: 101 });
  });
});

describe('same-unit cap', () => {
  it('never exceeds the RR approved entered qty', () => {
    const limit = capToApprovedEntered(maxEnteredQty(12, '2.777777777778', true), 4);
    expect(limit).toEqual({ exact: 4, packaged: 4 });
    expect(exceedsQuantityLimit(parseDecimalToScaled('5')!, limit)).toBe(true);
    expect(exceedsQuantityLimit(parseDecimalToScaled('4')!, limit)).toBe(false);
    expect(capToApprovedEntered(limit, null)).toBe(limit);
  });
});

describe('ordered base quantity', () => {
  // 0.36 m² tile: 1 m² = 2.777777777778 pieces; 10 m² approved = 28 pieces.
  it('rounds area up to whole pieces and reports the overrun', () => {
    expect(orderedBaseQuantity('10.08', '2.777777777778', true, 28)).toEqual({ ordered: '28', over: '0' });
    expect(orderedBaseQuantity('10.1', '2.777777777778', true, 28)).toEqual({ ordered: '29', over: '1' });
  });

  it('counts whole cartons against the approved pieces', () => {
    expect(orderedBaseQuantity('2', '16', false, 28)).toEqual({ ordered: '32', over: '4' });
    expect(orderedBaseNote('2', '16', false, 28, 'viên')).toBe('= 32 viên');
    expect(orderedBaseNote('1', '16', false, 28, 'viên')).toBe('= 16 viên');
  });

  it('ignores empty or invalid input', () => {
    expect(orderedBaseNote('', '16', false, 28, 'viên')).toBeNull();
    expect(orderedBaseQuantity('abc', '16', false, 28)).toBeNull();
  });
});

describe('formatLineAmount', () => {
  it('computes exact line subtotals formatted in vi-VN locale', () => {
    expect(formatLineAmount('4', '125000.5')).toBe('500.002');
    expect(formatLineAmount('2.5', '100000')).toBe('250.000');
    expect(formatLineAmount('10', '0')).toBe('0');
  });

  it('returns null when quantity or price is incomplete or invalid', () => {
    expect(formatLineAmount('', '100000')).toBeNull();
    expect(formatLineAmount('4', '')).toBeNull();
    expect(formatLineAmount('0', '100000')).toBeNull();
    expect(formatLineAmount('4', '-1')).toBeNull();
    expect(formatLineAmount('abc', '1000')).toBeNull();
  });
});

describe('formatUomLabel', () => {
  it('shows code instead of "Mét vuông" and keeps regular unit names', () => {
    expect(formatUomLabel({ code: 'M2', name: 'Mét vuông' })).toBe('M2');
    expect(formatUomLabel({ code: 'M2', name: 'mét vuông' })).toBe('M2');
    expect(formatUomLabel({ code: 'BOX', name: 'Thùng' })).toBe('Thùng');
    expect(formatUomLabel({ code: 'M2', name: 'm²' })).toBe('m²');
    expect(formatUomLabel({ code: 'PIECE', name: null })).toBe('PIECE');
    expect(formatUomLabel(null, 'Đơn vị')).toBe('Đơn vị');
  });
});
