/** Strips HTML tags out of a legacy field before it is rendered as text. */
export function stripHtml(html?: string | null): string {
  if (!html) return '';
  return html.replace(/<[^>]*>?/gm, '').trim();
}

/**
 * Oracle sends dates as `yyyymmdd` and uses `30000101` as its "no date" sentinel.
 * Moved here (from car-claims/contact) so contracts can reuse it without a
 * cross-feature import.
 */
export function formatOracleDate(value: unknown): string {
  const raw = stripHtml(value == null ? '' : String(value));
  if (!raw || raw === '0' || raw === '30000101' || raw === '01/01/3000') return '';
  return /^\d{8}$/.test(raw) ? `${raw.slice(6, 8)}/${raw.slice(4, 6)}/${raw.slice(0, 4)}` : raw;
}

/** Formats an amount as Vietnamese currency. */
export function formatCurrency(amount?: number | string | null): string {
  if (amount === undefined || amount === null || amount === '') return '0 đ';
  const amountNumber = typeof amount === 'number' ? amount : Number(amount);
  if (Number.isNaN(amountNumber)) return '0 đ';
  return `${amountNumber.toLocaleString('vi-VN')} đ`;
}

export function formatDate(dateInput?: string | number | Date | null): string {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    return 'N/A';
  }
  return new Intl.DateTimeFormat('vi-VN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

