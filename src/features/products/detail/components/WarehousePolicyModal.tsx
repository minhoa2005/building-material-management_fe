import React, { useState } from 'react';
import { Dialog, Button, Form, Input, Select, Alert, message } from '@shared/ui';
import {
  useConfigureWarehousePolicyMutation,
  useGetProductOptionsQuery,
  type ProductDetailItem,
  type WarehousePolicyItem,
} from '@features/products/api/productsApi';

interface Props {
  open: boolean;
  onClose: () => void;
  product: ProductDetailItem;
  existingPolicy?: WarehousePolicyItem | null;
  onSuccess: () => void;
}

export const WarehousePolicyModal: React.FC<Props> = ({
  open,
  onClose,
  product,
  existingPolicy,
  onSuccess,
}) => {
  const [form] = Form.useForm();
  const [errorMsg, setErrorMsg] = useState('');
  const { data: optionsData } = useGetProductOptionsQuery();
  const [configurePolicy, { isLoading }] = useConfigureWarehousePolicyMutation();

  const warehouses = optionsData?.data?.warehouses || [];
  const baseUomName = product.baseUom?.name || (product as any).baseUnit || 'Viên';

  const handleSubmit = async () => {
    setErrorMsg('');
    try {
      const values = await form.validateFields();
      const minNum = Number(values.minimumQtyBase);
      const targetNum = values.targetQtyBase ? Number(values.targetQtyBase) : minNum;

      if (isNaN(minNum) || minNum < 0) {
        form.setFields([{ name: 'minimumQtyBase', errors: ['Tồn tối thiểu không được âm.'] }]);
        return;
      }

      if (isNaN(targetNum) || targetNum < minNum) {
        form.setFields([
          { name: 'targetQtyBase', errors: ['Tồn mục tiêu phải lớn hơn hoặc bằng tồn tối thiểu.'] },
        ]);
        return;
      }

      if (product.wholeBaseUnits && (!Number.isInteger(minNum) || !Number.isInteger(targetNum))) {
        if (!Number.isInteger(minNum)) {
          form.setFields([
            {
              name: 'minimumQtyBase',
              errors: ['Sản phẩm nguyên viên yêu cầu số lượng tồn kho phải là số nguyên.'],
            },
          ]);
        }
        if (!Number.isInteger(targetNum)) {
          form.setFields([
            {
              name: 'targetQtyBase',
              errors: ['Sản phẩm nguyên viên yêu cầu số lượng tồn kho phải là số nguyên.'],
            },
          ]);
        }
        return;
      }

      await configurePolicy({
        productId: product.id,
        warehouseId: values.warehouseId || existingPolicy?.warehouse?.id || (existingPolicy as any)?.warehouseId || '',
        expectedVersion: existingPolicy ? existingPolicy.version : 0,
        minimumQtyBase: String(minNum),
        targetQtyBase: String(targetNum),
      }).unwrap();

      message.success('Đã lưu cấu hình chính sách tồn kho.');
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
        setErrorMsg('Đã xảy ra lỗi khi cấu hình chính sách kho.');
      }
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Cấu hình chính sách tồn kho: ${product.name || product.sku}`}
      className="max-w-md"
      footer={null}
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{
          warehouseId: existingPolicy?.warehouse?.id || (existingPolicy as any)?.warehouseId,
          minimumQtyBase: existingPolicy?.minimumQtyBase || existingPolicy?.minimumQty || '0',
          targetQtyBase: existingPolicy?.targetQtyBase || existingPolicy?.targetQty || '0',
        }}
        className="space-y-4 p-4"
      >
        {errorMsg && <Alert type="error" message={errorMsg} showIcon />}

        <Form.Item
          name="warehouseId"
          label="Kho áp dụng (*)"
          rules={[{ required: true, message: 'Chọn kho áp dụng.' }]}
        >
          <Select
            disabled={Boolean(existingPolicy)}
            placeholder="Chọn kho áp dụng"
            options={warehouses.map((w) => ({ value: w.id, label: `${w.name} (${w.code})` }))}
          />
        </Form.Item>

        <Form.Item
          name="minimumQtyBase"
          label={`Tồn tối thiểu (${baseUomName}) (*)`}
          rules={[{ required: true, message: 'Nhập tồn tối thiểu.' }]}
        >
          <Input type="number" min="0" step="any" className="font-mono" />
        </Form.Item>

        <Form.Item
          name="targetQtyBase"
          label={`Tồn mục tiêu (${baseUomName})`}
        >
          <Input type="number" min="0" step="any" placeholder="Mặc định bằng tồn tối thiểu" className="font-mono" />
        </Form.Item>

        <div className="flex justify-end gap-3 pt-2">
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button loading={isLoading} onClick={handleSubmit}>
            Lưu chính sách
          </Button>
        </div>
      </Form>
    </Dialog>
  );
};
