import { usePackagingUnit } from '../hooks/usePackagingUnit';
import { formatDecimal } from '../lib/format';
import { packagingLabel } from '../lib/packagingLabel';
import { useEffect, useRef, useState } from 'react';
import { ExactDecimal } from '../lib/exactDecimal';
import { isDocumentDecimal, readDocumentDecimal } from '../lib/unitQuantity';
import { Input } from '../ui/Input';

// Quantities use the API's six-decimal contract; BigInt keeps the maths exact (no float rounding).
const SCALE = 1_000_000n;

function toUnits(value: string): bigint | undefined {
  if (!/^(0|[1-9]\d*)(\.\d{1,6})?$/.test(value)) return undefined;
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole) * SCALE + BigInt(fraction.padEnd(6, '0'));
}

function fromUnits(units: bigint): string {
  const fraction = (units % SCALE).toString().padStart(6, '0').replace(/0+$/, '');
  return `${units / SCALE}${fraction ? `.${fraction}` : ''}`;
}

const cartonSize = (perCarton?: number | string) => toUnits(String(perCarton ?? ''));

/** Split a base-unit quantity into whole cartons and loose base units, e.g. 435 at 40/carton -> 10 + 35. */
export function splitCartons(qtyBase: string, perCarton?: number | string): { cartons: string; loose: string } {
  const quantity = toUnits(qtyBase), size = cartonSize(perCarton);
  if (quantity === undefined || !size || size <= 0n) return { cartons: '', loose: qtyBase };
  return { cartons: String(quantity / size), loose: fromUnits(quantity % size) };
}

/** Inverse of `splitCartons`; returns '' when either part is not a valid amount. */
export function joinCartons(cartons: string, loose: string, perCarton?: number | string, allowFractionalCartons = false): string {
  const size = cartonSize(perCarton);
  const fractional = allowFractionalCartons ? toUnits(cartons.trim()) : undefined;
  const multiplied = fractional === undefined ? undefined : fractional * (size ?? 0n);
  const cartonUnits = cartons.trim() === '' ? 0n : /^\d+$/.test(cartons.trim()) ? BigInt(cartons.trim()) * (size ?? 0n) : multiplied !== undefined && multiplied % SCALE === 0n ? multiplied / SCALE : undefined;
  const looseUnits = loose.trim() === '' ? 0n : toUnits(loose.trim()) ?? undefined;
  if (cartonUnits === undefined || looseUnits === undefined || (cartons.trim() !== '' && !size)) return '';
  if (cartons.trim() === '' && loose.trim() === '') return '';
  return fromUnits(cartonUnits + looseUnits);
}

/** Falls back to the base quantity when the lot has no package size. */
export function formatCartons(qtyBase: string | undefined, perCarton: number | string | undefined, baseUnit: string, cartonUnit = 'Hộp'): string {
  if (qtyBase === undefined || qtyBase === '') return '—';
  const { cartons, loose } = splitCartons(qtyBase, perCarton);
  if (cartons === '') return `${formatDecimal(qtyBase)} ${baseUnit}`;
  const parts = [] as string[];
  if (cartons !== '0') parts.push(`${formatDecimal(cartons)} ${packagingLabel(cartonUnit)}`);
  if (loose !== '0' || parts.length === 0) parts.push(`${formatDecimal(loose)} ${baseUnit}`);
  return parts.join(' + ');
}

