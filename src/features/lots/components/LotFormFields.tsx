import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { useUnitName } from '@shared/lib/useUnitName';
import { useStackingFields } from '../components/StackingFields';
import React, { useState } from 'react';
import { Alert, Button, Input } from '@shared/ui';
import { FieldError, focusFirstFieldError } from '@shared/components/FieldError';
import { vnToday } from '@shared/lib';
import { commandError } from '@shared/lib/commandReceipt';
import { useCreateLotMutation, type LotListItem } from '../api/lotsApi';
import { metreInputPattern, mmToM, mToMm } from '@shared/lib/units';

export interface LotFormFieldsProps {
  productId: string;
  /** Lot number printed on the carton, typed in the picker above this form. */
  manufacturerLot: string;
  /** Carton spec copied from an earlier lot of the same product; the user can still edit it. */
  defaults?: {
    stacking?:import('@shared/lib/rackFit').Stacking;
    manufacturerLot: string;
    piecesPerCarton?: number;
    cartonLengthMm?: string;
    cartonWidthMm?: string;
    cartonHeightMm?: string;
  };
  saving: boolean;
  onSavingChange: (saving: boolean) => void;
  onCreated: (lot: LotListItem) => Promise<unknown> | void;
  baseUnitLabel?: string;
  cartonUnitLabel?: string;
}

const CARTON_FIELDS = [
  ['cartonLengthMm', 'Dài (m)'],
  ['cartonWidthMm', 'Rộng (m)'],
  ['cartonHeightMm', 'Cao (m)'],
] as const;

/**
 * Registers a lot for one product without leaving the current document.
 * Always VERIFIED: receiving only offers verified lots, and the carton spec is read from the delivered packaging.
 */
export const LotFormFields: React.FC<LotFormFieldsProps> = ({
  productId,
  manufacturerLot,
  defaults,
  saving,
  onSavingChange,
  onCreated,
  baseUnitLabel,
  cartonUnitLabel,
}) => {
  const unitName = useUnitName();
  const { code: packagingCode } = usePackagingUnit();
  const effectiveCartonName =
    cartonUnitLabel?.trim() || (packagingCode ? unitName(packagingCode) : '');
  const cartonLower = effectiveCartonName
    ? effectiveCartonName.toLocaleLowerCase('vi-VN')
    : 'bao bì';
  const effectiveBaseLabel = baseUnitLabel?.trim() || 'Đơn vị gốc';

  const stacking = useStackingFields(defaults?.stacking);
  const [values, setValues] = useState(() => ({
    manufacturedOn: '', tone: '', calibre: '',
    piecesPerCarton: defaults?.piecesPerCarton ? String(defaults.piecesPerCarton) : '',
    cartonLengthMm: mmToM(defaults?.cartonLengthMm) ?? '',
    cartonWidthMm: mmToM(defaults?.cartonWidthMm) ?? '',
    cartonHeightMm: mmToM(defaults?.cartonHeightMm) ?? '',
  }));
  type Field = keyof typeof values;
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const [createLot] = useCreateLotMutation();

  function validate() {
    const errors: Partial<Record<Field, string>> = {};
    const textFields = [
      ['tone', 20, `Nhập mã tone in trên ${effectiveCartonName ? `vỏ ${cartonLower}` : 'bao bì'}.`],
      ['calibre', 20, 'Nhập mã cỡ gạch thực tế.'],
    ] as const;
    for (const [key, max, required] of textFields) {
      const value = values[key].trim();
      if (!value) errors[key] = required;
      else if (value.length > max) errors[key] = `Tối đa ${max} ký tự.`;
    }
    if (values.manufacturedOn > vnToday()) errors.manufacturedOn = 'Không được sau ngày hôm nay.';
    if (!/^[1-9]\d*$/.test(values.piecesPerCarton) || !Number.isSafeInteger(Number(values.piecesPerCarton)))
      errors.piecesPerCarton = 'Nhập số nguyên dương hợp lệ.';
    for (const [key] of CARTON_FIELDS) {
      const value = values[key].trim();
      if (!metreInputPattern(6).test(value) || !mToMm(value) || !(Number(value.replace(',', '.')) > 0))
        errors[key] = 'Nhập số mét dương, tối đa 6 số lẻ.';
    }
    return errors;
  }

  const errors = submitted ? validate() : {};
  const input = (key: Field, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div key={key}>
      <label htmlFor={`lot-${key}`} className="mb-1 block text-sm">{label}</label>
      <FieldError error={errors[key]}>{(aria) => <Input {...props} {...aria}
        id={`lot-${key}`} aria-label={label.replace(/ \*$/, "")} aria-required={label.endsWith(" *") || undefined}
        value={values[key]} disabled={saving}
        status={errors[key] ? 'error' : undefined}
        onChange={(event) => setValues({ ...values, [key]: event.target.value })}
      />}</FieldError>
    </div>
  );
  const handleSubmit = async () => {
    if (saving) return;
    setSubmitted(true);
    if (Object.keys(validate()).length) { focusFirstFieldError(); return; }
    onSavingChange(true);
    setSaveError(undefined);
    try {
      const res = await createLot({
        productId,
        manufacturerLot,
        identificationStatus: 'VERIFIED',
        tone: values.tone.trim(),
        calibre: values.calibre.trim(),
        manufacturedOn: values.manufacturedOn || undefined,
        stacking: stacking.read(),
        piecesPerCarton: Number(values.piecesPerCarton),
        cartonLengthMm: mToMm(values.cartonLengthMm) ?? '',
        cartonWidthMm: mToMm(values.cartonWidthMm) ?? '',
        cartonHeightMm: mToMm(values.cartonHeightMm) ?? '',
      }).unwrap();
      await onCreated(res.data);
    } catch (err: unknown) {
      setSaveError(commandError(err, 'Không tạo được lô. Hãy thử lại.'));
    } finally {
      onSavingChange(false);
    }
  };

  return (
    <div className="space-y-4">
      {saveError && <Alert type="error" showIcon message={saveError} />}
      <div className="grid gap-4 sm:grid-cols-3">
        {input('tone', 'Tông màu *', { placeholder: 'Ví dụ: B08, A2', className: 'font-mono uppercase' })}
        {input('calibre', 'Cỡ gạch (Calibre) *', { placeholder: 'Ví dụ: C1, C2', className: 'font-mono uppercase' })}
        {input('manufacturedOn', 'Ngày sản xuất', { type: 'date', max: vnToday() })}
      </div>

      <div className="space-y-2">
        <div className="text-sm font-semibold text-text-main">
          Quy cách {effectiveCartonName ? cartonLower : 'đóng gói'}
        </div>
        <div className="grid gap-4 sm:grid-cols-4">
          {input('piecesPerCarton', `${effectiveBaseLabel} / ${effectiveCartonName ? cartonLower : 'đóng gói'} *`, { inputMode: 'numeric', placeholder: '4' })}
          {CARTON_FIELDS.map(([name, label]) => input(name, `${label} *`, { inputMode: 'decimal', placeholder: '0,62' }))}
        </div>
        <p className="text-xs text-text-secondary">
          {defaults
            ? `Đã điền sẵn theo lô ${defaults.manufacturerLot}, sửa nếu bao bì thực nhận khác. `
            : ''}
          Lô được đăng ký ở trạng thái đã xác minh theo bao bì thực nhận.
        </p>
      </div>

      {stacking.fields}
      <div className="flex justify-end">
        <Button type="primary" loading={saving} onClick={handleSubmit}>
          Lưu lô và chọn
        </Button>
      </div>
    </div>
  );
};
