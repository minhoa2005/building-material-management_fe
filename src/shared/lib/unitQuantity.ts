import { ExactDecimal, parseExactDecimal } from './exactDecimal';
import { formatDecimal } from './format';

export interface UnitDescriptor {
  id?: string;
  code?: string | null;
  name?: string | null;
  basePerUnit?: string | number | null;
  isCarton?: boolean | null;
  areaMm2?: string | number | null;
  isBase?: boolean;
}

export interface NormalizeQuantityResult {
  enteredQty: string;
  qtyBase: string;
  error?: string;
}

export const DOCUMENT_DECIMAL_LIMIT = '100000000000000';

export function isSavedCarton(
  code: string, baseUnit: string | null | undefined, basePerUnit: string,
  packaging?: { packageUnit?: string | null; baseUnitsPerPackage?: string | number | null } | null,
  catalogueCarton?: boolean | null,
): boolean {
  if (!code) return false;
  if (catalogueCarton) return true;
  if (code === baseUnit || code !== packaging?.packageUnit) return false;
  const factor = parseExactDecimal(basePerUnit);
  const size = parseExactDecimal(packaging.baseUnitsPerPackage);
  return Boolean(factor?.gt(0) && size && factor.eq(size));
}

export function isDocumentDecimal(value: ExactDecimalValue): boolean {
  return value.gte(0) && value.lt(DOCUMENT_DECIMAL_LIMIT) && value.decimalPlaces() <= 6;
}

type ExactDecimalValue = InstanceType<typeof ExactDecimal>;

export function readDocumentDecimal(
  raw: string | number | null | undefined,
  { allowZero = false, optional = false, whole = false } = {},
) {
  const text = String(raw ?? '').trim();
  if (!text) return optional ? {} : { error: 'Nhập số lượng.' };
  if (!/^\d+(?:[.,]\d+)?$/.test(text)) {
    return { error: 'Nhập số dương, tối đa 6 số lẻ.' };
  }
  const value = new ExactDecimal(text.replace(',', '.'));
  if (!isDocumentDecimal(value)) {
    return { error: 'Nhập số nhỏ hơn 100000000000000, tối đa 6 số lẻ.' };
  }
  if (!allowZero && !value.gt(0)) return { error: 'Số lượng phải lớn hơn 0.' };
  if (whole && !value.isInteger()) return { error: 'Số lượng theo đơn vị gốc phải là số nguyên' };
  return { value };
}

function quantity(value: string | number | null | undefined) {
  if (typeof value === 'number') return parseExactDecimal(value)?.toDecimalPlaces(6);
  const text = value?.trim().replace(/,/g, '.');
  return text && /^(?:[1-9]\d*|0)(?:\.\d{1,6})?$/.test(text) ? parseExactDecimal(text) : undefined;
}

function factor(value: UnitDescriptor['basePerUnit']) {
  const parsed = parseExactDecimal(value);
  return parsed?.gt(0) && parsed.decimalPlaces() <= 12 ? parsed : undefined;
}

export const formatScaled6 = (scaled: bigint) => new ExactDecimal(scaled.toString()).div(1_000_000).toFixed();

export function formatViQty(
  value: string | number | null | undefined,
  maxFractionDigits = 6,
): string {
  if (value === null || value === undefined || value === '') return '—';
  const parsed = parseExactDecimal(String(value).replace(/,/g, '.'));
  return parsed ? formatDecimal(parsed.toDecimalPlaces(maxFractionDigits).toFixed()) : String(value);
}

function isUnitBase(unit?: UnitDescriptor | null): boolean {
  if (!unit) return false;
  if (unit.isBase !== undefined) return unit.isBase;
  return !unit.isCarton && unit.areaMm2 == null && parseExactDecimal(unit.basePerUnit ?? 1)?.eq(1) === true;
}

export function isWholeUnit(unit?: UnitDescriptor | null, wholeBaseUnits = true): boolean {
  const isBase = isUnitBase(unit);
  return Boolean(unit?.isCarton || (isBase && wholeBaseUnits !== false));
}

export function roundsAreaUnit(unit?: UnitDescriptor | null, wholeBaseUnits = true): boolean {
  const isBase = isUnitBase(unit);
  return Boolean(unit?.areaMm2 != null && !isBase && wholeBaseUnits !== false);
}

/**
 * Normalizes an entered quantity according to piece-based rounding rules:
 * - Whole units (carton, or base unit when wholeBaseUnits is true) reject fractional input.
 * - Area units round up to whole base pieces (ceil(round6(qty * factor))) and overwrite
 *   enteredQty = round6(qtyBase / factor), verifying reverse conversion.
 */
