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

const SCALE_6 = 1_000_000n;
const SCALE_12 = 1_000_000_000_000n;

function divRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  const quotient = numerator / denominator;
  const remainder = numerator % denominator;
  return 2n * remainder >= denominator ? quotient + 1n : quotient;
}

function parseFactorAt12(factor: string | number | null | undefined): bigint | null {
  if (factor === null || factor === undefined) return null;
  const raw = String(factor).trim();
  if (!raw) return null;
  const decimal = /e/i.test(raw) ? Number(raw).toFixed(12) : raw;
  const match = /^(\d+)(?:\.(\d{1,12}))?$/.exec(decimal);
  if (!match) return null;
  const [, whole, fraction = ''] = match;
  return BigInt(whole) * SCALE_12 + BigInt(fraction.padEnd(12, '0'));
}

function parseQtyAt6(raw: string | number | null | undefined): bigint | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0) return null;
    return parseQtyAt6(raw.toFixed(6));
  }
  const cleaned = raw.trim().replace(/,/g, '.');
  const match = /^(?:[1-9]\d*|0)(?:\.(\d{1,6}))?$/.exec(cleaned);
  if (!match) return null;
  const [whole, fraction = ''] = cleaned.split('.');
  return BigInt(whole) * SCALE_6 + BigInt(fraction.padEnd(6, '0'));
}

export function formatScaled6(scaled: bigint): string {
  const sign = scaled < 0n ? '-' : '';
  const abs = scaled < 0n ? -scaled : scaled;
  const intPart = abs / SCALE_6;
  const fracPart = abs % SCALE_6;
  if (fracPart === 0n) return `${sign}${intPart}`;
  const trimmedFrac = fracPart.toString().padStart(6, '0').replace(/0+$/, '');
  return `${sign}${intPart}.${trimmedFrac}`;
}

export function formatViQty(
  value: string | number | null | undefined,
  maxFractionDigits = 6,
): string {
  if (value === null || value === undefined || value === '') return '—';
  const num = typeof value === 'number' ? value : Number(String(value).replace(/,/g, '.'));
  if (!Number.isFinite(num)) return String(value);
  return num.toLocaleString('vi-VN', { maximumFractionDigits: maxFractionDigits });
}

function isUnitBase(unit?: UnitDescriptor | null): boolean {
  if (!unit) return false;
  if (unit.isBase !== undefined) return unit.isBase;
  return !unit.isCarton && unit.areaMm2 == null && Number(unit.basePerUnit ?? 1) === 1;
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
    return {
      enteredQty: cleaned,
      qtyBase: '0',
      error: unit?.isCarton
        ? 'Số thùng phải là số nguyên'
        : 'Số lượng theo đơn vị gốc phải là số nguyên',
    };
  }

  if (!/^(?:[1-9]\d*|0)(?:\.\d{1,6})?$/.test(cleaned)) {
    return { enteredQty: cleaned, qtyBase: '0', error: 'Nhập số dương, tối đa 6 số lẻ.' };
  }

  const qtyAt6 = parseQtyAt6(cleaned);
  if (qtyAt6 === null || qtyAt6 <= 0n) {
    return { enteredQty: cleaned, qtyBase: '0', error: 'Số lượng phải lớn hơn 0.' };
  }

  const factorAt12 = parseFactorAt12(unit?.basePerUnit ?? '1');
  if (factorAt12 === null || factorAt12 <= 0n) {
    return { enteredQty: cleaned, qtyBase: '0', error: 'Thiếu hệ số quy đổi.' };
  }

  if (roundsAreaUnit(unit, wholeBaseUnits)) {
    const rawBaseAt6 = divRoundHalfUp(qtyAt6 * factorAt12, SCALE_12);
    const baseInt = (rawBaseAt6 + SCALE_6 - 1n) / SCALE_6;
    const baseAt6 = baseInt * SCALE_6;
    const normalizedAt6 = divRoundHalfUp(baseAt6 * SCALE_12, factorAt12);

    // Verify reverse conversion matches BE normalizedEnteredQty invariant.
    const recheckRawAt6 = divRoundHalfUp(normalizedAt6 * factorAt12, SCALE_12);
    const recheckBaseInt = (recheckRawAt6 + SCALE_6 - 1n) / SCALE_6;
    if (recheckBaseInt !== baseInt) {
      return {
        enteredQty: formatScaled6(normalizedAt6),
        qtyBase: baseInt.toString(),
        error: 'Số lượng diện tích không thể biểu diễn chính xác lượng gốc với 6 chữ số thập phân',
      };
    }

    return {
      enteredQty: formatScaled6(normalizedAt6),
      qtyBase: baseInt.toString(),
    };
  }

  const prodAt18 = qtyAt6 * factorAt12;
  const baseAt6 = divRoundHalfUp(prodAt18, SCALE_12);
  if (wholeBaseUnits !== false && baseAt6 % SCALE_6 !== 0n) {
    return {
      enteredQty: formatScaled6(qtyAt6),
      qtyBase: formatScaled6(baseAt6),
      error: 'Lượng quy đổi phải là số nguyên đơn vị gốc.',
    };
  }
  if (wholeBaseUnits === false && prodAt18 % SCALE_12 !== 0n) {
    return {
      enteredQty: formatScaled6(qtyAt6),
      qtyBase: formatScaled6(baseAt6),
      error: 'Lượng duyệt theo đơn vị cơ bản vượt 6 số lẻ; hãy điều chỉnh lượng nhập.',
    };
  }

  return {
    enteredQty: formatScaled6(qtyAt6),
    qtyBase: formatScaled6(baseAt6),
  };
}

