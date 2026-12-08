import { useState } from 'react';
import { CloseOutlined, SaveOutlined } from '@ant-design/icons';
import { Alert, Button, Form, Input, Modal, Select, message } from '@shared/ui';
import {
  useUpdateProductMutation,
  type ApiResponse,
  type ProductDetailItem,
  type ProductOptionsResponse,
  type UpdateProductInput,
} from '@features/products/api/productsApi';
import { mmToM, mToMm } from '@shared/lib/units';

interface ProductEditModalProps {
  product: ProductDetailItem;
  categories: ProductOptionsResponse['categories'];
  onClose: () => void;
}

type EditFields = Pick<UpdateProductInput,
  'name' | 'categoryId' | 'lengthMm' | 'widthMm' | 'heightMm' |
  'material' | 'surface' | 'origin' | 'description'
> & { unitWeightKg?: string };

const dimensions = [
  { field: 'lengthMm', label: 'Chiều dài (m)' },
  { field: 'widthMm', label: 'Chiều rộng (m)' },
  { field: 'heightMm', label: 'Chiều cao / độ dày (m)' },
] as const;

const optionalFields = [
  { field: 'material', label: 'Chất liệu', max: 160 },
  { field: 'surface', label: 'Bề mặt', max: 100 },
  { field: 'origin', label: 'Xuất xứ', max: 100 },
] as const;

