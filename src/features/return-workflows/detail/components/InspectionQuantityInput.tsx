import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { useState } from 'react';
import { Input, Select } from '@shared/ui';
import { baseToUnitQty, normalizeQuantity } from '@shared/lib/unitQuantity';
import type { Line } from '../../api';
import { quantityUnits, returnRequestUnits } from '../../quantity';
import { quantityLabel } from '../../WorkflowQuantity';
import { formatQuantity } from '@shared/lib/format';

export function InspectionQuantityInput({ line, label, index, limit, limitLabel, value = '', onChange, id, disabled, stacked,
  'aria-invalid': invalid, 'aria-describedby': description }: {
  line?: Line;
  label: string;
  index: number;
  limit?: string;
  limitLabel?: string;
  value?: string;
  onChange?: (value: string) => void;
  id?: string;
  disabled?: boolean;
  stacked?: boolean;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}) {
  const {name: packagingName} = usePackagingUnit();

  const units = returnRequestUnits(line, packagingName).filter(option => option.code !== 'AREA');
  const [unitCode, setUnitCode] = useState('BASE');
  const [typed, setTyped] = useState<{ text: string; base: string }>();
  const [switchError, setSwitchError] = useState('');
  const selected = units.find(option => option.code === unitCode);
  const inputValue = typed?.base === value ? typed.text : unitCode === 'CARTON' ? baseToUnitQty(value, selected) : value;
  const perCarton = units.find(option => option.isCarton)?.basePerUnit;
  const display = (quantity: string) => unitCode === 'CARTON' && line
    ? quantityLabel(quantity, { ...line, enteredUnit: undefined }, packagingName)
    : formatQuantity(quantity, selected?.name || line?.baseUnitSnapshot);
  return <div className="min-w-0 space-y-1">
    <div className={stacked ? "grid min-w-0 gap-2" : "grid grid-cols-[minmax(64px,1fr)_minmax(92px,auto)] gap-2"}>
      <Input id={id} size="small" inputMode="decimal" aria-label={label} aria-invalid={invalid} aria-describedby={description}
        disabled={disabled} placeholder="0" value={inputValue}
        onChange={event => {
          const text = event.target.value;
          const cleaned = text.trim().replace(',', '.');
          const normalized = unitCode === 'CARTON' && !/^0(?:\.0+)?$/.test(cleaned)
            ? normalizeQuantity(cleaned, selected, line?.wholeBaseUnits ?? false, { legacy: true }) : undefined;
          const base = normalized?.error ? '' : normalized?.qtyBase ?? cleaned;
          setTyped({ text, base });
          setSwitchError('');
          onChange?.(base);
        }} />
      <Select size="small" aria-label={`Đơn vị kiểm hàng dòng ${index + 1}`} value={unitCode} disabled={disabled || units.length < 2}
        options={units.length ? units.map(option => ({ value: option.code, label: option.name })) : [{ value: 'BASE', label: 'Đơn vị gốc' }]}
        onChange={next => {
          if (next === 'CARTON' && quantityUnits(value) !== undefined && quantityUnits(value) !== 0n) {
            const carton = units.find(option => option.code === next);
            const converted = normalizeQuantity(baseToUnitQty(value, carton), carton, line?.wholeBaseUnits ?? false, { legacy: true });
            if (converted.error || quantityUnits(value) !== quantityUnits(converted.qtyBase)) {
              setSwitchError(`Giữ đơn vị gốc vì số lượng có phần lẻ ${packagingName.toLocaleLowerCase('vi')}.`);
              return;
            }
          }
          setUnitCode(next);
          setTyped(undefined);
          setSwitchError('');
        }} />
    </div>
    {perCarton && <div className="text-sm text-text-secondary">1 {packagingName.toLocaleLowerCase('vi')} = {perCarton} {(line?.baseUnitSnapshot || 'đơn vị gốc').toLocaleLowerCase('vi-VN')}</div>}
    {limit !== undefined && <div className="text-sm text-text-secondary tabular-nums">
      {quantityUnits(value) === undefined ? '—' : display(value)} / {display(limit)}
      {limitLabel && ` ${limitLabel}`}
    </div>}
    {switchError && <div role="status" className="text-sm text-text-secondary">{switchError}</div>}
  </div>;
}
