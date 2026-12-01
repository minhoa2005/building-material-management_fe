import { expect, it } from 'vitest';
import { orderUnitQuantity } from '@features/purchase-orders/api/purchasePresentation';

it('labels the order unit only when it differs from the base unit', () => {
  expect(orderUnitQuantity('100', 'M2', 'VIEN')).toBe('100 M2');
  expect(orderUnitQuantity('12.5', 'M2', 'VIEN')).toBe('12,5 M2');
  expect(orderUnitQuantity('280', 'VIEN', 'VIEN')).toBeNull();
  expect(orderUnitQuantity(null, 'M2', 'VIEN')).toBeNull();
  expect(orderUnitQuantity('100', null, 'VIEN')).toBeNull();
});
