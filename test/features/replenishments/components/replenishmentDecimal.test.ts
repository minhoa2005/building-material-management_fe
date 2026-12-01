import { expect, it } from 'vitest';
import {
  baseToUnitQty,
  normalizeQuantity,
  quantityBreakdown,
  quantityConversions,
  roundsUpToWhole,
} from '@features/replenishments/components/replenishmentUtils';

it('normalizes area units and rejects fractional whole units', () => {
  const units = [
    { id: 'v', code: 'VIEN', name: 'Viên', basePerUnit: '1' },
    { id: 'm', code: 'M2', name: 'm²', basePerUnit: '2.777777777778', areaMm2: '1000000' },
    { id: 't', code: 'THUNG', name: 'Thùng', basePerUnit: '4', isCarton: true },
  ];

  expect(normalizeQuantity('20', units[1], true)).toEqual({
    enteredQty: '20.16',
    qtyBase: '56',
  });
  expect(normalizeQuantity('100', units[1], true)).toEqual({
    enteredQty: '100.08',
    qtyBase: '278',
  });
  expect(normalizeQuantity('0.36', units[1], true)).toEqual({
    enteredQty: '0.36',
    qtyBase: '1',
  });
  expect(normalizeQuantity('3.5', units[2], true).error).toBe('Số thùng phải là số nguyên');
  expect(normalizeQuantity('55.5', { ...units[0], isBase: true }, true).error).toBe(
    'Số lượng theo đơn vị gốc phải là số nguyên',
  );
  expect(baseToUnitQty('56', units[1])).toBe('20.16');
});

it('shows quantity breakdown using lot carton size when available', () => {
  const units = [
    { id: 'v', code: 'VIEN', name: 'Viên', basePerUnit: '1' },
    { id: 'm', code: 'M2', name: 'M2', basePerUnit: '2.5' },
    { id: 't', code: 'THUNG', name: 'Thùng', basePerUnit: '10', isCarton: true },
  ];
  expect(quantityConversions('10', 'M2', units)).toBe('2 Thùng + 5 Viên, 25 Viên, 10 M2');
  expect(quantityConversions('25', 'VIEN', units)).toBe('2 Thùng + 5 Viên, 25 Viên, 10 M2');
  expect(quantityConversions('2', 'THUNG', units, { piecesPerCarton: 5 })).toBe('2 Thùng, 10 Viên, 4 M2');
  expect(quantityConversions('10', 'M2', units, {})).toBe('25 Viên, 10 M2');
  expect(quantityConversions('', 'M2', units)).toBeNull();
  expect(quantityBreakdown('58', [
    { id: 'v', code: 'VIEN', name: 'Viên', basePerUnit: '1' },
    { id: 't', code: 'THUNG', name: 'Thùng', basePerUnit: '4', isCarton: true },
    { id: 'm', code: 'M2', name: 'm²', basePerUnit: '2.777777777778', areaMm2: '1000000' },
  ])).toBe('14 Thùng + 2 Viên, 58 Viên, 20,88 m²');
});

it('checks roundsUpToWhole for area units on whole-piece products', () => {
  expect(roundsUpToWhole({ enteredUom: { areaMm2: '1000000' }, product: { wholeBaseUnits: true } })).toBe(true);
  expect(roundsUpToWhole({ enteredUom: { areaMm2: null }, product: { wholeBaseUnits: true } })).toBe(false);
  expect(roundsUpToWhole({ enteredUom: { areaMm2: '1000000' }, product: { wholeBaseUnits: false } })).toBe(false);
});