/** Converts a base quantity back to the target unit at six decimal places. */
export function baseToUnitQty(
  qtyBase: string | number | null | undefined,
  unit?: UnitDescriptor | null,
  _wholeBaseUnits = true,
  rounding: 'nearest' | 'down' = 'nearest',
): string {
  const baseAt6 = parseQtyAt6(qtyBase);
  if (baseAt6 === null) return '';
  if (baseAt6 === 0n) return '0';
  const factorAt12 = parseFactorAt12(unit?.basePerUnit ?? '1');
  if (factorAt12 === null || factorAt12 <= 0n) return formatScaled6(baseAt6);
  if (factorAt12 === SCALE_12) return formatScaled6(baseAt6);
  const numerator = baseAt6 * SCALE_12;
  const convertedAt6 = rounding === 'down' ? numerator / factorAt12 : divRoundHalfUp(numerator, factorAt12);
  return formatScaled6(convertedAt6);
}

/**
 * Formats a breakdown line from a base quantity, e.g.
 * "14 Thùng + 2 Viên, 58 Viên, 20,88 m²".
 */
export function quantityBreakdown(
  qtyBase: string | number | null | undefined,
  units: readonly UnitDescriptor[] = [],
  perCarton?: number | string | null,
  wholeBaseUnits = true,
): string | null {
  const baseNum =
    typeof qtyBase === 'number'
      ? qtyBase
      : Number(String(qtyBase ?? '').trim().replace(/,/g, '.'));
  if (!(baseNum > 0) || !Number.isFinite(baseNum)) return null;

  const baseUnit =
    units.find((u) => isUnitBase(u)) ??
    units.find((u) => !u.isCarton && u.areaMm2 == null && Number(u.basePerUnit ?? 1) === 1) ??
    units[0];
  const baseLabel = baseUnit?.name || baseUnit?.code || 'Viên';

  const cartonUnit = units.find((u) => u.isCarton);
  let cartonFactor = 0;
  if (perCarton === null) {
    cartonFactor = 0;
  } else if (perCarton !== undefined && Number(perCarton) > 0) {
    cartonFactor = Number(perCarton);
  } else if (cartonUnit && Number(cartonUnit.basePerUnit) > 0) {
    cartonFactor = Number(cartonUnit.basePerUnit);
  }
  const cartonLabel = cartonUnit?.name || cartonUnit?.code || 'Thùng';

  const segments: string[] = [];

  if (cartonFactor > 0) {
    const cartons = Math.floor(baseNum / cartonFactor + 1e-9);
    const loose = Number((baseNum - cartons * cartonFactor).toFixed(6));
    if (cartons > 0) {
      segments.push(
        loose > 0
          ? `${formatViQty(cartons)} ${cartonLabel} + ${formatViQty(loose)} ${baseLabel}`
          : `${formatViQty(cartons)} ${cartonLabel}`,
      );
    }
  }

  segments.push(`${formatViQty(baseNum)} ${baseLabel}`);

  for (const u of units) {
    if (u === baseUnit || u.isCarton || (baseUnit?.code && u.code === baseUnit.code)) continue;
    if (!(Number(u.basePerUnit) > 0)) continue;
    const uQty = baseToUnitQty(qtyBase, u, wholeBaseUnits);
    const uLabel = u.name || u.code || '';
    if (uQty && Number(uQty) > 0) {
      segments.push(`${formatViQty(uQty)} ${uLabel}`.trim());
    }
  }

  return segments.length > 0 ? segments.join(', ') : null;
}
