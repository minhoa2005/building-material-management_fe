import Decimal from 'decimal.js';

export const ExactDecimal = Decimal.clone({ precision: 80, rounding: Decimal.ROUND_HALF_UP });

type DecimalInput = string | number | Decimal | null | undefined;

// Accept plain decimals and Decimal128's scientific notation, but not other numeric syntaxes.
export function parseExactDecimal(value: DecimalInput): Decimal | undefined {
  if (Decimal.isDecimal(value)) return value.isFinite() ? value : undefined;
  if (value == null) return undefined;
  const text = String(value).trim();
  if (!/^[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(text)) return undefined;
  const result = new ExactDecimal(text);
  return result.isFinite() && result.e >= -6176 && result.e <= 6144 ? result : undefined;
}

export const exactOrZero = (value: DecimalInput) => parseExactDecimal(value) ?? new ExactDecimal(0);
