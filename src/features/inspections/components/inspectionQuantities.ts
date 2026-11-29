import { quantityError } from '@features/return-workflows/quantity';
import type { InspectionContextResponse, InspectionLineItem } from '../api/inspectionsApi';

export type InspectionDraftLine = InspectionLineItem & { quantityTouched?: boolean };

type Ctx = InspectionContextResponse | undefined;
type LineRef = Pick<InspectionLineItem, 'poLineId' | 'lotId' | 'enteredQty' | 'enteredUnit'>;

const poLineOf = (context: Ctx, poLineId: string) => context?.lines?.find(row => row?._id === poLineId);
const productOf = (context: Ctx, productId?: string) => context?.products?.find(row => row.id === productId);

/** The carton unit code of this context (e.g. "Thùng"), or undefined when none is configured. */
export const cartonUnitOf = (context: Ctx, baseUnit: string) => context?.cartonUnits?.find(code => code !== baseUnit);

/** Unit the line is counted in: explicit choice, else the PO line's unit, else the product base unit. */
export function lineUnit(context: Ctx, line: Pick<LineRef, 'poLineId' | 'enteredUnit'>) {
  const poLine = poLineOf(context, line.poLineId);
  return line.enteredUnit || poLine?.enteredUomCodeSnapshot || poLine?.enteredUnit
    || productOf(context, poLine?.productId)?.baseUnit || poLine?.baseUnitSnapshot || '';
}

/** Base units per one `unit` for this line, or undefined when the ratio is not known to the UI. */
export function unitFactor(context: Ctx, line: Pick<LineRef, 'poLineId' | 'lotId'>, unit: string): number | undefined {
  const poLine = poLineOf(context, line.poLineId);
  const baseUnit = productOf(context, poLine?.productId)?.baseUnit ?? poLine?.baseUnitSnapshot;
  if (!unit) return undefined;
  if (unit === baseUnit) return 1;
  if (context?.cartonUnits?.includes(unit)) {
    return context.batches?.find(row => row?.id === line.lotId)?.piecesPerCarton || undefined;
  }
  const poUnit = poLine?.enteredUomCodeSnapshot ?? poLine?.enteredUnit;
  return unit === poUnit ? Number(poLine?.conversionSnapshot) || undefined : undefined;
}

/** Base-unit and m² equivalents of a counted quantity; values are undefined when a ratio is missing. */
export function lineQuantities(context: Ctx, line: LineRef) {
  const poLine = poLineOf(context, line.poLineId);
  const product = productOf(context, poLine?.productId);
  const factor = unitFactor(context, line, lineUnit(context, line));
  const entered = Number(line.enteredQty);
  const base = factor && Number.isFinite(entered) ? entered * factor : undefined;
  const pieceArea = product?.baseUnit === 'M2' ? 1 : Number(product?.lengthMm) * Number(product?.widthMm) / 1e6;
  const baseUnit = product?.baseUnit ?? poLine?.baseUnitSnapshot ?? '';
  // Whole cartons plus loose pieces of the chosen lot, e.g. 435 pieces at 40/carton = 10 cartons + 35 pieces.
  const perCarton = context?.batches?.find(row => row?.id === line.lotId)?.piecesPerCarton;
  const cartonUnit = cartonUnitOf(context, baseUnit);
  const split = base !== undefined && perCarton && cartonUnit
    ? { cartons: Math.floor(base / perCarton + 1e-9), cartonUnit } : undefined;
  const loose = split && base !== undefined && perCarton ? Number((base - split.cartons * perCarton!).toFixed(6)) : 0;
  return {
    base, baseUnit, sqm: base !== undefined && pieceArea > 0 ? base * pieceArea : undefined,
    cartons: split?.cartons ?? 0, loose, cartonUnit: split?.cartonUnit,
  };
}

/** Loose goods must be counted in a non-carton base unit (e.g. Viên), never in cartons. */
export function looseUnitError(
  context: Ctx,
  row: Pick<InspectionLineItem, 'poLineId' | 'lotId' | 'enteredQty' | 'enteredUnit' | 'packagingCondition'>,
): string | undefined {
  if (!context || row.packagingCondition !== 'LOOSE') return undefined;
  const { baseUnit } = lineQuantities(context, row);
  const currentUnit = lineUnit(context, row);
  const baseUnitIsCarton = Boolean(baseUnit && context.cartonUnits?.includes(baseUnit));
  const currentUnitIsCarton = Boolean(currentUnit && context.cartonUnits?.includes(currentUnit));
  if (baseUnitIsCarton) return 'Hàng lẻ cần đơn vị gốc khác đơn vị thùng';
  if ((baseUnit && currentUnit !== baseUnit) || currentUnitIsCarton) {
    return baseUnit ? `Hàng lẻ phải nhập theo đơn vị gốc (${baseUnit})` : 'Hàng lẻ phải nhập theo đơn vị gốc';
  }
  return undefined;
}

