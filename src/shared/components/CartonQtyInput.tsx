import { usePackagingUnit } from '../hooks/usePackagingUnit';
import { packagingLabel } from '../lib/packagingLabel';
import { useEffect, useRef, useState } from 'react';
import { ExactDecimal } from '../lib/exactDecimal';
import { formatViQty, isDocumentDecimal, readDocumentDecimal } from '../lib/unitQuantity';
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

/**
 * QĐ-02 shared display: "1.087 Hộp + 20 Viên"; falls back to the base quantity when there is no carton size.
 * An empty cartonUnit means the carton unit is unknown: base units only (the default stays for other modules).
 */
export function formatCartons(qtyBase: string | undefined, perCarton: number | string | undefined, baseUnit: string, cartonUnit = 'Hộp'): string {
  if (qtyBase === undefined || qtyBase === '') return '—';
  const { cartons, loose } = splitCartons(qtyBase, perCarton);
  if (cartons === '' || !cartonUnit) return `${formatViQty(qtyBase)} ${baseUnit}`;
  const parts = [] as string[];
  if (cartons !== '0') parts.push(`${formatViQty(cartons)} ${cartonUnit}`);
  if (loose !== '0' || parts.length === 0) parts.push(`${formatViQty(loose)} ${baseUnit}`);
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
  /** Control size; use 'middle' on mobile card forms to preserve >= 40px touch height. */
  size?: 'small' | 'middle';
  /** Stretch fields across available width (e.g. inside mobile cards). */
  fullWidth?: boolean;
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
  allowFractionalCartons = false, size = 'small', fullWidth = false, documentQuantity, onQuantityBlur, ...aria
}: CartonQtyFieldProps) {
  const catalogUnit = usePackagingUnit();
  const cartonUnit = explicitCartonUnit !== undefined ? explicitCartonUnit : packagingLabel(catalogUnit.name);
  const hasCarton = Boolean(cartonSize(perCarton) && cartonUnit);
  const effectivePerCarton = hasCarton ? perCarton : undefined;
  const [parts, setParts] = useState(() => splitCartons(value, effectivePerCarton));
  const emitted = useRef(value);
  const lastSize = useRef(effectivePerCarton);

  // Re-derive the two fields only when the value or carton size changes from outside (lot change, reset),
  // so typing "50" loose pieces is not normalised to cartons while the user is still typing.
  useEffect(() => {
    if (value === emitted.current && effectivePerCarton === lastSize.current) return;
    emitted.current = value;
    lastSize.current = effectivePerCarton;
    setParts(splitCartons(value, effectivePerCarton));
  }, [value, effectivePerCarton]);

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
    const loose = cartonOnly && next.loose === '0' ? '' : next.loose;
    const total = hasCarton ? joinCartons(next.cartons, loose, perCarton, allowFractionalCartons) : next.loose;
    emitted.current = total;
    onChange(total, total === "" && Boolean(next.cartons.trim() || next.loose.trim()));
  };

  const showLoose = !(cartonOnly && hasCarton && (parts.loose === '' || parts.loose === '0'));
  const inputWidthClass = fullWidth ? 'w-full min-w-0' : 'w-24';

  return (
    <div className={fullWidth ? (hasCarton && showLoose ? 'grid grid-cols-2 gap-2 w-full' : 'w-full') : 'flex items-center gap-2'}>
      {hasCarton && (
        <Input {...aria} aria-label={`${label} - số ${cartonUnit}`} inputMode={allowFractionalCartons ? 'decimal' : 'numeric'} size={size} disabled={disabled}
          status={invalid || aria['aria-invalid'] ? 'error' : undefined} className={`${inputWidthClass} text-right tabular-nums`} suffix={<span className="text-xs">{cartonUnit}</span>}
          value={parts.cartons} onBlur={onQuantityBlur} onChange={e => update({ ...parts, cartons: e.target.value })} />
      )}
      {showLoose && (
        <Input {...aria} aria-label={`${label} - số ${baseUnit} lẻ`} inputMode="decimal" size={size} disabled={disabled}
          status={invalid || aria['aria-invalid'] ? 'error' : undefined} className={`${inputWidthClass} text-right tabular-nums`} suffix={<span className="text-xs">{baseUnit}</span>}
          value={parts.loose} onBlur={onQuantityBlur} onChange={e => update({ ...parts, loose: e.target.value })} />
      )}
    </div>
  );
}
