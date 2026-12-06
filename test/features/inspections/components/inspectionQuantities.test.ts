import { describe, expect, it } from 'vitest';
import type { InspectionContextResponse } from '@shared/types/inspections/inspection.types';
import {
  defaultInspectionUnit, describeQuantities, describeVariance, inspectionQuantityErrors, lineQuantities, looseUnitError, outstandingLines, quantityVariance, sumQuantities,
} from '@features/inspections/components/inspectionQuantities';

const context = {
  purchaseOrder: { _id: 'po', version: 1, workflowStatus: 'OPEN' },
  lines: [{ _id: 'l1', productId: 'p1', conversionSnapshot: '10', enteredUnit: 'Thùng', baseUnitSnapshot: 'Viên' }],
  locations: [], quantities: [], cartonUnits: ['Thùng'],
  batches: [{ id: 'b1', productId: 'p1', manufacturerLot: 'L1', piecesPerCarton: 4 }],
  products: [{ id: 'p1', baseUnit: 'Viên', lengthMm: '600', widthMm: '600' }],
} as unknown as InspectionContextResponse;
const line = { poLineId: 'l1', lotId: 'b1', enteredQty: '2', enteredUnit: 'Thùng' };

describe('inspection quantity conversion', () => {
  it('rejects an exact overage of one millionth after summing accepted rows', () => {
    const nearLimit = {
      ...context,
      quantities: [{ lineId: 'l1', acceptanceHeadroomQtyBase: '99999999999999.000001' }],
    } as InspectionContextResponse;
    const part = { ...line, enteredUnit: 'Viên', qualityCode: 'GOOD' as const, ownershipDecision: 'ACCEPT' as const, packagingCondition: 'LOOSE' as const };
    const first = { ...part, enteredQty: '99999999999999' };
    expect(inspectionQuantityErrors(nearLimit, [first, { ...part, enteredQty: '0.000001' }])).toEqual({});
    expect(inspectionQuantityErrors(nearLimit, [first, { ...part, enteredQty: '0.000002' }])[1])
      .toBe('Tổng nhận vượt số lượng đơn mua còn lại');
  });

  it('converts cartons with the lot factor, not the PO factor, and derives m²', () => {
    expect(lineQuantities(context, line)).toMatchObject({ base: '8', sqm: '2.88', baseUnit: 'Viên' });
  });
  it('splits into whole cartons and loose pieces', () => {
    expect(lineQuantities(context, { ...line, enteredQty: '10', enteredUnit: 'Viên' })).toMatchObject({ cartons: '2', loose: '2', cartonUnit: 'Thùng' });
    expect(describeQuantities(sumQuantities(context, [{ ...line, enteredQty: '10', enteredUnit: 'Viên' }]), code => code ?? "")).toContain('2 Thùng + 2 Viên = 10 Viên');
  });
  it('rejects carton units for loose goods across normal, carton-base, and missing-base contexts', () => {
    const looseCarton = { ...line, qualityCode: 'GOOD' as const, ownershipDecision: 'CUSTODY' as const, packagingCondition: 'LOOSE' as const };
    expect(looseUnitError(context, looseCarton)).toBe('Hàng lẻ phải nhập theo đơn vị gốc (Viên)');
    expect(looseUnitError(context, { ...looseCarton, enteredUnit: 'Viên', enteredQty: '3' })).toBeUndefined();
    const cartonProduct = { ...context, products: context.products?.map(product => ({ ...product, baseUnit: 'Thùng' })) };
    expect(looseUnitError(cartonProduct, looseCarton)).toBe('Hàng lẻ cần đơn vị gốc khác đơn vị thùng');
    const missingBase = {
      ...context,
      products: [],
      lines: [{ _id: 'l1', productId: 'p1', conversionSnapshot: '10', enteredUnit: 'Thùng' }],
    } as unknown as InspectionContextResponse;
    expect(looseUnitError(missingBase, looseCarton)).toBe('Hàng lẻ phải nhập theo đơn vị gốc');
    expect(inspectionQuantityErrors(context, [{ ...looseCarton, enteredQty: '1.5' }])).toEqual({});
  });
  it('compares counted quantity with the PO outstanding quantity', () => {
    const withDue = { ...context, quantities: [{ lineId: 'l1', outstandingQtyBase: '10' }] } as unknown as InspectionContextResponse;
    const due = sumQuantities(withDue, outstandingLines(withDue));
    expect(due).toMatchObject({ base: '10', baseUnit: 'Viên' });
    const over = quantityVariance(sumQuantities(withDue, [{ ...line, enteredQty: '12', enteredUnit: 'Viên' }]), due);
    expect(over).toMatchObject({ base: '2', baseUnit: 'Viên' });
    expect(describeVariance(over)).toBe('Dư 2 Viên ≈ 0,72 m²');
    expect(describeVariance(over, true, false)).toBe('Dư 2 Viên');
    expect(describeVariance(quantityVariance(sumQuantities(withDue, [{ ...line, enteredQty: '9', enteredUnit: 'Viên' }]), due), false)).toBe('Thiếu 0,36 m²');
    expect(describeVariance(quantityVariance(sumQuantities(withDue, [{ ...line, enteredQty: '9', enteredUnit: 'Viên' }]), due), true, false)).toBe('Thiếu 1 Viên');
    expect(describeVariance(quantityVariance(sumQuantities(withDue, [{ ...line, enteredQty: '10', enteredUnit: 'Viên' }]), due))).toBe('Khớp PO');
  });
  // QĐ-02: totals read in cartons and pieces only; m² is no longer shown.
  it('describes totals without m²', () => {
    expect(describeQuantities(sumQuantities(context, [{ ...line, enteredQty: '10', enteredUnit: 'Viên' }]), code => code ?? "")).toBe('2 Thùng + 2 Viên = 10 Viên');
    expect(describeQuantities(sumQuantities(context, [line]), code => code ?? "")).toBe('2 Thùng = 8 Viên');
    expect(describeQuantities(sumQuantities(context, [{ ...line, enteredQty: '4002', enteredUnit: 'Viên' }]), code => code ?? "")).toBe('1.000 Thùng + 2 Viên = 4.002 Viên');
  });
  it('sums mixed units into one base amount', () => {
    expect(sumQuantities(context, [line, { ...line, enteredQty: '3', enteredUnit: 'Viên' }]).base).toBe('11');
  });
});

