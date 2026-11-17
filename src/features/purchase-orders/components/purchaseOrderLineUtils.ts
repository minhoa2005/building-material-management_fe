export const MAX_LINE_NOTE_LENGTH = 2000;

const DECIMAL_SCALE_DIGITS = 6;
const DECIMAL_SCALE = 1_000_000n;
const DECIMAL_PATTERN = /^\d+(?:\.\d{1,6})?$/;

/** Parse a non-negative decimal string (up to 6 decimal places) into fixed-point BigInt. */
export function parseDecimalToScaled(raw: string | number | null | undefined): bigint | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0) return null;
    return parseDecimalToScaled(raw.toFixed(DECIMAL_SCALE_DIGITS));
  }
  const trimmed = raw.trim();
  if (!DECIMAL_PATTERN.test(trimmed)) return null;
  const [intPart, fracPart = ''] = trimmed.split('.');
  const paddedFrac = fracPart.padEnd(DECIMAL_SCALE_DIGITS, '0');
  return BigInt(intPart) * DECIMAL_SCALE + BigInt(paddedFrac);
}

/** Format fixed-point BigInt back to a trimmed decimal string (e.g. "400", "12.5"). */
export function formatScaledDecimal(scaled: bigint): string {
  const sign = scaled < 0n ? '-' : '';
  const abs = scaled < 0n ? -scaled : scaled;
  const intPart = abs / DECIMAL_SCALE;
  const fracPart = abs % DECIMAL_SCALE;
  if (fracPart === 0n) return `${sign}${intPart}`;
  const trimmedFrac = fracPart.toString().padStart(DECIMAL_SCALE_DIGITS, '0').replace(/0+$/, '');
  return `${sign}${intPart}.${trimmedFrac}`;
}

/** Factor as fixed-point with 12 decimals; Decimal128 may serialize tiny factors in exponential notation. */
function parseFactorAt12(factor: string | number): bigint | null {
  const rawFactor = String(factor);
  const decimal = /e/i.test(rawFactor) ? Number(rawFactor).toFixed(12) : rawFactor;
  const match = /^(\d+)(?:\.(\d{1,12}))?$/.exec(decimal);
  if (!match) return null;
  const [, whole, fraction = ''] = match;
  return BigInt(whole) * DECIMAL_SCALE * DECIMAL_SCALE + BigInt(fraction.padEnd(12, '0'));
}

export function maxEnteredQty(approvedBase: number, factor: string | number, roundArea = false) {
  const factorAt12 = parseFactorAt12(factor);
  if (factorAt12 === null) return { exact: 0, packaged: 0 };
  const baseScale = DECIMAL_SCALE * DECIMAL_SCALE;
  const approved = parseDecimalToScaled(approvedBase) ?? 0n;
  if (factorAt12 <= 0n || approved <= 0n) return { exact: 0, packaged: 0 };

  // Area quantities round half up to six decimals before rounding up to whole pieces.
  const baseAt18 = approved * baseScale;
  const exactBase = roundArea ? baseAt18 + baseScale / 2n - 1n : baseAt18;
  return {
    exact: Number(formatScaledDecimal(exactBase / factorAt12)),
    packaged: Number((approved * DECIMAL_SCALE + factorAt12 - 1n) / factorAt12),
  };
}

/**
 * Base units (pieces) an ordered amount turns into, and how far that is over what is still approved.
 * Mirrors the server: round base quantity up to six decimals, then up to whole pieces for area units.
 */
export function orderedBaseQuantity(
  enteredQty: string,
  factor: string | number,
  roundArea: boolean,
  remainingBase: number,
): { ordered: string; over: string } | null {
  const qty = parseDecimalToScaled(enteredQty);
  const factorAt12 = parseFactorAt12(factor);
  if (qty === null || qty <= 0n || factorAt12 === null) return null;
  const unit12 = DECIMAL_SCALE * DECIMAL_SCALE;
  let ordered = (qty * factorAt12 + unit12 / 2n) / unit12;
  if (roundArea) ordered = ((ordered + DECIMAL_SCALE - 1n) / DECIMAL_SCALE) * DECIMAL_SCALE;
  const approved = parseDecimalToScaled(remainingBase) ?? 0n;
  return {
    ordered: formatScaledDecimal(ordered),
    over: formatScaledDecimal(ordered > approved ? ordered - approved : 0n),
  };
}

