const CURRENCY_LABELS: Record<string, string> = { VND: 'VNĐ' };

/** Display label of an ISO 4217 currency code ("VND" -> "VNĐ"); other codes are shown as given. */
export const currencyLabel = (currencyCode?: string | null): string => {
  const code = currencyCode?.trim().toUpperCase();
  return code ? CURRENCY_LABELS[code] ?? code : CURRENCY_LABELS.VND;
};

/**
 * Formats an amount with its currency, e.g. `150.000 VNĐ` or `1.200,5 USD`. The currency is always shown;
 * without a code the store currency (VNĐ) is assumed.
 */
export function formatCurrency(amount?: number | string | null, currencyCode?: string | null): string {
  const label = currencyLabel(currencyCode);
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
  const match = DECIMAL_TEXT.exec(String(value).trim());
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


/** Today as YYYY-MM-DD in Vietnam time, for date-input bounds. */
export function vnToday(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
}
