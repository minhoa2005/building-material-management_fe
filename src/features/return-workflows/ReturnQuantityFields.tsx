import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { Form, Input, Select } from '@shared/ui';
import { splitCartons } from '@shared/components';
import { formatQuantity } from '@shared/lib/format';
import { baseToUnitQty, formatScaled6 } from '@shared/lib/unitQuantity';
import { normalizeReturnRequestQuantity, quantityUnits, returnRequestUnits, type customerReturnQuantityLimits, type ReturnQuantitySource } from './quantity';
import { required } from './workflow-ui';

type QuantityFieldProps = { index?: number; source?: ReturnQuantitySource; disabled?: boolean; requestLimit?: ReturnType<typeof customerReturnQuantityLimits>[number] };

export function ReturnQuantityField({ index, source, disabled, requestLimit }: QuantityFieldProps) {
  const {name: packagingName} = usePackagingUnit();

  const form = Form.useFormInstance();
  const { enteredUnit, enteredQty } = Form.useWatch(values => index === undefined ? values : values.lines?.[index], form) ?? {};
  const unitPath = index === undefined ? ['enteredUnit'] : ['lines', index, 'enteredUnit'];
  const normalized = normalizeReturnRequestQuantity(enteredQty, enteredUnit, source);
  const unit = source?.unit || source?.baseUnitSnapshot;
  const sourceLimit = quantityUnits(source?.availableQty ?? '');
  const sourceLeft = sourceLimit === undefined ? undefined : sourceLimit - (quantityUnits(normalized.qtyBase) ?? 0n);
  const remaining = requestLimit?.remaining ?? (sourceLeft === undefined ? undefined : formatScaled6(sourceLeft > 0n ? sourceLeft : 0n));
  const selectedUnit = returnRequestUnits(source, packagingName).find(option => option.code === (enteredUnit ?? 'BASE'));
  const displayRemaining = selectedUnit?.isCarton && remaining != null
    ? splitCartons(remaining, selectedUnit.basePerUnit ?? undefined).cartons
    : selectedUnit?.areaMm2 != null ? baseToUnitQty(remaining, selectedUnit, undefined, 'down') : remaining;
  return <Form.Item className="mb-0" name={index === undefined ? 'enteredQty' : [index, 'enteredQty']}
    validateStatus={requestLimit?.exceeded ? 'error' : undefined}
    extra={!disabled && source && remaining != null && <div className="space-y-1">
      {enteredUnit === 'CARTON' && <div>1 {packagingName.toLocaleLowerCase('vi')} = {formatQuantity(source.baseUnitsPerPackage ?? source.packagingSnapshot?.baseUnitsPerPackage, unit)}</div>}
      {enteredUnit && enteredUnit !== 'BASE' && enteredQty && !normalized.error && <div>Quy đổi {formatQuantity(normalized.qtyBase, unit)}</div>}
      <div className="font-medium text-text-main">Còn đề nghị {formatQuantity(displayRemaining, selectedUnit?.name || unit)}</div>
      {requestLimit?.exceeded && <div role="alert" className="text-text-error">Tổng các phần vượt lượng còn được đề nghị.</div>}
    </div>}
    rules={[...required, { validator: async (_, value: string) => {
      const { error } = normalizeReturnRequestQuantity(value, form.getFieldValue(unitPath), source);
      if (error) throw new Error(error);
    } }]}>
    <Input size="small" inputMode="decimal" placeholder="0" aria-label={index === undefined ? 'Số lượng trả' : 'Số lượng phần ' + (index + 1)}
      disabled={disabled || !source} />
  </Form.Item>;
}

export function ReturnUnitField({ index, source, disabled }: QuantityFieldProps) {
  const {name: packagingName} = usePackagingUnit();

  const form = Form.useFormInstance();
  const quantityPath = index === undefined ? ['enteredQty'] : ['lines', index, 'enteredQty'];
  return <Form.Item className="mb-0" name={index === undefined ? 'enteredUnit' : [index, 'enteredUnit']}
    getValueProps={value => ({ value: source ? value ?? 'BASE' : undefined })}>
    <Select<string> size="small" aria-label={index === undefined ? 'Đơn vị nhập' : 'Đơn vị nhập phần ' + (index + 1)} placeholder="Đơn vị"
      options={returnRequestUnits(source, packagingName).map(unit => ({ value: unit.code, label: unit.name }))}
      disabled={disabled || !source} onChange={() => form.setFieldValue(quantityPath, undefined)} />
  </Form.Item>;
}