export function normalizeQuantity(
  rawQty: string | number | null | undefined,
  unit?: UnitDescriptor | null,
  wholeBaseUnits = true,
  { legacy = false, cartonUnit }: { legacy?: boolean; cartonUnit?: string } = {},
): NormalizeQuantityResult {
  const cleaned = String(rawQty ?? '').trim().replace(/,/g, '.');
  if (!cleaned) {
    return { enteredQty: '', qtyBase: '0', error: 'Nhập số lượng.' };
  }

  if (
    /^\d+\.\d+$/.test(cleaned) &&
    !/^\d+\.0+$/.test(cleaned) &&
    isWholeUnit(unit, wholeBaseUnits)
  ) {
    const cartonLabel = cartonUnit?.trim() || (unit?.isCarton ? unit.name?.trim() : undefined);
    return {
      enteredQty: cleaned,
      qtyBase: '0',
      error: unit?.isCarton
        ? cartonLabel
          ? `Số ${cartonLabel.toLocaleLowerCase('vi-VN')} phải là số nguyên`
          : 'Số lượng đóng gói phải là số nguyên'
        : 'Số lượng theo đơn vị gốc phải là số nguyên',
    };
  }

  if (legacy && !/^(?:[1-9]\d*|0)(?:\.\d{1,6})?$/.test(cleaned)) {
    return { enteredQty: cleaned, qtyBase: '0', error: 'Nhập số dương, tối đa 6 số lẻ.' };
  }

  const parsed = legacy ? { value: quantity(cleaned), error: undefined } : readDocumentDecimal(rawQty);
  if (parsed.error) return { enteredQty: cleaned, qtyBase: '0', error: parsed.error };
  const entered = parsed.value;
  if (!entered?.gt(0)) {
    return { enteredQty: cleaned, qtyBase: '0', error: 'Số lượng phải lớn hơn 0.' };
  }

  const ratio = factor(unit?.basePerUnit ?? '1');
  if (!ratio) {
    return { enteredQty: cleaned, qtyBase: '0', error: 'Thiếu hệ số quy đổi.' };
  }

  const product = entered.mul(ratio);
  if (roundsAreaUnit(unit, wholeBaseUnits)) {
    const base = product.toDecimalPlaces(6).ceil();
    const normalized = base.div(ratio).toDecimalPlaces(6);
    const result = { enteredQty: normalized.toFixed(), qtyBase: base.toFixed() };
    if (!legacy && (!isDocumentDecimal(base) || !isDocumentDecimal(normalized))) {
      return { ...result, error: 'Lượng sau quy đổi phải nhỏ hơn 100000000000000.' };
    }
    if (!normalized.mul(ratio).toDecimalPlaces(6).ceil().eq(base)) {
      return {
        ...result,
        error: 'Số lượng diện tích không thể biểu diễn chính xác lượng gốc với 6 chữ số thập phân',
      };
    }
    return result;
  }

  const result = { enteredQty: entered.toFixed(), qtyBase: product.toDecimalPlaces(6).toFixed() };
  if (!legacy && product.gte(DOCUMENT_DECIMAL_LIMIT)) {
    return { ...result, error: 'Lượng sau quy đổi phải nhỏ hơn 100000000000000.' };
  }
  if (wholeBaseUnits && !product.isInteger()) {
    return { ...result, error: 'Lượng quy đổi phải là số nguyên đơn vị gốc.' };
  }
  if (!wholeBaseUnits && product.decimalPlaces() > 6) {
    return { ...result, error: 'Lượng duyệt theo đơn vị cơ bản vượt 6 số lẻ; hãy điều chỉnh lượng nhập.' };
  }
  return result;
}

/** Converts a base quantity back to the target unit at six decimal places. */
export function baseToUnitQty(
  qtyBase: string | number | null | undefined,
  unit?: UnitDescriptor | null,
  _wholeBaseUnits = true,
  rounding: 'nearest' | 'down' = 'nearest',
): string {
  const base = parseExactDecimal(typeof qtyBase === 'string' ? qtyBase.replace(/,/g, '.') : qtyBase);
  if (!base || base.lt(0)) return '';
  const ratio = factor(unit?.basePerUnit ?? '1');
  const mode = rounding === 'down' ? ExactDecimal.ROUND_DOWN : ExactDecimal.ROUND_HALF_UP;
  return ratio ? base.div(ratio).toDecimalPlaces(6, mode).toFixed() : base.toFixed();
}

/**
 * QĐ-02 conversion hint for a base quantity: "14 Hộp + 2 Viên = 58 Viên", "14 Hộp = 56 Viên" or "2 Viên";
 * never m² or other units. Same shape as the inspection totals (describeQuantities).
 * `perCarton` (the lot's carton size) wins over the carton unit's factor; `null` means no carton size.
 */
export function quantityBreakdown(
  qtyBase: string | number | null | undefined,
  units: readonly UnitDescriptor[] = [],
  perCarton?: number | string | null,
  options?: { baseUnit?: string; cartonUnit?: string },
): string | null {
  const base = parseExactDecimal(String(qtyBase ?? '').replace(/,/g, '.'));
  if (!base?.gt(0)) return null;

  const baseUnit = units.find(isUnitBase) ?? units.find(
    (u) => !u.isCarton && u.areaMm2 == null && parseExactDecimal(u.basePerUnit ?? 1)?.eq(1),
  ) ?? units[0];
  const baseLabel = options?.baseUnit?.trim() || baseUnit?.name?.trim() || baseUnit?.code?.trim() || '';
  const cartonUnit = units.find((u) => u.isCarton);
  const cartonFactor = perCarton === null ? undefined : factor(perCarton) ?? factor(cartonUnit?.basePerUnit);
  const cartonLabel = options?.cartonUnit?.trim() || cartonUnit?.name?.trim() || cartonUnit?.code?.trim() || '';

  const hasCarton = Boolean(cartonFactor && cartonLabel);
  const cartons = hasCarton ? base.divToInt(cartonFactor!) : new ExactDecimal(0);
  const loose = hasCarton ? base.mod(cartonFactor!) : base;
  const segments: string[] = [];
  if (cartons.gt(0)) segments.push(`${formatViQty(cartons.toFixed())} ${cartonLabel}`);
  if (loose.gt(0)) segments.push(baseLabel ? `${formatViQty(loose.toFixed())} ${baseLabel}` : formatViQty(loose.toFixed()));
  const packs = segments.join(' + ');
  const baseFormatted = baseLabel ? `${formatViQty(base.toFixed())} ${baseLabel}` : formatViQty(base.toFixed());
  return cartons.gt(0) ? `${packs} = ${baseFormatted}` : packs;
}
