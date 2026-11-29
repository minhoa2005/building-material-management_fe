/**
 * Metric unit conversion for screens (29/11/2026, user decision: show and enter lengths in m, areas in m², volumes in m³).
 * The API keeps millimetre fields (lengthMm, areaMm2, measuredVolumeMm3...), so screens convert on the way in and out.
 * Conversion shifts the decimal point on the digit string, so no value is rounded by floating point.
 */

const DECIMAL = /^(-?)(\d*)(?:[.,](\d*))?$/;

/** Moves the decimal point of a plain decimal string; null when the text is not a number. */
export function shiftDecimal(value: string | number | null | undefined, places: number): string | null {
  if (value == null) return null;
  const text = String(value).trim();
  if (!text) return null;
  const expanded = /e/i.test(text) ? Number(text).toFixed(20) : text;
  const match = DECIMAL.exec(expanded);
  if (!match || (!match[2] && !match[3])) return null;
  const [, sign, whole = '', fraction = ''] = match;
  const digits = whole + fraction;
  const point = whole.length + places;
  const integer = (point <= 0 ? '0' : digits.slice(0, point).padEnd(point, '0')).replace(/^0+(?=\d)/, '');
  const tail = (point < 0 ? '0'.repeat(-point) + digits : digits.slice(point)).replace(/0+$/, '');
  const result = tail ? `${integer}.${tail}` : integer;
  return sign && /[1-9]/.test(result) ? `-${result}` : result;
}

export const mmToM = (value: string | number | null | undefined) => shiftDecimal(value, -3);
export const mToMm = (value: string | number | null | undefined) => shiftDecimal(value, 3);
export const mm2ToM2 = (value: string | number | null | undefined) => shiftDecimal(value, -6);
export const m2ToMm2 = (value: string | number | null | undefined) => shiftDecimal(value, 6);
export const mm3ToM3 = (value: string | number | null | undefined) => shiftDecimal(value, -9);
export const m3ToMm3 = (value: string | number | null | undefined) => shiftDecimal(value, 9);

/** Vietnamese number text (comma decimals) for an exact decimal string, without unit. */
export function formatDecimal(value: string | null | undefined): string {
  if (value == null || value === '') return '—';
  const [whole, fraction] = value.replace(/^-/, '').split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${value.startsWith('-') ? '-' : ''}${grouped}${fraction ? `,${fraction}` : ''}`;
}

/** "0,6 m" from a millimetre value; "—" when missing. */
export const formatMetres = (mm: string | number | null | undefined) => {
  const m = mmToM(mm);
  return m == null ? '—' : `${formatDecimal(m)} m`;
};
/** "0,6 × 0,6 × 0,0095 m" from millimetre values; empty parts are skipped. */
export const formatMetreDimensions = (...mm: (string | number | null | undefined)[]) => {
  const parts = mm.map(mmToM).filter((value): value is string => value != null && value !== '0');
  return parts.length ? `${parts.map(formatDecimal).join(' × ')} m` : '—';
};
export const formatSquareMetres = (mm2: string | number | null | undefined) => {
  const m2 = mm2ToM2(mm2);
  return m2 == null ? '—' : `${formatDecimal(m2)} m²`;
};
export const formatCubicMetres = (mm3: string | number | null | undefined) => {
  const m3 = mm3ToM3(mm3);
  return m3 == null ? '—' : `${formatDecimal(m3)} m³`;
};

/** "600x600" (mm, as stored in nominalSize) → "0,6 × 0,6 m"; other text is returned unchanged. */
export function formatNominalSize(value: string | null | undefined): string {
  const text = value?.trim();
  if (!text) return '—';
  const match = /^([\d.,]+)\s*[x×]\s*([\d.,]+)(?:\s*[x×]\s*([\d.,]+))?\s*(?:mm)?$/i.exec(text);
  return match ? formatMetreDimensions(match[1].replace(',', '.'), match[2].replace(',', '.'), match[3]?.replace(',', '.')) : text;
}

/** Form rule text for a metre field: a positive number with at most `places` decimals (comma or dot). */
export const metreInputPattern = (places: number) => new RegExp(`^\\d+([.,]\\d{1,${places}})?$`);
