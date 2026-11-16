import { quantityUnits } from './quantity';
import { CartonQtyInput, formatCartons } from '@shared/components';
import { Input } from '@shared/ui';
import type { Entity } from './api';

export function quantityLabel(quantity: string | undefined, line: Entity) {
  const packs = formatCartons(quantity, line.baseUnitsPerPackage || line.packagingSnapshot?.baseUnitsPerPackage, line.baseUnitSnapshot || 'đơn vị gốc');
  if (!['m2', 'm²', 'mét vuông'].includes((line.enteredUnit || '').toLowerCase()) || !quantity || !/^\d+(\.\d{1,12})?$/.test(line.baseUnitsPerUnit || '')) return packs;
  const [whole, fraction = ''] = line.baseUnitsPerUnit!.split('.');
  const factor = BigInt(whole + fraction.padEnd(12, '0'));
  const base = quantityUnits(quantity);
  if (!factor || base === undefined) return packs;
  const area = base * 1000000000000n / factor;
  const decimal = (area % 1000000n).toString().padStart(6, '0').replace(/0+$/, '');
  return `${packs} ≈ ${area / 1000000n}${decimal ? `,${decimal}` : ''} m²`;
}

export function WorkflowQuantityInput({ value = '', onChange, line, label, id, disabled, allowFractionalCartons }: {
  value?: string; onChange?: (value: string) => void; line?: Entity; label: string; id?: string; disabled?: boolean; allowFractionalCartons?: boolean;
}) {
  return (line?.baseUnitsPerPackage || line?.packagingSnapshot?.baseUnitsPerPackage) ? <CartonQtyInput value={value} onChange={next => onChange?.(next)}
    perCarton={line?.baseUnitsPerPackage || line?.packagingSnapshot?.baseUnitsPerPackage} baseUnit={line?.baseUnitSnapshot || 'đơn vị gốc'} label={label} disabled={disabled} allowFractionalCartons={allowFractionalCartons} />
    : <Input id={id} aria-label={label} inputMode="decimal" suffix={line?.baseUnitSnapshot} value={value} disabled={disabled} onChange={event => onChange?.(event.target.value)} />;
}
