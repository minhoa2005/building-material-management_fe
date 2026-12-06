import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { CartonQtyInput, formatCartons } from '@shared/components';
import { Input } from '@shared/ui';
import type { Entity } from './api';

type QuantityDisplaySource = Partial<Entity> & { unit?: string; lotSpec?: { piecesPerCarton?: number | null } | null };

export function quantityLabel(quantity: string | undefined, line?: QuantityDisplaySource, packagingName = 'Hộp') {
  const perCarton = line?.baseUnitsPerPackage ?? line?.packagingSnapshot?.baseUnitsPerPackage ?? line?.lotSpec?.piecesPerCarton ?? undefined;
  return formatCartons(quantity, perCarton, line?.baseUnitSnapshot || line?.unit || 'đơn vị gốc', packagingName);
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