// Plan 05/12/2026: count in cartons by default; a line without a lot is locked and owns only the lot error.
describe('carton default and lot-first counting', () => {
  const lots = {
    ...context,
    batches: [
      ...context.batches!,
      { id: 'b0', productId: 'p1', manufacturerLot: 'L0', piecesPerCarton: 0 },
      { id: 'bn', productId: 'p1', manufacturerLot: 'LN' },
    ],
  } as unknown as InspectionContextResponse;

  it('defaults to the carton unit before a lot is picked and for a lot with a carton size', () => {
    expect(defaultInspectionUnit(lots, 'l1')).toBe('Thùng');
    expect(defaultInspectionUnit(lots, 'l1', '')).toBe('Thùng');
    expect(defaultInspectionUnit(lots, 'l1', 'b1')).toBe('Thùng');
  });

  it('falls back to the base unit without a carton unit, for a carton base unit, or for a lot without carton size', () => {
    expect(defaultInspectionUnit({ ...lots, cartonUnits: [] }, 'l1')).toBe('Viên');
    const cartonBase = { ...lots, products: [{ id: 'p1', baseUnit: 'Thùng' }] } as unknown as InspectionContextResponse;
    expect(defaultInspectionUnit(cartonBase, 'l1')).toBe('Thùng');
    expect(defaultInspectionUnit(lots, 'l1', 'b0')).toBe('Viên');
    expect(defaultInspectionUnit(lots, 'l1', 'bn')).toBe('Viên');
  });

  it('counts an empty quantity as zero before a lot is picked but keeps a missing factor for a real count', () => {
    const noLot = { poLineId: 'l1', lotId: '', enteredQty: '', enteredUnit: 'Thùng' };
    expect(lineQuantities(context, noLot).base).toBe('0');
    expect(lineQuantities(context, { ...noLot, enteredQty: '0' }).base).toBe('0');
    expect(lineQuantities(context, { ...noLot, enteredQty: '2' }).base).toBeUndefined();
    expect(sumQuantities(context, [noLot]).base).toBe('0');
  });

  it('leaves a row without a lot to the lot error and still requires a quantity once the lot is picked', () => {
    const row = {
      ...line, lotId: '', enteredQty: '',
      qualityCode: 'GOOD' as const, ownershipDecision: 'ACCEPT' as const, packagingCondition: 'SEALED' as const,
    };
    expect(inspectionQuantityErrors(context, [row])).toEqual({});
    expect(inspectionQuantityErrors(context, [{ ...row, lotId: 'b1' }])).toEqual({ 0: 'Nhập số lớn hơn 0.' });
  });
});
