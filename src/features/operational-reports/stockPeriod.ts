export type PeriodMode = 'week' | 'month' | 'year' | 'custom';

export function stockPeriod(mode: PeriodMode, selected: string, from: string, to: string) {
  const valid = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  if (mode === 'custom') return { from: valid(from) ? from : '', to: valid(to) ? to : '' };
  const day = mode === 'year' ? selected + '-01-01' : mode === 'month' ? selected + '-01' : selected;
  if (!valid(day)) return { from: '', to: '' };
  const first = new Date(day + 'T00:00:00Z');
  if (!Number.isFinite(+first)) return { from: '', to: '' };
  if (mode === 'week') first.setUTCDate(first.getUTCDate() - (first.getUTCDay() + 6) % 7);
  const last = new Date(first);
  if (mode === 'week') last.setUTCDate(last.getUTCDate() + 6);
  if (mode === 'month') last.setUTCMonth(last.getUTCMonth() + 1, 0);
  if (mode === 'year') last.setUTCMonth(11, 31);
  return { from: first.toISOString().slice(0, 10), to: last.toISOString().slice(0, 10) };
}
