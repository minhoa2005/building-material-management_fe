import { expect, it } from 'vitest';
import { approvedBaseQuantity } from './replenishmentUtils';

it('keeps fractional approvals exact without rounding to whole base units', () => {
  expect(approvedBaseQuantity('1.25','1')).toBe('1.25');
  expect(approvedBaseQuantity('0.1','0.2')).toBe('0.02');
  expect(approvedBaseQuantity('9999999999999.000001','1')).toBe('9999999999999.000001');
  expect(() => approvedBaseQuantity('0.000001','0.1')).toThrow('6 số lẻ');
});

it('shows the entered quantity in every other unit, using the lot carton size', async () => {
  const { quantityConversions } = await import('./replenishmentUtils');
  const units = [
    { id: 'v', code: 'VIEN', name: 'Viên', basePerUnit: '1' },
    { id: 'm', code: 'M2', name: 'M2', basePerUnit: '2.5' },
    { id: 't', code: 'THUNG', name: 'Thùng', basePerUnit: '10', isCarton: true },
  ];
  expect(quantityConversions('10', 'M2', units)).toBe('25 Viên · 2,5 Thùng');
  expect(quantityConversions('25', 'VIEN', units)).toBe('10 M2 · 2,5 Thùng');
  expect(quantityConversions('2', 'THUNG', units, { piecesPerCarton: 5 })).toBe('10 Viên · 4 M2');
  expect(quantityConversions('10', 'M2', units, {})).toBe('25 Viên');
  expect(quantityConversions('', 'M2', units)).toBeNull();
  expect(quantityConversions('5', 'VIEN', [units[0]])).toBeNull();
});
