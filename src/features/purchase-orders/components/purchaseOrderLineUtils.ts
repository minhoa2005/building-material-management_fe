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

export interface GroupSumResult {
  totalScaled: bigint;
  hasInvalid: boolean;
}

/** Aggregate decimal quantities by group key using exact fixed-point arithmetic. */
export function sumScaledQuantitiesByGroup<T>(
  items: readonly T[],
  getGroupKey: (item: T) => string,
  getQty: (item: T) => string,
): Map<string, GroupSumResult> {
  const map = new Map<string, GroupSumResult>();
  for (const item of items) {
    const key = getGroupKey(item);
    const current = map.get(key) ?? { totalScaled: 0n, hasInvalid: false };
    const scaled = parseDecimalToScaled(getQty(item));
    if (scaled === null || scaled <= 0n) {
      current.hasInvalid = true;
    } else {
      current.totalScaled += scaled;
    }
    map.set(key, current);
  }
  return map;
}

/** Required unit purchase price: non-negative, up to 6 decimals (BE decimalStringSchema). */
export function validateUnitPrice(raw: string): string | undefined {
  return parseDecimalToScaled(raw) === null
    ? 'Nhập đơn giá từ 0 trở lên, tối đa 6 chữ số thập phân'
    : undefined;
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
