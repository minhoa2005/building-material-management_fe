import React, { useState } from 'react';
import { BarcodeOutlined, CheckOutlined, CloseOutlined } from '@ant-design/icons';
import { Alert, Button, Dialog, Form, Input } from '@shared/ui';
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
  const [form] = Form.useForm();
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [createLot] = useCreateLotMutation();

  const handleSubmit = async () => {
    setErrorMsg('');
    let values;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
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
      const apiErr = err as { data?: { message?: string; code?: string } };
      if (apiErr?.data?.code === 'ERR-CORE-409-002') {
        form.setFields([{ name: 'manufacturerLot', errors: ['Số lô nhà máy này đã tồn tại cho sản phẩm.'] }]);
      } else {
        setErrorMsg(apiErr?.data?.message || 'Không tạo được lô hàng. Vui lòng thử lại.');
      }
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
      <Form
        form={form}
        layout="vertical"
        initialValues={{
          piecesPerCarton: defaults?.piecesPerCarton ? String(defaults.piecesPerCarton) : undefined,
          cartonLengthMm: mmToM(defaults?.cartonLengthMm) ?? undefined,
          cartonWidthMm: mmToM(defaults?.cartonWidthMm) ?? undefined,
          cartonHeightMm: mmToM(defaults?.cartonHeightMm) ?? undefined,
        }}
        className="space-y-4 pt-2"
      >
        <div>
          <div className="text-xs font-medium text-text-secondary">Sản phẩm</div>
          <div className="text-sm font-semibold text-text-main">{product.label}</div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Form.Item
            name="manufacturerLot"
            label="Số lô nhà máy"
            rules={[
              { required: true, whitespace: true, message: 'Nhập số lô in trên bao bì.' },
              { max: 100, message: 'Tối đa 100 ký tự.' },
            ]}
          >
            <Input autoFocus placeholder="Ví dụ: L2611-A01" className="font-mono uppercase" />
          </Form.Item>
          <Form.Item
            name="manufacturedOn"
            label="Ngày sản xuất"
            rules={[{
              validator: (_, v) => v && new Date(v) > new Date()
                ? Promise.reject(new Error('Không được sau ngày hôm nay.'))
                : Promise.resolve(),
            }]}
          >
            <Input type="date" />
          </Form.Item>
          <Form.Item
            name="tone"
            label="Tông màu"
            rules={[
              { required: true, whitespace: true, message: 'Nhập mã tone in trên vỏ hộp.' },
              { max: 20, message: 'Tối đa 20 ký tự.' },
            ]}
          >
            <Input placeholder="Ví dụ: B08, A2" className="font-mono uppercase" />
          </Form.Item>
          <Form.Item
            name="calibre"
            label="Cỡ gạch (Calibre)"
            rules={[
              { required: true, whitespace: true, message: 'Nhập mã cỡ gạch thực tế.' },
              { max: 20, message: 'Tối đa 20 ký tự.' },
            ]}
          >
            <Input placeholder="Ví dụ: C1, C2" className="font-mono uppercase" />
          </Form.Item>
        </div>

        <div className="space-y-2">
          <div className="text-sm font-semibold text-text-main">Quy cách thùng</div>
          <div className="grid gap-4 sm:grid-cols-4">
            <Form.Item
              name="piecesPerCarton"
              label="Viên / thùng"
              rules={[
                { required: true, message: 'Bắt buộc nhập.' },
                { pattern: /^[1-9]\d*$/, message: 'Số nguyên ≥ 1.' },
              ]}
            >
              <Input inputMode="numeric" placeholder="4" />
            </Form.Item>
            {CARTON_FIELDS.map(([name, label]) => (
              <Form.Item
                key={name}
                name={name}
                label={label}
                rules={[
                  { required: true, message: 'Bắt buộc nhập.' },
                  { pattern: metreInputPattern(6), message: 'Số mét dương, tối đa 6 số lẻ.' },
                  {
                    validator: (_, v) =>
                      v && Number(String(v).replace(',', '.')) <= 0 ? Promise.reject(new Error('Phải lớn hơn 0.')) : Promise.resolve(),
                  },
                ]}
              >
                <Input inputMode="decimal" placeholder="0,62" />
              </Form.Item>
            ))}
          </div>
          <p className="text-xs text-text-secondary">
            {defaults
              ? `Đã điền sẵn theo lô ${defaults.fromLot}, sửa nếu bao bì thực nhận khác. `
              : ''}
            Lô được đăng ký ở trạng thái đã xác minh theo bao bì thực nhận.
          </p>
        </div>

        {errorMsg && <Alert type="error" message={errorMsg} showIcon />}
      </Form>
    </Dialog>
  );
};
