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

export function maxEnteredQty(
  approvedBase: number,
  factor: string | number,
  roundArea = false,
  isCarton = !roundArea,
) {
  const factorAt12 = parseFactorAt12(factor);
  if (factorAt12 === null) return { exact: 0, packaged: 0 };
  const baseScale = DECIMAL_SCALE * DECIMAL_SCALE;
  const approved = parseDecimalToScaled(approvedBase) ?? 0n;
  if (factorAt12 <= 0n || approved <= 0n) return { exact: 0, packaged: 0 };

  if (roundArea) {
    // Matches BE normalizedEnteredQty: round6(approvedBase / factor).
    const num = approved * baseScale;
    const quotient = num / factorAt12;
    const remainder = num % factorAt12;
    const rounded = 2n * remainder >= factorAt12 ? quotient + 1n : quotient;
    const exactVal = Number(formatScaledDecimal(rounded));
    return { exact: exactVal, packaged: exactVal };
  }

  const baseAt18 = approved * baseScale;
  const exactVal = Number(formatScaledDecimal(baseAt18 / factorAt12));
  const packagedVal = isCarton
    ? Number((approved * DECIMAL_SCALE + factorAt12 - 1n) / factorAt12)
    : exactVal;
  return { exact: exactVal, packaged: packagedVal };
}

/**
 * BR-08 group rule shared with the backend (`groupWithinApproved` and `draftItems`): base quantity one PO line may still
 * take on an RR line. `remaining` is the approval minus every other live PO line. `cap` (carton lines) widens it by the
 * largest carton allowance of those lines, since the RR line total may pass the approval by strictly less than one carton.
 * `looseCap` (other units) stays at `remaining`, except that a saved line (`savedQtyBase`) may keep its quantity.
 */
export function rrLineAllowance(
  approvedBase: string | number | null | undefined,
  otherLinks: readonly { linkedQtyBase: string; roundingAllowanceQtyBase?: string }[],
  wholeBaseUnits: boolean,
  savedQtyBase?: string | null,
): { remaining: number; cap: number; looseCap: number } {
  const approved = parseDecimalToScaled(approvedBase ?? 0) ?? 0n;
  const other = otherLinks.reduce((sum, link) => sum + (parseDecimalToScaled(link.linkedQtyBase) ?? 0n), 0n);
  const allowance = otherLinks.reduce((max, link) => {
    const value = parseDecimalToScaled(link.roundingAllowanceQtyBase ?? '0') ?? 0n;
    return value > max ? value : max;
  }, 0n);
  const remaining = approved - other;
  const saved = savedQtyBase == null ? null : parseDecimalToScaled(savedQtyBase);
  let cap = remaining;
  if (allowance > 0n) {
    // Largest quantity strictly below remaining + allowance, in whole base units when the product requires them.
    const ceiling = remaining + allowance;
    const below = wholeBaseUnits ? ((ceiling - 1n) / DECIMAL_SCALE) * DECIMAL_SCALE : ceiling - 1n;
    if (below > cap) cap = below;
  }
  // Same as BE draftItems: a new line may not start once the RR line is covered, and a non-carton line may not
  // borrow another line's carton allowance; a saved line may keep, but not raise, its quantity within the group cap.
  if (saved === null && remaining <= 0n) cap = 0n;
  let looseCap = remaining;
  if (saved !== null) {
    const kept = saved < cap ? saved : cap;
    if (kept > looseCap) looseCap = kept;
  }
  const show = (value: bigint) => Number(formatScaledDecimal(value > 0n ? value : 0n));
  return { remaining: show(remaining), cap: show(cap), looseCap: show(looseCap) };
}

/** Entered-quantity limit under the group rule: this line's own cartons round up the remaining part; other lines' cartons widen the cap. */
export function maxEnteredQtyInGroup(
  allowance: { remaining: number; cap: number; looseCap: number },
  factor: string | number,
  roundArea = false,
  isCarton = !roundArea,
) {
  if (!isCarton) return maxEnteredQty(allowance.looseCap, factor, roundArea, false);
  const capped = maxEnteredQty(allowance.cap, factor, roundArea, false);
  const own = maxEnteredQty(allowance.remaining, factor, false, true).packaged;
  return { exact: capped.exact, packaged: Math.max(own, Math.floor(capped.exact)) };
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

export function exceedsQuantityLimit(qty: bigint, limit: ReturnType<typeof maxEnteredQty>) {
  const exact = parseDecimalToScaled(limit.exact) ?? 0n;
  return qty > exact && (qty % DECIMAL_SCALE !== 0n || qty / DECIMAL_SCALE > BigInt(Math.floor(limit.packaged)));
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

interface PricingQuantity {
  enteredQty: string;
  factor?: string | number;
  roundArea?: boolean;
  priceUnitsPerBase?: string;
}

function pricingQuantityAt18(line: PricingQuantity): bigint | null {
  if (!line.factor || !line.priceUnitsPerBase) return null;
  const qty = orderedBaseQuantity(line.enteredQty, line.factor, Boolean(line.roundArea), 0);
  const base = parseDecimalToScaled(qty?.ordered);
  const priceFactor = parseFactorAt12(line.priceUnitsPerBase);
  return base !== null && priceFactor !== null && priceFactor > 0n ? base * priceFactor : null;
}

function amountAt6(line: PricingQuantity, unitPrice: string): bigint | null {
  const price = parseDecimalToScaled(unitPrice);
  const qty = pricingQuantityAt18(line);
  const scale = DECIMAL_SCALE ** 3n;
  return price === null || qty === null ? null : (price * qty + scale / 2n) / scale;
}

function formatPricingDecimal(value: string): string {
  const [whole, fraction] = value.split('.');
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (fraction ? `,${fraction}` : '');
}

export function formatPricingQuantity(line: PricingQuantity): string | null {
  const qty = pricingQuantityAt18(line);
  if (qty === null) return null;
  const scale = DECIMAL_SCALE ** 3n;
  const fraction = (qty % scale).toString().padStart(18, '0').replace(/0+$/, '');
  return formatPricingDecimal(fraction ? `${qty / scale}.${fraction}` : String(qty / scale));
}

export function formatLineAmount(line: PricingQuantity, unitPrice: string): string | null {
  const amount = amountAt6(line, unitPrice);
  return amount === null ? null : formatPricingDecimal(formatScaledDecimal(amount));
}

export function sumLineAmounts(lines: readonly (PricingQuantity & { unitPurchasePrice: string })[]): string {
  return formatScaledDecimal(lines.reduce((sum, line) => sum + (amountAt6(line, line.unitPurchasePrice) ?? 0n), 0n));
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
