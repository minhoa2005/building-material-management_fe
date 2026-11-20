/** Formats an amount as Vietnamese currency. */
export function formatCurrency(amount?: number | string | null): string {
  if (amount === undefined || amount === null || amount === '') return '0 VNĐ';
  const amountNumber = typeof amount === 'number' ? amount : Number(amount);
  if (Number.isNaN(amountNumber)) return '0 VNĐ';
  return `${amountNumber.toLocaleString('vi-VN', { maximumFractionDigits: 6 })} VNĐ`;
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
