export const weekdayNames = ['Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy', 'Chủ nhật'];

function calendarDay(date: Date) {
  const year = date.getUTCFullYear();
  return year >= 0 && year <= 9999 ? date.toISOString().slice(0, 10) : '';
}

export function isCalendarDay(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && calendarDay(new Date(value)) === value;
}

export function addDays(day: string, count: number) {
  const date = new Date(day);
  date.setUTCDate(date.getUTCDate() + count);
  return calendarDay(date);
}

export function shiftMonth(month: string, count: number) {
  const date = new Date(month + '-01');
  date.setUTCMonth(date.getUTCMonth() + count);
  return calendarDay(date);
}

export function weekdayIndex(day: string) {
  return (new Date(day).getUTCDay() + 6) % 7;
}

export function monthGrid(month: string) {
  const first = month + '-01';
  const offset = weekdayIndex(first);
  const last = new Date(first);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  const weeks = Math.ceil((offset + last.getUTCDate()) / 7);
  return Array.from({ length: weeks * 7 }, (_, index) => addDays(first, index - offset));
}

export const dayText = (day: string) => day.split('-').reverse().join('/');
