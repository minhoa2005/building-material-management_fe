// Phase 3 (D11): default packaging unit and suggestion rounding. Plan: PLAN_doi_luong_mua_nhap_hang_2026-12-07.md, 3.B / 3.C.
import { describe, expect, it } from 'vitest';
import {
  defaultDraftUnit,
  formatRoundingNote,
  matchesRoundingNote,
  suggestedDraftQuantity,
  withLotPiecesPerCarton,
  type SuggestionRoundingNote,
} from '@features/replenishments/components/replenishmentUtils';
import type { DraftLine, ReplenishmentOptionUnit } from '@shared/types/replenishments/replenishment.types';

const unit = (code: string, basePerUnit: string, extra: Partial<ReplenishmentOptionUnit> = {}): ReplenishmentOptionUnit => ({
  id: code,
  code,
  name: code,
  basePerUnit,
  ...extra,
});

// BE lists the base unit first (replenishment.commands.js buildProductOptions).
const vien = unit('VIEN', '1');
const hop = unit('HOP', '4', { isCarton: true });
const m2 = unit('M2', '10', { areaMm2: '1000000' });
const withCarton = { baseUnit: 'VIEN', units: [vien, m2, hop], wholeBaseUnits: true };
const noCarton = { baseUnit: 'VIEN', units: [vien, m2], wholeBaseUnits: true };

const line = (extra: Partial<DraftLine> = {}): DraftLine => ({
  productId: 'p1',
  enteredUnit: 'VIEN',
  enteredQty: '',
  ...extra,
}) as DraftLine;

describe('defaultDraftUnit (D11)', () => {
  it('picks the isCarton unit even when the base unit is listed first', () => {
    expect(defaultDraftUnit(withCarton)).toBe('HOP');
  });

  it('falls back to the base unit when the product has no packaging conversion', () => {
    expect(defaultDraftUnit(noCarton)).toBe('VIEN');
  });

  it('uses the isCarton flag, not the unit name', () => {
    const thung = unit('THUNG', '12');
    expect(defaultDraftUnit({ baseUnit: 'VIEN', units: [vien, thung] })).toBe('VIEN');
  });

  it('returns an empty code when the product has neither units nor base unit', () => {
    expect(defaultDraftUnit({})).toBe('');
  });
});

describe('suggestedDraftQuantity (D11, 3.B.2)', () => {
  it('converts an exact suggestion to whole packaging units without a rounding note', () => {
    expect(suggestedDraftQuantity(line(), withCarton, '32')).toEqual({ enteredQty: '8', enteredUnit: 'HOP', rounded: false });
  });

  it('rounds a partial packaging unit up and flags the note', () => {
    expect(suggestedDraftQuantity(line(), withCarton, '30')).toEqual({ enteredQty: '8', enteredUnit: 'HOP', rounded: true });
  });

  it('keeps the base unit and the exact suggestion when there is no isCarton unit', () => {
    expect(suggestedDraftQuantity(line({ enteredUnit: 'M2' }), noCarton, '30')).toEqual({ enteredQty: '30', enteredUnit: 'VIEN', rounded: false });
  });

  it('R3-1: uses the packaging factor, not the saved factor of the current base-unit line', () => {
    const saved = line({ savedConversion: { productId: 'p1', enteredUnit: 'VIEN', factor: '1' } });
    expect(suggestedDraftQuantity(saved, withCarton, '30')).toMatchObject({ enteredQty: '8', enteredUnit: 'HOP' });
  });

  it('uses the saved packaging factor when the line was saved in packaging units', () => {
    const saved = line({ enteredUnit: 'HOP', savedConversion: { productId: 'p1', enteredUnit: 'HOP', factor: '6', isCarton: true } });
    expect(suggestedDraftQuantity(saved, withCarton, '30')).toEqual({ enteredQty: '5', enteredUnit: 'HOP', rounded: false });
  });

  it('R3-2: uses the chosen lot piecesPerCarton over the newest-lot catalogue factor', () => {
    const lotLine = line({ lotId: 'lot-6', selectedLotPiecesPerCarton: '6' });
    expect(suggestedDraftQuantity(lotLine, withCarton, '30')).toEqual({ enteredQty: '5', enteredUnit: 'HOP', rounded: false });
  });

  it('R3-3: stays in the base unit when the chosen lot has no packaging spec', () => {
    const lotLine = line({ lotId: 'lot-x', selectedLotPiecesPerCarton: null });
    expect(suggestedDraftQuantity(lotLine, withCarton, '30')).toEqual({ enteredQty: '30', enteredUnit: 'VIEN', rounded: false });
  });

  it('suggestion of zero gives zero packaging units', () => {
    expect(suggestedDraftQuantity(line(), withCarton, '0')).toEqual({ enteredQty: '0', enteredUnit: 'HOP', rounded: false });
  });

  it('falls back to the base unit when the packaging factor is missing', () => {
    const broken = { baseUnit: 'VIEN', units: [vien, unit('HOP', '', { isCarton: true })] };
    expect(suggestedDraftQuantity(line(), broken, '30')).toEqual({ enteredQty: '30', enteredUnit: 'VIEN', rounded: false });
  });
});

