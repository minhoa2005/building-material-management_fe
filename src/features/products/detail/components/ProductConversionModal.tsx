import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import React, { useState } from 'react';
import { CloseOutlined, SaveOutlined } from '@ant-design/icons';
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
  const {name: packagingName} = usePackagingUnit();

  const [form] = Form.useForm();
  const [errorMsg, setErrorMsg] = useState('');
  const { data: optionsData } = useGetProductOptionsQuery();
  const [createConversion, { isLoading }] = useCreateProductConversionMutation();

  const uoms = optionsData?.data?.uoms || [];
  const baseUomName = product.baseUom?.name || product.baseUnit || 'Viên';
  const baseUomId = product.baseUom?.id;
  const baseUnitCode = product.baseUnit || product.baseUom?.code;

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
        if (selectedUom?.isCarton && !Number.isInteger(factorNum)) {
          form.setFields([
            {
              name: 'basePerUnit',
              errors: [
                `Sản phẩm tính theo đơn vị nguyên viên yêu cầu hệ số quy đổi ${packagingName.toLocaleLowerCase('vi')} là số nguyên.`,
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
        verificationReference: values.verificationReference?.trim() || undefined,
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
      title={`Thêm quy đổi: ${product.name || product.sku}`}
      className="max-w-md"
      footer={null}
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
          label="Đơn vị quy đổi (*)"
          rules={[{ required: true, message: 'Chọn đơn vị quy đổi.' }]}
        >
          <Select
            placeholder={`Chọn đơn vị đóng gói (Hộp, Pallet, ${packagingName}...)`}
            options={eligibleUoms.map((u) => ({ value: u.id, label: u.code }))}
          />
        </Form.Item>

        <Form.Item
          name="basePerUnit"
          label={`Tỷ lệ quy đổi ra ${baseUomName} (*)`}
          rules={[{ required: true, message: 'Nhập tỷ lệ quy đổi.' }]}
        >
          <Input type="number" step="any" min="0.000001" placeholder="Ví dụ: 4 (1 Hộp = 4 Viên)" className="font-mono" />
        </Form.Item>

        <Form.Item
          name="validFrom"
          label="Áp dụng từ (*)"
          rules={[{ required: true, message: 'Chọn ngày giờ áp dụng.' }]}
        >
          <Input type="datetime-local" />
        </Form.Item>

        <Form.Item
          name="verificationReference"
          label="Ghi chú xác nhận"
          rules={[
            { max: 500, message: 'Tối đa 500 ký tự.' },
          ]}
        >
          <Input.TextArea
            rows={2}
            placeholder="Số phiếu, quy cách bao bì nhà máy... (Không bắt buộc)"
          />
        </Form.Item>

        <div className="flex justify-end gap-3 pt-2">
          <Button variant="outline" leftIcon={<CloseOutlined />} onClick={onClose}>
            Hủy
          </Button>
          <Button leftIcon={<SaveOutlined />} loading={isLoading} onClick={handleSubmit}>
            Lưu
          </Button>
        </div>
      </Form>
    </Dialog>
  );
};
