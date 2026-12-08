import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { CartonQtyInput, formatCartons } from '@shared/components';
import { cartonLabel, useUnitName, type UnitName } from '@shared/lib/useUnitName';
import { packagingLabel } from '@shared/lib/packagingLabel';
import { Input } from '@shared/ui';
import type { Entity } from './api';

type QuantityDisplaySource = Partial<Entity> & { unit?: string; lotSpec?: { piecesPerCarton?: number | string | null } | null };

export function quantityLabel(quantity: string | undefined, line?: QuantityDisplaySource, packagingName = 'Hộp', unitName: UnitName = code => code ? packagingLabel(code) : '') {
  const perCarton = line?.baseUnitsPerPackage ?? line?.packagingSnapshot?.baseUnitsPerPackage ?? line?.lotSpec?.piecesPerCarton ?? undefined;
  const cartonName = returnCartonName(line, packagingName, unitName);
  if (quantity != null && /^0(?:\.0+)?$/.test(quantity) && Number(perCarton) > 0) return `0 ${cartonName}`;
  return formatCartons(quantity, perCarton, unitName(line?.baseUnitSnapshot || line?.unit) || 'đơn vị gốc', cartonName);
}

function returnCartonName(line: QuantityDisplaySource | undefined, fallback: string, unitName: UnitName) {
  return line ? cartonLabel({ packagingSnapshot: line.packagingSnapshot, fallbackPackageUnit: line.packageUnit }, unitName) ?? fallback : fallback;
}

export function useReturnQuantityDisplay() {
  const { name } = usePackagingUnit();
  const unitName = useUnitName();
  return {
    unitName,
    cartonName: (line?: QuantityDisplaySource) => returnCartonName(line, name, unitName),
    format: (quantity: string | undefined, line?: QuantityDisplaySource) => quantityLabel(quantity, line, name, unitName),
  };
}

export function WorkflowQuantityInput({ value = '', onChange, line, label, id, disabled, allowFractionalCartons }: {
  value?: string; onChange?: (value: string) => void; line?: Entity; label: string; id?: string; disabled?: boolean; allowFractionalCartons?: boolean;
}) {
  const { cartonName, unitName } = useReturnQuantityDisplay();
  const packagingName = cartonName(line);

  const perCarton = line?.baseUnitsPerPackage || line?.packagingSnapshot?.baseUnitsPerPackage;
  const unit = unitName(line?.baseUnitSnapshot) || 'đơn vị gốc';
  return perCarton ? <div className="min-w-0 space-y-1"><CartonQtyInput value={value} onChange={next => onChange?.(next)}
    perCarton={perCarton} baseUnit={unit} cartonUnit={packagingName} label={label} disabled={disabled} allowFractionalCartons={allowFractionalCartons} />
    <div className="text-sm text-text-secondary">1 {packagingName.toLocaleLowerCase('vi')} = {perCarton} {unit.toLocaleLowerCase('vi-VN')}</div></div>
    : <Input id={id} aria-label={label} inputMode="decimal" suffix={line?.baseUnitSnapshot && unit} value={value} disabled={disabled} onChange={event => onChange?.(event.target.value)} />;
}
