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


/** Today as YYYY-MM-DD in Vietnam time, for date-input bounds. */
export function vnToday(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
}