/** One-line note: pieces the order turns into, and the overrun caused by rounding up. */
export function orderedBaseNote(
  enteredQty: string,
  factor: string | number,
  roundArea: boolean,
  remainingBase: number,
  baseUnitName: string,
): string | null {
  const result = orderedBaseQuantity(enteredQty, factor, roundArea, remainingBase);
  if (!result) return null;
  const show = (value: string) => Number(value).toLocaleString('vi-VN', { maximumFractionDigits: 6 });
  return `= ${show(result.ordered)} ${baseUnitName}`;
}

/** Ordering in the RR's own unit never exceeds what the approver entered (mirrors BE withinApproved). */
export function capToApprovedEntered(limit: ReturnType<typeof maxEnteredQty>, approvedEntered: number | string | null | undefined) {
  const cap = approvedEntered == null ? NaN : Number(approvedEntered);
  if (!Number.isFinite(cap)) return limit;
  return { exact: Math.min(limit.exact, cap), packaged: Math.min(limit.packaged, Math.floor(cap)) };
}

export function exceedsQuantityLimit(qty: bigint, limit: ReturnType<typeof maxEnteredQty>) {
  const exact = parseDecimalToScaled(limit.exact) ?? 0n;
  return qty > exact && (qty % DECIMAL_SCALE !== 0n || qty / DECIMAL_SCALE > BigInt(limit.packaged));
}

export function quantityLimitText({ exact, packaged }: ReturnType<typeof maxEnteredQty>, unit: string) {
  const limit = packaged > exact ? packaged : exact;
  return `Tối đa ${limit} ${unit}`;
}

/** Required unit purchase price: non-negative, up to 6 decimals (BE decimalStringSchema). */
export function validateUnitPrice(raw: string): string | undefined {
  return parseDecimalToScaled(raw) === null
    ? 'Nhập đơn giá từ 0 trở lên, tối đa 6 chữ số thập phân'
    : undefined;
}

/** Format unit label for display; shows code instead of "Mét vuông". */
export function formatUomLabel(
  uom?: { code?: string | null; name?: string | null } | null,
  fallback = '',
): string {
  const name = uom?.name?.trim() || '';
  const code = uom?.code?.trim() || '';
  if (/^mét\s*vuông$/i.test(name)) {
    return code || 'M2';
  }
  return name || code || fallback;
}

/** Line subtotal (price × entered quantity) formatted in vi-VN locale; null when incomplete or invalid. */
export function formatLineAmount(enteredQty: string, unitPurchasePrice: string): string | null {
  if (!enteredQty.trim() || !unitPurchasePrice.trim()) return null;
  const qty = parseDecimalToScaled(enteredQty);
  const price = parseDecimalToScaled(unitPurchasePrice);
  if (qty === null || qty <= 0n || price === null) return null;
  const amountScaled = (price * qty + DECIMAL_SCALE / 2n) / DECIMAL_SCALE;
  return Number(formatScaledDecimal(amountScaled)).toLocaleString('vi-VN', { maximumFractionDigits: 6 });
}

/** Order total (price × entered quantity), exact; invalid rows count as 0. */
export function sumLineAmounts(lines: readonly { unitPurchasePrice: string; enteredQty: string }[]): string {
  let total = 0n;
  for (const line of lines) {
    const price = parseDecimalToScaled(line.unitPurchasePrice);
    const qty = parseDecimalToScaled(line.enteredQty);
    if (price !== null && qty !== null) total += price * qty;
  }
  // price × qty is at scale 12; round half-up back to scale 6 for display.
  return formatScaledDecimal((total + DECIMAL_SCALE / 2n) / DECIMAL_SCALE);
}

/** Validate an optional line note against BE's trimmed 2000-character maximum. */
export function validateLineNote(note: string | undefined | null): string | undefined {
  if (!note) return undefined;
  const trimmed = note.trim();
  if (trimmed.length > MAX_LINE_NOTE_LENGTH) {
    return `Ghi chú tối đa ${MAX_LINE_NOTE_LENGTH} ký tự`;
  }
  return undefined;
}