describe('withLotPiecesPerCarton (R3-2)', () => {
  it('fills selectedLotPiecesPerCarton from loaded lot options when unset on server-loaded lines', () => {
    const serverLine = line({ lotId: 'lot-6' });
    const enriched = withLotPiecesPerCarton(serverLine, { piecesPerCarton: 6 });
    expect(enriched.selectedLotPiecesPerCarton).toBe('6');
    expect(suggestedDraftQuantity(enriched, withCarton, '30')).toEqual({ enteredQty: '5', enteredUnit: 'HOP', rounded: false });
  });

  it('marks selectedLotPiecesPerCarton as null when the loaded lot has no packaging spec', () => {
    const serverLine = line({ lotId: 'lot-x' });
    const enriched = withLotPiecesPerCarton(serverLine, { piecesPerCarton: null });
    expect(enriched.selectedLotPiecesPerCarton).toBeNull();
    expect(suggestedDraftQuantity(enriched, withCarton, '30')).toEqual({ enteredQty: '30', enteredUnit: 'VIEN', rounded: false });
  });

  it('keeps an already-selected lot spec instead of overwriting it', () => {
    const userLine = line({ lotId: 'lot-6', selectedLotPiecesPerCarton: '8' });
    expect(withLotPiecesPerCarton(userLine, { piecesPerCarton: 6 })).toBe(userLine);
  });
});

describe('suggestion rounding note (D11, R3-4)', () => {
  const note: SuggestionRoundingNote = {
    suggestedQtyBase: '30',
    enteredQty: '8',
    enteredUnit: 'HOP',
    lotId: 'lot-1',
    warehouseId: 'wh-1',
    productId: 'p1',
  };

  it('formats the note using real UOM catalogue names', () => {
    const unitNames: Record<string, string> = { VIEN: 'Viên', HOP: 'Hộp' };
    expect(formatRoundingNote(note, withCarton, (code) => (code ? unitNames[code] ?? code : ''))).toBe(
      'Gợi ý 30 Viên, đã làm tròn lên 8 Hộp',
    );
  });

  it('stays visible when qty, unit, lot, warehouse and product match, and hides when any changes', () => {
    const appliedLine = line({ enteredQty: '8', enteredUnit: 'HOP', lotId: 'lot-1', reasonNote: 'Ghi chú mới' });
    expect(matchesRoundingNote(note, appliedLine, 'wh-1')).toBe(true);
    expect(matchesRoundingNote(note, { ...appliedLine, enteredQty: '7' }, 'wh-1')).toBe(false);
    expect(matchesRoundingNote(note, { ...appliedLine, enteredUnit: 'VIEN' }, 'wh-1')).toBe(false);
    expect(matchesRoundingNote(note, { ...appliedLine, lotId: 'lot-2' }, 'wh-1')).toBe(false);
    expect(matchesRoundingNote(note, { ...appliedLine, lotId: '' }, 'wh-1')).toBe(false);
    expect(matchesRoundingNote(note, appliedLine, 'wh-2')).toBe(false);
  });
});
