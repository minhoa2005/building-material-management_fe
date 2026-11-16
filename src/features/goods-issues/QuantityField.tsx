import { Input, Typography } from '@shared/ui';

export function convertedQuantity(value: string, factor: string, roundWhole = false): string | undefined {
  if (!/^\d+(\.\d{1,6})?$/.test(value) || !/^\d+(\.\d{1,12})?$/.test(factor)) return undefined;
  const [whole, fraction = ''] = value.split('.'), [factorWhole, factorFraction = ''] = factor.split('.');
  const numerator = BigInt(whole + fraction.padEnd(6, '0')) * BigInt(factorWhole + factorFraction.padEnd(12, '0'));
  if (roundWhole) return String((numerator + 10n ** 18n - 1n) / (10n ** 18n));
  if (numerator % (10n ** 12n) !== 0n) return undefined;
  const base = numerator / (10n ** 12n), decimal = (base % 1000000n).toString().padStart(6, '0').replace(/0+$/, '');
  return `${base / 1000000n}${decimal ? '.' + decimal : ''}`;
}

export function quantityError(value: string, maximum?: string) {
  if (!/^\d+(\.\d{1,6})?$/.test(value) || Number(value) <= 0) return 'Nhập số lượng lớn hơn 0, tối đa 6 số lẻ.';
  if (maximum !== undefined && Number(value) > Number(maximum)) return `Không vượt quá ${maximum}.`;
  return '';
}

export function focusInvalid(errors: Record<string, string>) {
  const first = Object.keys(errors).find(id => errors[id]);
  if (first) {
    const field = document.getElementById(first);
    field?.focus();
    field?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  }
  return !!first;
}

export function QuantityField({ id, label, visibleLabel, value, unit, error, disabled, onChange }: {
  id: string; label: string; visibleLabel?: string; value: string; unit: string; error?: string; disabled: boolean; onChange: (value: string) => void;
}) {
  return <div className="w-48 min-w-40">{visibleLabel && <label htmlFor={id} className="mb-2 block text-sm">{visibleLabel}</label>}<Input id={id} aria-label={label} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined}
    status={error ? 'error' : undefined} disabled={disabled} inputMode="decimal" value={value} suffix={unit} onChange={e => onChange(e.target.value)} />
    {error && <Typography.Text id={`${id}-error`} type="danger" className="mt-1 block whitespace-normal text-left text-sm">{error}</Typography.Text>}
  </div>;
}
