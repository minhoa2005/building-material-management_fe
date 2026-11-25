const CURRENCY_LABELS: Record<string, string> = { VND: 'VNĐ' };

/** Visible placeholder shown instead of a guessed currency when neither the record nor the caller supplies one. */
export const MISSING_CURRENCY_LABEL = '(thiếu tiền tệ)';

/**
 * Display label of an ISO 4217 currency code ("VND" -> "VNĐ"); other codes are shown as given.
 * A missing code never defaults to a currency silently: it falls back to `defaultCurrency` when the caller states one
 * explicitly, otherwise to the visible placeholder `(thiếu tiền tệ)`.
 */
export const currencyLabel = (currencyCode?: string | null, defaultCurrency?: string): string => {
  const code = (currencyCode?.trim() || defaultCurrency?.trim())?.toUpperCase();
  return code ? CURRENCY_LABELS[code] ?? code : MISSING_CURRENCY_LABEL;
};

/**
 * Pass as the third argument of `formatCurrency` for entities that are VND-only by design (their screens label every
 * money field "VNĐ" and the record carries no currency code). Do not use it where the API returns a currency code.
 */
export const VND_ONLY = { defaultCurrency: 'VND' } as const;

/**
 * Formats an amount with its currency, e.g. `150.000 VNĐ` or `1.200,5 USD`. The currency is always shown.
 *
 * Pass the record's own `currencyCode`. Without one the result ends in `(thiếu tiền tệ)` so a missing currency is
 * visible and never mistaken for VNĐ. Set `options.defaultCurrency` ("VND") only for entities that are VND-only by
 * design (for example amounts typed into a form that labels the field "VNĐ"); a code on the record still wins.
 */
export function formatCurrency(amount?: number | string | null, currencyCode?: string | null, options?: { defaultCurrency?: string }): string {
  const label = currencyLabel(currencyCode, options?.defaultCurrency);
  if (amount === undefined || amount === null || amount === '') return `0 ${label}`;
  const amountNumber = typeof amount === 'number' ? amount : Number(amount);
  if (Number.isNaN(amountNumber)) return `0 ${label}`;
  return `${amountNumber.toLocaleString('vi-VN', { maximumFractionDigits: 6 })} ${label}`;
}

const DECIMAL_TEXT = /^([+-]?)(\d+)(?:\.(\d+))?$/;

/**
 * Formats an exact decimal-string quantity (no binary floating point) in the `vi-VN` style:
 * thousands separated by dots, decimals by a comma, trailing zeros removed. Returns "—" for a missing value
 * and the input unchanged when it is not a plain decimal.
 */
export function formatDecimal(value?: string | number | null, { signed = false }: { signed?: boolean } = {}): string {
  if (value === undefined || value === null || value === '') return '—';
  // JS numbers may carry binary noise (0.1 + 0.2) or exponent form, so normalise to six decimals before parsing.
  const text = typeof value === 'number' && Number.isFinite(value) ? String(Number(value.toFixed(6))) : String(value).trim();
  const match = DECIMAL_TEXT.exec(text);
  if (!match) return String(value);
  const [, sign, whole, fraction = ''] = match;
  const trimmed = fraction.replace(/0+$/, '');
  const grouped = whole.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const isZero = !/[1-9]/.test(whole + trimmed);
  const prefix = isZero ? '' : sign === '-' ? '-' : signed && sign !== '-' ? '+' : '';
  return `${prefix}${grouped}${trimmed ? `,${trimmed}` : ''}`;
}

/**
 * Formats a quantity together with its unit, e.g. `1.200 Viên`. Every quantity shown to users carries its unit;
 * pass the product's `uomName` (falling back to `uomCode`). A missing unit renders as a visible placeholder
 * instead of a bare number.
 */
export function formatQuantity(value?: string | number | null, unit?: string | null, options?: { signed?: boolean }): string {
  const number = formatDecimal(value, options);
  if (number === '—') return number;
  return `${number} ${unit?.trim() || '(thiếu ĐVT)'}`;
}

export function formatDate(dateInput?: string | number | Date | null, timeZone?: string): string {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    return 'N/A';
  }
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}


/** Formats a decimal string or number in Vietnamese locale without trailing noise. */
export function formatViNumber(val?: string | number | null, maximumFractionDigits = 6): string {
  if (val === undefined || val === null || val === '') return '—';
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return String(val);
  return num.toLocaleString('vi-VN', { maximumFractionDigits });
}

/** Sums decimal string amounts safely up to 6 decimal places without binary float drift. */
export function sumDecimalValues(values: ReadonlyArray<string | number | null | undefined>): string {
  const SCALE = 1_000_000n;
  let total = 0n;
  for (const raw of values) {
    if (raw === undefined || raw === null || raw === '') continue;
    const str = String(raw).trim();
    const match = str.match(/^(-?)(\d+)(?:\.(\d+))?$/);
    if (!match) {
      const n = Number(str);
      if (Number.isFinite(n)) total += BigInt(Math.round(n * 1_000_000));
      continue;
    }
    const sign = match[1] === '-' ? -1n : 1n;
    const whole = BigInt(match[2]) * SCALE;
    const frac = BigInt((match[3] ?? '').slice(0, 6).padEnd(6, '0'));
    total += sign * (whole + frac);
  }
  const negative = total < 0n;
  const abs = negative ? -total : total;
  const whole = abs / SCALE;
  const frac = (abs % SCALE).toString().padStart(6, '0').replace(/0+$/, '');
  return `${negative ? '-' : ''}${whole}${frac ? `.${frac}` : ''}`;
}

/** Groups and sums line quantities by unit label cleanly for table footers. */
export function summarizeQuantitiesByUnit(
  rows: ReadonlyArray<{ qty?: string | number | null; unit?: string | null }>,
  defaultUnit = 'Viên',
): Array<{ unit: string; total: string }> {
  const buckets = new Map<string, Array<string | number | null | undefined>>();
  for (const row of rows) {
    if (row.qty === undefined || row.qty === null || row.qty === '') continue;
    const unit = row.unit?.trim() || defaultUnit;
    const list = buckets.get(unit) ?? [];
    list.push(row.qty);
    buckets.set(unit, list);
  }
  return [...buckets.entries()].map(([unit, list]) => ({
    unit,
    total: sumDecimalValues(list),
  }));
}

/** Today as YYYY-MM-DD in Vietnam time, for date-input bounds. */
export function vnToday(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
}

/**
 * One date-time format for every screen: DD/MM/YYYY HH:mm (UX review 25/11/2026 found four different formats).
 * Returns '—' for an empty or invalid value.
 */
export function formatDateTimeVi(value?: string | number | Date | null): string {
  if (value === undefined || value === null || value === '') return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Date only, DD/MM/YYYY. */
export function formatDayVi(value?: string | number | Date | null): string {
  const text = formatDateTimeVi(value);
  return text === '—' ? text : text.slice(0, 10);
}

/** Area stored in mm²: shown as m² when at least 0,01 m² (e.g. 1 000 000 mm² → "1 m²"), else mm² (25/11/2026). */
export function formatAreaMm2(value?: string | number | null): string {
  const mm2 = Number(value);
  if (value == null || value === '' || !Number.isFinite(mm2) || mm2 <= 0) return '—';
  if (mm2 >= 10_000) return `${(mm2 / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 4 })} m²`;
  return `${mm2.toLocaleString('vi-VN')} mm²`;
}
