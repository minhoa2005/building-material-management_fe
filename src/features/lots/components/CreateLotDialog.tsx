import React, { useState } from 'react';
import { BarcodeOutlined, CheckOutlined, CloseOutlined } from '@ant-design/icons';
import { Button, Dialog, Input, message } from '@shared/ui';
import { FieldError, focusFirstFieldError } from '@shared/components/FieldError';
import { vnToday } from '@shared/lib';
import { useCreateLotMutation, type LotListItem } from '../api/lotsApi';
import { metreInputPattern, mmToM, mToMm } from '@shared/lib/units';

export interface CreateLotDialogProps {
  product: { id: string; label: string };
  /** Carton spec copied from an earlier lot of the same product; the user can still edit it. */
  defaults?: {
    fromLot: string;
    piecesPerCarton?: number;
    cartonLengthMm?: string;
    cartonWidthMm?: string;
    cartonHeightMm?: string;
  };
  onClose: () => void;
  onCreated: (lot: LotListItem) => Promise<unknown> | void;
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
export const CreateLotDialog: React.FC<CreateLotDialogProps> = ({ product, defaults, onClose, onCreated }) => {
  const [values, setValues] = useState(() => ({
    manufacturerLot: '', manufacturedOn: '', tone: '', calibre: '',
    piecesPerCarton: defaults?.piecesPerCarton ? String(defaults.piecesPerCarton) : '',
    cartonLengthMm: mmToM(defaults?.cartonLengthMm) ?? '',
    cartonWidthMm: mmToM(defaults?.cartonWidthMm) ?? '',
    cartonHeightMm: mmToM(defaults?.cartonHeightMm) ?? '',
  }));
  type Field = keyof typeof values;
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [createLot] = useCreateLotMutation();

  function validate() {
    const errors: Partial<Record<Field, string>> = {};
    const textFields = [
      ['manufacturerLot', 100, 'Nhập số lô in trên bao bì.'],
      ['tone', 20, 'Nhập mã tone in trên vỏ hộp.'],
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
    setSaving(true);
    try {
      const res = await createLot({
        productId: product.id,
        manufacturerLot: values.manufacturerLot.trim(),
        identificationStatus: 'VERIFIED',
        tone: values.tone.trim(),
        calibre: values.calibre.trim(),
        manufacturedOn: values.manufacturedOn || undefined,
        piecesPerCarton: Number(values.piecesPerCarton),
        cartonLengthMm: mToMm(values.cartonLengthMm) ?? '',
        cartonWidthMm: mToMm(values.cartonWidthMm) ?? '',
        cartonHeightMm: mToMm(values.cartonHeightMm) ?? '',
      }).unwrap();
      await onCreated(res.data);
    } catch (err: unknown) {
      if (err instanceof Error) message.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      onClose={saving ? () => undefined : onClose}
      title="Thêm lô mới"
      icon={<BarcodeOutlined />}
      width={640} // --size-modal-md; Dialog only accepts a number.
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" leftIcon={<CloseOutlined />} onClick={onClose} disabled={saving}>
            Hủy
          </Button>
          <Button type="primary" leftIcon={<CheckOutlined />} loading={saving} onClick={handleSubmit}>
            Chọn lô
          </Button>
        </div>
      }
    >
      <div className="space-y-4 pt-2">
        <div>
          <div className="text-xs font-medium text-text-secondary">Sản phẩm</div>
          <div className="text-sm font-semibold text-text-main">{product.label}</div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {input('manufacturerLot', 'Số lô nhà máy *', { autoFocus: true, placeholder: 'Ví dụ: L2611-A01', className: 'font-mono uppercase' })}
          {input('manufacturedOn', 'Ngày sản xuất', { type: 'date', max: vnToday() })}
          {input('tone', 'Tông màu *', { placeholder: 'Ví dụ: B08, A2', className: 'font-mono uppercase' })}
          {input('calibre', 'Cỡ gạch (Calibre) *', { placeholder: 'Ví dụ: C1, C2', className: 'font-mono uppercase' })}
        </div>

        <div className="space-y-2">
          <div className="text-sm font-semibold text-text-main">Quy cách thùng</div>
          <div className="grid gap-4 sm:grid-cols-4">
            {input('piecesPerCarton', 'Viên / thùng *', { inputMode: 'numeric', placeholder: '4' })}
            {CARTON_FIELDS.map(([name, label]) => input(name, `${label} *`, { inputMode: 'decimal', placeholder: '0,62' }))}
          </div>
          <p className="text-xs text-text-secondary">
            {defaults
              ? `Đã điền sẵn theo lô ${defaults.fromLot}, sửa nếu bao bì thực nhận khác. `
              : ''}
            Lô được đăng ký ở trạng thái đã xác minh theo bao bì thực nhận.
          </p>
        </div>

      </div>
    </Dialog>
  );
};
