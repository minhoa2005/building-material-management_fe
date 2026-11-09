import { expect, it } from 'vitest';
import { approvedBaseQuantity } from './replenishmentUtils';

it('keeps fractional approvals exact without rounding to whole base units', () => {
  expect(approvedBaseQuantity('1.25','1')).toBe('1.25');
  expect(approvedBaseQuantity('0.1','0.2')).toBe('0.02');
  expect(approvedBaseQuantity('9999999999999.000001','1')).toBe('9999999999999.000001');
  expect(() => approvedBaseQuantity('0.000001','0.1')).toThrow('6 số lẻ');
});
