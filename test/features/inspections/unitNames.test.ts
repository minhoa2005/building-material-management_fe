// Plan "Đơn vị tính lấy từ danh mục", Phần 3c (06/12/2026): inspection shows unit names, and labels follow the carton unit's name (decision 3).
// Written before the implementation: these cases fail until inspectionQuantities takes a unitName lookup and exports the label helpers.
import { describe, expect, it } from 'vitest';
import type { InspectionContextResponse } from '@shared/types/inspections/inspection.types';
import {
  describeQuantities, formatPoLineQty, packagingLabels, piecesPerCartonLabel, sumQuantities,
} from '@features/inspections/components/inspectionQuantities';

// Codes as the BE stores them; the catalogue names BOX "Hộp" and PIECE "Viên". CRATE is not in the catalogue.
const names: Record<string, string> = { BOX: 'Hộp', PIECE: 'Viên' };
const unitName = (code?: string | null) => names[code ?? ''] ?? code ?? '';

const context = {
  purchaseOrder: { _id: 'po', version: 1, workflowStatus: 'OPEN' },
  lines: [
    { _id: 'l1', productId: 'p1', conversionSnapshot: '4', enteredUnit: 'BOX', baseUnitSnapshot: 'PIECE', packagingSnapshot: { packageUnit: 'BOX', baseUnitsPerPackage: '5' } },
    { _id: 'l2', productId: 'p1', conversionSnapshot: '1', enteredUnit: 'PIECE', baseUnitSnapshot: 'PIECE', fallbackPiecesPerCarton: '4', fallbackPackageUnit: 'CRATE' },
  ],
  locations: [], quantities: [], cartonUnits: ['BOX'],
  batches: [{ id: 'b1', productId: 'p1', manufacturerLot: 'L1', piecesPerCarton: 4 }],
  products: [{ id: 'p1', baseUnit: 'PIECE', lengthMm: '600', widthMm: '600' }],
} as unknown as InspectionContextResponse;
const line = { poLineId: 'l1', lotId: 'b1', enteredQty: '10', enteredUnit: 'PIECE' };

describe('inspection unit names (Phần 3c)', () => {
  it('describes totals with the carton and base unit names', () => {
    expect(describeQuantities(sumQuantities(context, [line]), unitName)).toBe('2 Hộp + 2 Viên = 10 Viên');
  });

  it('names a PO line carton by its snapshot, then by the fallback unit the BE returns', () => {
    expect(formatPoLineQty(context, 'l1', '26', unitName)).toBe('5 Hộp + 1 Viên');
    expect(formatPoLineQty(context, 'l2', '26', unitName)).toBe('6 CRATE + 2 Viên');
  });

  it('builds the packaging and lot labels from the carton unit name', () => {
    expect(packagingLabels('Hộp')).toMatchObject({ SEALED: 'Hộp nguyên', OPENED: 'Hộp mở/rách', LOOSE: 'Hàng lẻ' });
    expect(Object.values(packagingLabels('Hộp')).join(' ')).not.toContain('Thùng');
    expect(piecesPerCartonLabel('Viên', 'Hộp')).toBe('Viên / hộp');
  });
});
