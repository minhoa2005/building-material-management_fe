// Exact decimal-string arithmetic: stock quantities are decimal strings and must
// not pass through binary floating point.
const DECIMAL = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/;
const POSITIVE_DECIMAL = /^(?:0|[1-9]\d*)(?:\.\d+)?$/;

export const isDecimal = (value: string) => DECIMAL.test(value);
export const isNonNegativeDecimal = (value: string) => POSITIVE_DECIMAL.test(value);

function scaled(value: string, scale: number): bigint {
  const negative = value.startsWith('-');
  const [whole, fraction = ''] = value.replace('-', '').split('.');
  const magnitude = BigInt(whole + fraction.padEnd(scale, '0'));
  return negative ? -magnitude : magnitude;
}

const scaleOf = (...values: string[]) => Math.max(...values.map(v => v.split('.')[1]?.length ?? 0));

function format(value: bigint, scale: number): string {
  const negative = value < 0n;
  const digits = (negative ? -value : value).toString().padStart(scale + 1, '0');
  const whole = digits.slice(0, digits.length - scale);
  const fraction = digits.slice(digits.length - scale).replace(/0+$/, '');
  const text = fraction ? `${whole}.${fraction}` : whole;
  return negative && text !== '0' ? `-${text}` : text;
}

export function subDecimal(a: string, b: string): string {
  const scale = scaleOf(a, b);
  return format(scaled(a, scale) - scaled(b, scale), scale);
}

export function addDecimal(a: string, b: string): string {
  const scale = scaleOf(a, b);
  return format(scaled(a, scale) + scaled(b, scale), scale);
}

export function compareDecimal(a: string, b: string): -1 | 0 | 1 {
  const scale = scaleOf(a, b);
  const x = scaled(a, scale);
  const y = scaled(b, scale);
  return x === y ? 0 : x < y ? -1 : 1;
}

export const absDecimal = (value: string) => (value.startsWith('-') ? value.slice(1) : value);
export const isZeroDecimal = (value: string) => compareDecimal(value, '0') === 0;
export const isNegativeDecimal = (value: string) => compareDecimal(value, '0') < 0;

export function mulDecimal(a: string, b: string): string {
  const scaleA = scaleOf(a);
  const scaleB = scaleOf(b);
  return format(scaled(a, scaleA) * scaled(b, scaleB), scaleA + scaleB);
}
