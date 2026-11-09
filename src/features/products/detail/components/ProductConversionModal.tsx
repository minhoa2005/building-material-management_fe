import React, { useState } from 'react';
import { Dialog, Button, Form, Input, Select, Alert, message } from '@shared/ui';
import {
  useCreateProductConversionMutation,
  useGetProductOptionsQuery,
  type ProductDetailItem,
} from '@features/products/api/productsApi';

interface Props {
  open: boolean;
  onClose: () => void;
  product: ProductDetailItem;
  onSuccess: () => void;
}

export const ProductConversionModal: React.FC<Props> = ({
  open,
  onClose,
  product,
  onSuccess,
}) => {
  const [form] = Form.useForm();
  const [errorMsg, setErrorMsg] = useState('');
  const { data: optionsData } = useGetProductOptionsQuery();
  const [createConversion, { isLoading }] = useCreateProductConversionMutation();

  const uoms = optionsData?.data?.uoms || [];
  const baseUomName = product.baseUom?.name || (product as any).baseUnit || 'Viên';
  const baseUomId = product.baseUom?.id;
  const baseUnitCode = (product as any).baseUnit || product.baseUom?.code;

  // Exclude base unit
  const eligibleUoms = uoms.filter(
    (u) => u.id !== baseUomId && u.code !== baseUnitCode && u.name !== baseUomName
  );

  const handleSubmit = async () => {
    setErrorMsg('');
    try {
      const values = await form.validateFields();
      const factorNum = Number(values.basePerUnit);

      if (isNaN(factorNum) || factorNum <= 0) {
        form.setFields([
          { name: 'basePerUnit', errors: ['Hệ số quy đổi phải là số dương lớn hơn 0.'] },
        ]);
        return;
      }

      if (product.wholeBaseUnits) {
        const selectedUom = eligibleUoms.find((u) => u.id === values.uomId);
        if (selectedUom?.code === 'BOX' && !Number.isInteger(factorNum)) {
          form.setFields([
            {
              name: 'basePerUnit',
              errors: [
                'Sản phẩm tính theo đơn vị nguyên viên yêu cầu quy cách Hộp (BOX) phải có hệ số là số nguyên.',
              ],
            },
          ]);
          return;
        }
      }

      await createConversion({
        productId: product.id,
        expectedProductVersion: product.version,
        uomId: values.uomId,
        basePerUnit: String(values.basePerUnit),
        validFrom: new Date(values.validFrom).toISOString(),
        verificationReference: values.verificationReference.trim(),
      }).unwrap();

      message.success('Đã thêm phiên bản quy đổi đóng gói mới.');
      form.resetFields();
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const apiErr = err as { data?: { message?: string } };
      if (apiErr?.data?.message) {
        setErrorMsg(apiErr.data.message);
      } else if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Đã xảy ra lỗi khi tạo quy đổi.');
      }
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Thêm phiên bản quy cách đóng gói: ${product.name || product.sku} (v${product.version || 1})`}
      className="max-w-md"
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{
          validFrom: new Date().toISOString().slice(0, 16),
        }}
        className="space-y-4 p-4"
      >
        {errorMsg && <Alert type="error" message={errorMsg} showIcon />}

        <Form.Item
          name="uomId"
          label="Đơn vị tính quy đổi (*)"
          rules={[{ required: true, message: 'Chọn đơn vị quy đổi.' }]}
        >
          <Select
            placeholder="Chọn đơn vị đóng gói (Hộp, Pallet, Thùng...)"
            options={eligibleUoms.map((u) => ({ value: u.id, label: `${u.name} (${u.code})` }))}
          />
        </Form.Item>

        <Form.Item
          name="basePerUnit"
          label={`Hệ số quy đổi ra ${baseUomName} (*)`}
          rules={[{ required: true, message: 'Nhập hệ số quy đổi.' }]}
        >
          <Input type="number" step="any" min="0.000001" placeholder="Ví dụ: 4 (1 Hộp = 4 Viên)" className="font-mono" />
        </Form.Item>

        <Form.Item
          name="validFrom"
          label="Thời điểm bắt đầu có hiệu lực (*)"
          rules={[{ required: true, message: 'Chọn thời điểm hiệu lực.' }]}
        >
          <Input type="datetime-local" />
        </Form.Item>

        <Form.Item
          name="verificationReference"
          label="Căn cứ xác minh quy cách (*)"
          rules={[
            { required: true, whitespace: true, message: 'Bắt buộc nhập căn cứ xác minh.' },
            { max: 500, message: 'Tối đa 500 ký tự.' },
          ]}
        >
          <Input.TextArea
            rows={2}
            placeholder="Số công văn, tiêu chuẩn bao bì nhà máy, catalogue NSX..."
          />
        </Form.Item>

        <div className="flex justify-end gap-3 pt-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button loading={isLoading} onClick={handleSubmit}>
            Lưu quy cách mới
          </Button>
        </div>
      </Form>
    </Dialog>
  );
};