export function inspectionQuantityErrors(
  context: InspectionContextResponse,
  lines: InspectionDraftLine[],
  includeUntouched = true,
) {
  const quantities = lines.map(row => lineQuantities(context, row));
  const accepted = new Map<string, number>();
  lines.forEach((row, index) => {
    if (row.ownershipDecision !== 'ACCEPT') return;
    accepted.set(row.poLineId, (accepted.get(row.poLineId) ?? 0) + (quantities[index].base ?? 0));
  });

  const errors: Record<number, string> = {};
  lines.forEach((row, index) => {
    if (!includeUntouched && !row.enteredQty && !row.quantityTouched) return;
    const { cartonUnit, loose } = quantities[index];
    const hasLooseUnitError = Boolean(looseUnitError(context, row));
    const headroom = Number(context.quantities?.find(
      quantity => quantity?.lineId === row.poLineId,
    )?.acceptanceHeadroomQtyBase ?? 0);
    const error = quantityError(row.enteredQty)
      ?? (!hasLooseUnitError && cartonUnit && row.enteredUnit === cartonUnit && !Number.isInteger(Number(row.enteredQty))
        ? 'Số thùng phải là số nguyên, nhập phần lẻ ở dòng riêng' : undefined)
      ?? (row.packagingCondition === 'SEALED' && loose > 0
        ? 'Hàng nguyên thùng phải đủ số viên theo quy cách, phần lẻ ghi dòng riêng là hàng lẻ' : undefined)
      ?? (row.ownershipDecision === 'ACCEPT' && (accepted.get(row.poLineId) ?? 0) > headroom + 1e-9
        ? 'Tổng nhận vượt số lượng đơn mua còn lại' : undefined);
    if (error) errors[index] = error;
  });
  return errors;
}

export const formatQty =(value: number | undefined, digits = 2) =>
  value === undefined ? '—' : value.toLocaleString('vi-VN', { maximumFractionDigits: digits });

export function sumQuantities(context: Ctx, lines: LineRef[]) {
  return lines.reduce((sum, line) => {
    const q = lineQuantities(context, line);
    // Loose pieces of different lots cannot merge into cartons, so cartons and loose pieces are summed separately.
    return {
      base: sum.base + (q.base ?? 0), sqm: sum.sqm + (q.sqm ?? 0), baseUnit: sum.baseUnit || q.baseUnit,
      cartons: sum.cartons + q.cartons, loose: sum.loose + (q.cartonUnit ? q.loose : q.base ?? 0),
      cartonUnit: sum.cartonUnit ?? q.cartonUnit,
    };
  }, { base: 0, sqm: 0, baseUnit: '', cartons: 0, loose: 0, cartonUnit: undefined as string | undefined });
}

/** Outstanding PO quantity per PO line as base-unit lines, so it sums and converts like counted lines. */
export function outstandingLines(context: Ctx): LineRef[] {
  return (context?.lines ?? []).filter(Boolean).flatMap((poLine) => {
    const qty = context?.quantities?.find(row => row?.lineId === poLine._id)?.outstandingQtyBase;
    if (qty == null || !Number.isFinite(Number(qty))) return [];
    const { baseUnit } = lineQuantities(context, { poLineId: poLine._id, lotId: '', enteredQty: '0' });
    return [{ poLineId: poLine._id, lotId: '', enteredQty: String(qty), enteredUnit: baseUnit }];
  });
}

/** Counted minus outstanding, in base units and m²; positive means more than the PO still expects. */
export function quantityVariance(counted: ReturnType<typeof sumQuantities>, due: ReturnType<typeof sumQuantities>) {
  return { base: Number((counted.base - due.base).toFixed(6)), sqm: Number((counted.sqm - due.sqm).toFixed(6)), baseUnit: due.baseUnit };
}

/** "Khớp PO" / "Dư 2 Viên ≈ 0,72 m²" / "Dư 2 Viên" / "Thiếu 0,5 m²" — wording carries the meaning, colour is only a hint. */
export function describeVariance(v: ReturnType<typeof quantityVariance>, withBase = true, withSqm = true) {
  const amount = withBase ? v.base : v.sqm;
  if (Math.abs(amount) < 1e-6) return 'Khớp PO';
  const sqm = `${formatQty(Math.abs(v.sqm))} m²`;
  if (!withBase) return `${amount > 0 ? 'Dư' : 'Thiếu'} ${sqm}`;
  const base = `${formatQty(Math.abs(v.base), 6)} ${v.baseUnit}`;
  return `${amount > 0 ? 'Dư' : 'Thiếu'} ${withSqm ? `${base} ≈ ${sqm}` : base}`;
}

/** "10 Thùng + 35 Viên = 435 Viên, 156,6 m²" */
export function describeQuantities(q: ReturnType<typeof sumQuantities>) {
  const packs = q.cartonUnit ? `${formatQty(q.cartons, 0)} ${q.cartonUnit}${q.loose ? ` + ${formatQty(q.loose)} ${q.baseUnit}` : ''} = ` : '';
  return `${packs}${formatQty(q.base, 0)} ${q.baseUnit}, ${formatQty(q.sqm)} m²`;
}