export function ProductEditModal({ product, categories, onClose }: ProductEditModalProps) {
  const [form] = Form.useForm<EditFields>();
  const [errorMessage, setErrorMessage] = useState('');
  const [update, { isLoading, error }] = useUpdateProductMutation();
  const stale = error && 'status' in error && error.status === 409;
  const { updatedAt, manufacturerCode, color, baseUnit } = product;
  const missingSource = !updatedAt || !manufacturerCode || !color || !baseUnit;

  const initialValues: Partial<EditFields> = {
    name: product.name,
    categoryId: product.categoryId,
    lengthMm: mmToM(product.lengthMm) ?? '',
    widthMm: mmToM(product.widthMm) ?? '',
    heightMm: mmToM(product.heightMm) ?? '',
    unitWeightKg: product.unitWeightKg == null ? '' : String(product.unitWeightKg),
    material: product.material,
    surface: product.surface,
    origin: product.origin,
    description: product.description,
  };

  const save = async (values: EditFields) => {
    if (missingSource || isLoading || stale) return;
    setErrorMessage('');
    try {
      await update({
        ...values,
        lengthMm: mToMm(values.lengthMm) ?? values.lengthMm,
        widthMm: mToMm(values.widthMm) ?? values.widthMm,
        heightMm: mToMm(values.heightMm) ?? values.heightMm,
        unitWeightKg: values.unitWeightKg?.trim().replace(',', '.') || null,
        id: product.id,
        expectedUpdatedAt: updatedAt,
        manufacturerCode,
        color,
        baseUnit,
        wholeBaseUnits: product.wholeBaseUnits,
        name: values.name.trim(),
        material: values.material?.trim() || null,
        surface: values.surface?.trim() || null,
        origin: values.origin?.trim() || null,
        description: values.description?.trim() || null,
      }).unwrap();
      message.success('Đã cập nhật thông tin sản phẩm.');
      onClose();
    } catch (error: unknown) {
      const apiError = error as { status?: number; data?: Partial<ApiResponse<unknown>> };
      if (apiError.status === 409) {
        setErrorMessage('Dữ liệu sản phẩm đã thay đổi. Hãy đóng hộp thoại và tải lại trước khi thử lại.');
        return;
      }
      const fieldErrors = apiError.data?.fieldErrors ?? [];
      form.setFields(fieldErrors
        .filter(({ path }) => path.startsWith('body.'))
        .map(({ path, message }) => ({ name: path.slice(5) as keyof EditFields, errors: [message] })));
      setErrorMessage(apiError.data?.message || 'Không thể lưu thông tin sản phẩm.');
    }
  };

  return (
    <Modal
      open
      centered
      title="Sửa thông tin sản phẩm"
      width="var(--size-modal-md)"
      onCancel={() => { if (!isLoading) onClose(); }}
      styles={{
        container: { display: 'flex', flexDirection: 'column', maxHeight: '90dvh' },
        body: { overflowY: 'auto' },
        footer: { flexShrink: 0 },
      }}
      footer={(
        <div className="space-y-2">
          {(errorMessage || missingSource) && (
            <Alert
              type="error"
              showIcon
              message={errorMessage || 'Thiếu dữ liệu sản phẩm. Hãy tải lại trước khi sửa.'}
            />
          )}
          <div className="flex flex-col-reverse justify-end gap-2 md:flex-row">
            <Button variant="outline" leftIcon={<CloseOutlined />} disabled={isLoading} onClick={onClose}>Hủy</Button>
            <Button
              leftIcon={<SaveOutlined />}
              className="disabled:opacity-50"
              loading={isLoading}
              disabled={missingSource || stale}
              onClick={() => form.submit()}
            >
              Lưu
            </Button>
          </div>
        </div>
      )}
    >
      <div className="space-y-4">
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div><dt className="text-text-secondary">Hãng</dt><dd>{manufacturerCode || '—'}</dd></div>
          <div><dt className="text-text-secondary">Mã hàng</dt><dd>{product.sku}</dd></div>
          <div><dt className="text-text-secondary">Màu</dt><dd>{color || '—'}</dd></div>
          <div><dt className="text-text-secondary">Đơn vị cơ bản</dt><dd>{product.baseUom.name}</dd></div>
        </dl>
        <Form
          className="grid gap-4"
          form={form}
          layout="vertical"
          initialValues={initialValues}
          onFinish={save}
          disabled={isLoading}
          scrollToFirstError={{ focus: true }}
        >
          <Form.Item name="name" label="Tên sản phẩm" rules={[
            { required: true, whitespace: true, message: 'Nhập tên sản phẩm.' },
          ]}>
            <Input maxLength={200} />
          </Form.Item>
          <Form.Item name="categoryId" label="Nhóm sản phẩm" rules={[
            { required: true, message: 'Chọn nhóm sản phẩm.' },
          ]}>
            <Select options={categories.map(({ id, name }) => ({ value: id, label: name }))} />
          </Form.Item>
          <div className="grid gap-4 md:grid-cols-3">
            {dimensions.map(({ field, label }) => (
              <Form.Item key={field} name={field} label={label} rules={[
                { required: true, message: 'Nhập kích thước.' },
                { pattern: /^(?=.*[1-9])\d+([.,]\d{1,6}0*)?$/, message: 'Nhập số mét dương, tối đa 6 chữ số thập phân.' },
              ]}>
                <Input inputMode="decimal" />
              </Form.Item>
            ))}
          </div>
          {/* 09/12/2026 (Phase 5D): used for location load limits; empty means unknown, never zero. */}
          <Form.Item name="unitWeightKg" label="Khối lượng một đơn vị cơ bản (kg)" extra="Để trống nếu chưa cân. Ô có giới hạn tải sẽ không nhận hàng chưa có khối lượng." rules={[
            { pattern: /^(?=.*[1-9])\d{1,14}([.,]\d{1,3})?$/, message: 'Nhập số kg dương, tối đa 3 chữ số thập phân.' },
          ]}>
            <Input inputMode="decimal" />
          </Form.Item>
          <div className="grid gap-4 md:grid-cols-2">
            {optionalFields.map(({ field, label, max }) => (
              <Form.Item key={field} name={field} label={label}>
                <Input maxLength={max} />
              </Form.Item>
            ))}
          </div>
          <Form.Item name="description" label="Mô tả">
            <Input.TextArea rows={3} maxLength={2000} />
          </Form.Item>
        </Form>
      </div>
    </Modal>
  );
}
