import { describe, expect, it } from 'vitest';
import type { InspectionContextResponse } from '../api/inspectionsApi';
import {
  describeQuantities, describeVariance, lineQuantities, outstandingLines, quantityVariance, splitLoose, sumQuantities,
} from './inspectionQuantities';

const context = {
  purchaseOrder: { _id: 'po', version: 1, workflowStatus: 'OPEN' },
  lines: [{ _id: 'l1', productId: 'p1', conversionSnapshot: '10', enteredUnit: 'Thùng', baseUnitSnapshot: 'Viên' }],
  locations: [], quantities: [], cartonUnits: ['Thùng'],
  batches: [{ id: 'b1', productId: 'p1', manufacturerLot: 'L1', piecesPerCarton: 4 }],
  products: [{ id: 'p1', baseUnit: 'Viên', lengthMm: '600', widthMm: '600' }],
} as unknown as InspectionContextResponse;
const line = { poLineId: 'l1', lotId: 'b1', enteredQty: '2', enteredUnit: 'Thùng' };

describe('inspection quantity conversion', () => {
  it('converts cartons with the lot factor, not the PO factor, and derives m²', () => {
    expect(lineQuantities(context, line)).toMatchObject({ base: 8, sqm: 8 * 0.36, baseUnit: 'Viên' });
  });
  it('splits into whole cartons and loose pieces', () => {
    expect(lineQuantities(context, { ...line, enteredQty: '10', enteredUnit: 'Viên' })).toMatchObject({ cartons: 2, loose: 2, cartonUnit: 'Thùng' });
    expect(describeQuantities(sumQuantities(context, [{ ...line, enteredQty: '10', enteredUnit: 'Viên' }]))).toContain('2 Thùng + 2 Viên = 10 Viên');
  });
  it('compares counted quantity with the PO outstanding quantity', () => {
    const withDue = { ...context, quantities: [{ lineId: 'l1', outstandingQtyBase: '10' }] } as unknown as InspectionContextResponse;
    const due = sumQuantities(withDue, outstandingLines(withDue));
    expect(due).toMatchObject({ base: 10, baseUnit: 'Viên' });
    const over = quantityVariance(sumQuantities(withDue, [{ ...line, enteredQty: '12', enteredUnit: 'Viên' }]), due);
    expect(over).toMatchObject({ base: 2, baseUnit: 'Viên' });
    expect(describeVariance(over)).toBe('Dư 2 Viên ≈ 0,72 m²');
    expect(describeVariance(over, true, false)).toBe('Dư 2 Viên');
    expect(describeVariance(quantityVariance(sumQuantities(withDue, [{ ...line, enteredQty: '9', enteredUnit: 'Viên' }]), due), false)).toBe('Thiếu 0,36 m²');
    expect(describeVariance(quantityVariance(sumQuantities(withDue, [{ ...line, enteredQty: '9', enteredUnit: 'Viên' }]), due), true, false)).toBe('Thiếu 1 Viên');
    expect(describeVariance(quantityVariance(sumQuantities(withDue, [{ ...line, enteredQty: '10', enteredUnit: 'Viên' }]), due))).toBe('Khớp PO');
  });
  it('splits a base-unit line into whole cartons (sealed) and a loose line (opened)', () => {
    const full = { ...line, qualityCode: 'GOOD', ownershipDecision: 'ACCEPT', packagingCondition: 'SEALED', id: 'saved' } as const;
    const rows = splitLoose(context, { ...full, enteredQty: '278', enteredUnit: 'Viên' });
    expect(rows).toMatchObject([
      { id: 'saved', enteredQty: '69', enteredUnit: 'Thùng', packagingCondition: 'SEALED' },
      { id: undefined, enteredQty: '2', enteredUnit: 'Viên', packagingCondition: 'OPENED' },
    ]);
    expect(splitLoose(context, { ...full, enteredQty: '276', enteredUnit: 'Viên' })).toMatchObject([{ enteredQty: '69', enteredUnit: 'Thùng' }]);
    const noCarton = { ...context, batches: [{ id: 'b1', productId: 'p1', manufacturerLot: 'L1', piecesPerCarton: 0 }] } as unknown as InspectionContextResponse;
    const plain = { ...full, enteredQty: '278', enteredUnit: 'Viên' };
    expect(splitLoose(noCarton, plain)).toEqual([plain]);
  });
  it('sums mixed units into one base amount', () => {
    expect(sumQuantities(context, [line, { ...line, enteredQty: '3', enteredUnit: 'Viên' }]).base).toBe(11);
  });
});
