import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { quantityUnits } from './quantity';
import { CartonQtyInput, formatCartons } from '@shared/components';
import { Input } from '@shared/ui';
import type { Entity } from './api';

export function quantityLabel(quantity: string | undefined, line: Entity, packagingName = 'Hộp') {
  const packs = formatCartons(quantity, line.baseUnitsPerPackage || line.packagingSnapshot?.baseUnitsPerPackage, line.baseUnitSnapshot || 'đơn vị gốc', line.packagingSnapshot?.packageUnit || packagingName);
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
  const {name: packagingName} = usePackagingUnit();

  const perCarton = line?.baseUnitsPerPackage || line?.packagingSnapshot?.baseUnitsPerPackage;
  const unit = line?.baseUnitSnapshot || 'đơn vị gốc';
  return perCarton ? <div className="min-w-0 space-y-1"><CartonQtyInput value={value} onChange={next => onChange?.(next)}
    perCarton={perCarton} baseUnit={unit} label={label} disabled={disabled} allowFractionalCartons={allowFractionalCartons} />
    <div className="text-sm text-text-secondary">1 {packagingName.toLocaleLowerCase('vi')} = {perCarton} {unit.toLocaleLowerCase('vi-VN')}</div></div>
    : <Input id={id} aria-label={label} inputMode="decimal" suffix={line?.baseUnitSnapshot} value={value} disabled={disabled} onChange={event => onChange?.(event.target.value)} />;
}
