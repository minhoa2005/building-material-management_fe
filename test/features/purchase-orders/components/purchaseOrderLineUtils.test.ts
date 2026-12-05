import { describe, expect, it } from 'vitest';
import {
  exceedsQuantityLimit,
  formatLineAmount,
  formatPricingQuantity,
  sumLineAmounts,
  formatUomLabel,
  maxEnteredQty,
  maxEnteredQtyInGroup,
  orderedBaseNote,
  rrLineAllowance,
  orderedBaseQuantity,
  parsePurchaseDecimal,
  quantityLimitText,
} from '@features/purchase-orders/components/purchaseOrderLineUtils';

describe('PO quantity limit', () => {
  it('preserves one millionth of a unit when other POs nearly cover a large RR', () => {
    const allowance = rrLineAllowance('99999999999999.000002', [{ linkedQtyBase: '99999999999999.000001' }], false);
    const limit = maxEnteredQtyInGroup(allowance, '1', false, false);
    expect(limit.exact).toBe('0.000001');
    expect(exceedsQuantityLimit(parsePurchaseDecimal('0.000001')!, limit)).toBe(false);
    expect(exceedsQuantityLimit(parsePurchaseDecimal('0.000002')!, limit)).toBe(true);
  });

  it('allows only the smallest whole-package overage for carton units', () => {
    const limit = maxEnteredQty(10, 3, false, true);
    expect(limit).toEqual({ exact: '3.333333', packaged: '4' });
    expect(quantityLimitText(limit, 'Bao')).toBe('Tối đa 4 Bao');
    for (const [qty, exceeded] of [['3.333333', false], ['4', false], ['3.333334', true], ['5', true]] as const) {
      expect(exceedsQuantityLimit(parsePurchaseDecimal(qty)!, limit)).toBe(exceeded);
    }
  });

  it('allows smallest whole carton overage for 30 pieces approved at 4/carton and blocks 9 cartons', () => {
    const limit = maxEnteredQty(30, 4, false, true);
    expect(limit).toEqual({ exact: '7.5', packaged: '8' });
    expect(exceedsQuantityLimit(parsePurchaseDecimal('8')!, limit)).toBe(false);
    expect(exceedsQuantityLimit(parsePurchaseDecimal('9')!, limit)).toBe(true);
  });

  it('does not round up a whole-unit division with decimal factors', () => {
    const limit = maxEnteredQty(0.9, '0.3', false, false);
    expect(limit).toEqual({ exact: '3', packaged: '3' });
    expect(quantityLimitText(limit, 'M3')).toBe('Tối đa 3 M3');
  });

  it('caps area units at the normalized approved area (no whole-package overage)', () => {
    const limit278 = maxEnteredQty(278, '2.777777777778', true);
    expect(limit278).toEqual({ exact: '100.08', packaged: '100.08' });
    expect(quantityLimitText(limit278, 'm²')).toBe('Tối đa 100.08 m²');

    // 12 pieces approved = 4.32 m²; 5 m² (14 pieces) is rejected.
    const limit12 = maxEnteredQty(12, '2.777777777778', true);
    expect(limit12).toEqual({ exact: '4.32', packaged: '4.32' });
    expect(exceedsQuantityLimit(parsePurchaseDecimal('4.32')!, limit12)).toBe(false);
    expect(exceedsQuantityLimit(parsePurchaseDecimal('5')!, limit12)).toBe(true);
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
    expect(orderedBaseNote('2', '16', false, 28, 'Viên', 6)).toBe('= 5 Thùng + 2 Viên');
  });

  it('ignores empty or invalid input', () => {
    expect(orderedBaseNote('', '16', false, 28, 'viên')).toBeNull();
    expect(orderedBaseQuantity('abc', '16', false, 28)).toBeNull();
  });
});

