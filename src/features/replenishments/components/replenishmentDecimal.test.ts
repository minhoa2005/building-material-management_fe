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

it('rounds area-unit approvals to 6 places, then up to whole pieces', () => {
  expect(approvedBaseQuantity('100', '2.777777777778', true)).toBe('278');
  expect(approvedBaseQuantity('0.36', '2.777777777778', true)).toBe('1');
  expect(approvedBaseQuantity('100.08', '2.777777777778', true)).toBe('278');
  expect(approvedBaseQuantity('10.1', '4', true)).toBe('41');
  expect(approvedBaseQuantity('3', '2', true)).toBe('6');
  // Other units keep the exact rule and still refuse more than 6 decimals.
  expect(() => approvedBaseQuantity('100', '2.777777777778')).toThrow('6 số lẻ');
});

it('shows the rounded piece count for area units on whole-piece products', async () => {
  const { quantityConversions, roundsUpToWhole } = await import('./replenishmentUtils');
  const units = [
    { id: 'v', code: 'VIEN', name: 'Viên', basePerUnit: '1' },
    { id: 'm', code: 'M2', name: 'M2', basePerUnit: '2.777777777778', areaMm2: '1000000' },
  ];
  expect(quantityConversions('100', 'M2', units)).toBe('278 Viên');
  expect(quantityConversions('100', 'M2', units, undefined, false)).toBe('277,778 Viên');
  expect(roundsUpToWhole({ enteredUom: { areaMm2: '1000000' }, product: { wholeBaseUnits: true } })).toBe(true);
  expect(roundsUpToWhole({ enteredUom: { areaMm2: null }, product: { wholeBaseUnits: true } })).toBe(false);
  expect(roundsUpToWhole({ enteredUom: { areaMm2: '1000000' }, product: { wholeBaseUnits: false } })).toBe(false);
});

it('reports rounding metadata only when area conversion actually rounds up', async () => {
  const { quantityConversionPreview, lineConversionRounding } = await import('./replenishmentUtils');
  const units = [
    { id: 'v', code: 'VIEN', name: 'Viên', basePerUnit: '1' },
    { id: 'm', code: 'M2', name: 'M2', basePerUnit: '2.777777777778', areaMm2: '1000000' },
  ];

  expect(quantityConversionPreview('100', 'M2', units)).toMatchObject({
    text: '278 Viên',
    roundedUp: true,
    rawBaseFormatted: '277,778',
    roundedBaseFormatted: '278',
    actualEnteredFormatted: '100,08',
  });
  expect(quantityConversionPreview('0.36', 'M2', units)).toMatchObject({
    text: '1 Viên',
    roundedUp: false,
    actualEnteredFormatted: null,
  });
  expect(quantityConversionPreview('100', 'M2', units, undefined, false)?.roundedUp).toBe(false);

  expect(lineConversionRounding('100', '2.777777777778', true)).toMatchObject({
    roundedUp: true,
    rawBaseFormatted: '277,778',
    roundedBaseFormatted: '278',
  });
  expect(lineConversionRounding('0.36', '2.777777777778', true)).toMatchObject({
    roundedUp: false,
    roundedBaseFormatted: '1',
  });
});