export interface CartonQtyInputProps {
  /** Total quantity in the base unit (decimal string). */
  value: string;
  /** Base units per carton of the chosen lot. Without it only the base-unit field is shown. */
  perCarton?: number | string;
  baseUnit: string;
  cartonUnit?: string;
  onChange: (qtyBase: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  /** Accessible name prefix, e.g. the product name. */
  label: string;
  /** Lines entered in whole cartons hide the loose field (unless the value really has loose pieces). */
  cartonOnly?: boolean;
  allowFractionalCartons?: boolean;
}

/** Two-field quantity entry (cartons + loose pieces) that always reports the total in base units. */
export function CartonQtyInput(props: CartonQtyInputProps) {
  return <CartonQtyField {...props} />;
}

type CartonQtyFieldProps = Omit<CartonQtyInputProps, 'onChange'> & {
  onChange: (qtyBase: string, invalidText: boolean) => void;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
  documentQuantity?: { whole?: boolean };
  onQuantityBlur?: () => void;
};

/** Exposes invalid typed parts separately from a cleared quantity. */
export function CartonQtyField({
  value, perCarton, baseUnit, cartonUnit: explicitCartonUnit, onChange, disabled, invalid, label, cartonOnly,
  allowFractionalCartons = false, documentQuantity, onQuantityBlur, ...aria
}: CartonQtyFieldProps) {
  const catalogUnit = usePackagingUnit();
  const cartonUnit = packagingLabel(explicitCartonUnit || catalogUnit.name);
  const hasCarton = Boolean(cartonSize(perCarton));
  const [parts, setParts] = useState(() => splitCartons(value, perCarton));
  const emitted = useRef(value);
  const lastSize = useRef(perCarton);

  // Re-derive the two fields only when the value or carton size changes from outside (lot change, reset),
  // so typing "50" loose pieces is not normalised to cartons while the user is still typing.
  useEffect(() => {
    if (value === emitted.current && perCarton === lastSize.current) return;
    emitted.current = value;
    lastSize.current = perCarton;
    setParts(splitCartons(value, perCarton));
  }, [value, perCarton]);

  const update = (next: { cartons: string; loose: string }) => {
    setParts(next);
    if (documentQuantity) {
      const options = { allowZero: true, optional: true };
      const cartons = readDocumentDecimal(hasCarton ? next.cartons : '', { ...options, whole: !allowFractionalCartons });
      const loose = readDocumentDecimal(next.loose, { ...options, whole: documentQuantity.whole });
      const sum = cartons.value || loose.value
        ? (cartons.value ?? new ExactDecimal(0)).mul(hasCarton ? String(perCarton) : '0').plus(loose.value ?? 0)
        : undefined;
      const invalid = Boolean(cartons.error || loose.error || (sum && (!isDocumentDecimal(sum) ||
        (documentQuantity.whole && !sum.isInteger()))));
      const total = invalid ? (hasCarton ? '' : next.loose) : sum?.toFixed() ?? '';
      emitted.current = total;
      onChange(total, invalid);
      return;
    }
    const total = hasCarton ? joinCartons(next.cartons, next.loose, perCarton, allowFractionalCartons) : next.loose;
    emitted.current = total;
    onChange(total, total === "" && Boolean(next.cartons.trim() || next.loose.trim()));
  };

  return (
    <div className="flex items-center gap-2">
      {hasCarton && (
        <Input {...aria} aria-label={`${label} - số ${cartonUnit}`} inputMode={allowFractionalCartons ? 'decimal' : 'numeric'} size="small" disabled={disabled}
          status={invalid || aria['aria-invalid'] ? 'error' : undefined} className="w-24 text-right tabular-nums" suffix={<span className="text-xs">{cartonUnit}</span>}
          value={parts.cartons} onBlur={onQuantityBlur} onChange={e => update({ ...parts, cartons: e.target.value })} />
      )}
      {!(cartonOnly && hasCarton && (parts.loose === '' || parts.loose === '0')) && (
        <Input {...aria} aria-label={`${label} - số ${baseUnit} lẻ`} inputMode="decimal" size="small" disabled={disabled}
          status={invalid || aria['aria-invalid'] ? 'error' : undefined} className="w-24 text-right tabular-nums" suffix={<span className="text-xs">{baseUnit}</span>}
          value={parts.loose} onBlur={onQuantityBlur} onChange={e => update({ ...parts, loose: e.target.value })} />
      )}
    </div>
  );
}