describe('formatLineAmount', () => {
  const base = (enteredQty: string) => ({ enteredQty, factor: '1', priceUnitsPerBase: '1' });

  it('prices a carton order in square metres and uses ordered whole pieces for area orders', () => {
    const carton = { enteredQty: '100', factor: '10', priceUnitsPerBase: '0.36' };
    expect(formatLineAmount(carton, '200000')).toBe('72.000.000');
    expect(formatPricingQuantity(carton)).toBe('360');
    const area = { enteredQty: '100', factor: '2.777777777778', roundArea: true, priceUnitsPerBase: '0.36' };
    expect(formatPricingQuantity(area)).toBe('100,08');
    expect(formatLineAmount(area, '200000')).toBe('20.016.000');
    const line = { ...base('1'), priceUnitsPerBase: '0.5', unitPurchasePrice: '0.000001' };
    expect(sumLineAmounts([line, line])).toBe('0.000002');
  });
  it('computes exact line subtotals formatted in vi-VN locale', () => {
    expect(formatLineAmount(base('4'), '125000.5')).toBe('500.002');
    expect(formatLineAmount(base('2.5'), '100000')).toBe('250.000');
    expect(formatLineAmount(base('10'), '0')).toBe('0');
  });

  it('returns null when quantity or price is incomplete or invalid', () => {
    expect(formatLineAmount(base(''), '100000')).toBeNull();
    expect(formatLineAmount(base('4'), '')).toBeNull();
    expect(formatLineAmount(base('0'), '100000')).toBeNull();
    expect(formatLineAmount(base('4'), '-1')).toBeNull();
    expect(formatLineAmount(base('abc'), '1000')).toBeNull();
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

describe('BR-08 group allowance (matches BE groupWithinApproved and draftItems)', () => {
  const link = (linkedQtyBase: string, roundingAllowanceQtyBase = '0') => ({ linkedQtyBase, roundingAllowanceQtyBase });

  it('lets a saved piece line keep 5 of 10 after another PO rounded its share up to 2 cartons of 4, but not raise it', () => {
    const kept = rrLineAllowance('10', [link('8', '4')], true, '5');
    expect(kept).toEqual({ remaining: '2', looseCap: '5' });
    expect(maxEnteredQtyInGroup(kept, '1', false, false)).toEqual({ exact: '5', packaged: '5' });
    expect(rrLineAllowance('10', [link('8', '4')], true, '4').looseCap).toBe('4');
  });

  it('keeps a new piece line within the remaining part, without borrowing another PO carton allowance', () => {
    const fresh = rrLineAllowance('10', [link('4', '4')], true);
    expect(fresh).toEqual({ remaining: '6', looseCap: '6' });
    expect(maxEnteredQtyInGroup(fresh, '1', false, false).exact).toBe('6');
  });

  it('closes the RR line to a new line once other POs cover it', () => {
    expect(rrLineAllowance('10', [link('12', '4')], true)).toEqual({ remaining: '0', looseCap: '0' });
    expect(maxEnteredQtyInGroup(rrLineAllowance('10', [link('12', '4')], true), '4', false, true).packaged).toBe('0');
  });

  it('keeps the old remaining limit when no other line is a whole-carton line', () => {
    const allowance = rrLineAllowance('10', [link('5')], true);
    expect(allowance).toEqual({ remaining: '5', looseCap: '5' });
    expect(maxEnteredQtyInGroup(allowance, '4', false, true)).toEqual({ exact: '1.25', packaged: '2' });
  });

  it('allows a carton line one carton over the remaining part, and no more', () => {
    // RR 30, nothing else ordered, 4 per carton: 8 cartons (32) pass, 9 do not.
    expect(maxEnteredQtyInGroup(rrLineAllowance('30', [], true), '4', false, true).packaged).toBe('8');
  });

  it('rounds a carton line up by its own carton, not a bigger carton of another PO, but lets a saved line keep its quantity', () => {
    const others = [link('60', '60')];
    expect(maxEnteredQtyInGroup(rrLineAllowance('100', others, true), '10', false, true)).toEqual({ exact: '4', packaged: '4' });
    expect(maxEnteredQtyInGroup(rrLineAllowance('100', others, true, '90'), '10', false, true)).toEqual({ exact: '9', packaged: '9' });
  });

  it('caps a saved line strictly below approval plus allowance, also for decimal base units', () => {
    expect(rrLineAllowance('6', [link('8', '4')], true, '3')).toEqual({ remaining: '0', looseCap: '1' });
    expect(rrLineAllowance('6', [link('8', '4')], false, '3').looseCap).toBe('1.999999');
    expect(rrLineAllowance('10', [link('16', '4')], true, '1').looseCap).toBe('0');
  });
});
