import React, { useState } from 'react';
import { CloseOutlined, SaveOutlined } from '@ant-design/icons';
import { Alert, Button, Form, Input, Modal, Tag, message } from '@shared/ui';
import {
  useUpdateSupplierMutation,
  type ApiResponse,
  type SupplierDetailItem,
  type UpdateSupplierInput,
} from '@features/suppliers/api/suppliersApi';
import {
  SUPPLIER_EMAIL_REGEX,
  SUPPLIER_FIELD_LIMITS,
  SUPPLIER_STATUS_META,
} from '@features/suppliers/constants';

export interface SupplierEditModalProps {
  supplier: SupplierDetailItem;
  onClose: () => void;
  onUpdated?: (updated: SupplierDetailItem) => void;
}

type EditFields = Pick<
  UpdateSupplierInput,
  'name' | 'taxCode' | 'contactName' | 'phone' | 'email' | 'address' | 'notes'
>;

export const SupplierEditModal: React.FC<SupplierEditModalProps> = ({
  supplier,
  onClose,
  onUpdated,
}) => {
  const [form] = Form.useForm<EditFields>();
  const [errorMessage, setErrorMessage] = useState('');
  const [updateSupplier, { isLoading, error }] = useUpdateSupplierMutation();

  const stale = Boolean(error && 'status' in error && error.status === 409);
  const missingUpdatedAt = !supplier.updatedAt;
  const statusMeta = SUPPLIER_STATUS_META[supplier.status];

  const initialValues: EditFields = {
    name: supplier.name,
    taxCode: supplier.taxCode ?? '',
    contactName: supplier.contactName ?? '',
    phone: supplier.phone ?? '',
    email: supplier.email ?? '',
    address: supplier.address ?? '',
    notes: supplier.notes ?? '',
  };

  const handleSave = async (values: EditFields) => {
    if (missingUpdatedAt || isLoading || stale) return;
    setErrorMessage('');

    try {
      const res = await updateSupplier({
        id: supplier.id,
        expectedUpdatedAt: supplier.updatedAt,
        name: values.name.trim(),
        taxCode: values.taxCode ?? '',
        contactName: values.contactName ?? '',
        phone: values.phone ?? '',
        email: values.email ?? '',
        address: values.address ?? '',
        notes: values.notes ?? '',
      }).unwrap();

      message.success(`Đã cập nhật thông tin nhà cung cấp "${res.data.name}".`);
      onUpdated?.(res.data);
      onClose();
    } catch (err: unknown) {
      const apiErr = err as { status?: number; data?: Partial<ApiResponse<unknown>> };
      if (apiErr.status === 409) {
        setErrorMessage(
          'Thông tin nhà cung cấp vừa được người khác cập nhật. Vui lòng đóng hộp thoại và tải lại trang.',
        );
        return;
      }

      const fieldErrors = apiErr.data?.fieldErrors ?? [];
      const mappedFields = fieldErrors
        .filter(({ path }) => path.startsWith('body.'))
        .map(({ path, message: fieldMsg }) => ({
          name: path.slice(5) as keyof EditFields,
          errors: [fieldMsg],
        }));

      if (mappedFields.length > 0) {
        form.setFields(mappedFields);
      }

      setErrorMessage(apiErr.data?.message || 'Không thể lưu thông tin nhà cung cấp.');
    }
  };

  return (
    <Modal
      open
      centered
      title="Cập nhật thông tin nhà cung cấp"
      width="var(--size-modal-md)"
      onCancel={() => {
        if (!isLoading) onClose();
      }}
      styles={{
        container: { display: 'flex', flexDirection: 'column', maxHeight: '90dvh' },
        body: { overflowY: 'auto' },
        footer: { flexShrink: 0 },
      }}
      footer={
        <div className="space-y-3">
          {(errorMessage || missingUpdatedAt) && (
            <Alert
              type="error"
              showIcon
              message={
                errorMessage || 'Thông tin nhà cung cấp chưa đầy đủ. Vui lòng đóng và tải lại trang.'
              }
            />
          )}
          <div className="flex flex-col-reverse justify-end gap-2 md:flex-row">
            <Button
              variant="outline"
              leftIcon={<CloseOutlined />}
              disabled={isLoading}
              onClick={onClose}
              className="w-full md:w-auto"
            >
              Hủy
            </Button>
            <Button
              type="primary"
              leftIcon={<SaveOutlined />}
              loading={isLoading}
              disabled={missingUpdatedAt || stale}
              onClick={() => form.submit()}
              className="w-full md:w-auto"
            >
              Lưu thay đổi
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5 pt-2">
        <dl className="grid grid-cols-1 gap-3 rounded-lg border border-border-divider bg-bg-app p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-text-secondary">Mã nhà cung cấp</dt>
            <dd className="mt-1 font-mono font-semibold text-text-main">{supplier.code}</dd>
          </div>
          <div>
            <dt className="text-xs text-text-secondary">Trạng thái hợp tác</dt>
            <dd className="mt-1">
              <Tag color={statusMeta.tagColor}>{statusMeta.label}</Tag>
            </dd>
          </div>
        </dl>

        <Form
          form={form}
          layout="vertical"
          initialValues={initialValues}
          onFinish={handleSave}
          disabled={isLoading}
          validateTrigger={['onBlur', 'onSubmit']}
          scrollToFirstError={{ focus: true }}
          className="space-y-4"
        >
          <Form.Item
            name="name"
            label="Tên nhà cung cấp"
            rules={[
              { required: true, whitespace: true, message: 'Vui lòng nhập tên nhà cung cấp.' },
              {
                max: SUPPLIER_FIELD_LIMITS.nameMax,
                message: `Tên nhà cung cấp tối đa ${SUPPLIER_FIELD_LIMITS.nameMax} ký tự.`,
              },
            ]}
          >
            <Input
              maxLength={SUPPLIER_FIELD_LIMITS.nameMax}
              placeholder="Công ty Cổ phần Viglacera..."
              autoComplete="organization"
            />
          </Form.Item>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Form.Item
              name="taxCode"
              label="Mã số thuế"
              rules={[
                {
                  max: SUPPLIER_FIELD_LIMITS.taxCodeMax,
                  message: `Mã số thuế tối đa ${SUPPLIER_FIELD_LIMITS.taxCodeMax} ký tự.`,
                },
              ]}
            >
              <Input
                maxLength={SUPPLIER_FIELD_LIMITS.taxCodeMax}
                placeholder="0101234567"
                className="font-mono"
              />
            </Form.Item>

            <Form.Item
              name="contactName"
              label="Người liên hệ"
              rules={[
                {
                  max: SUPPLIER_FIELD_LIMITS.contactNameMax,
                  message: `Người liên hệ tối đa ${SUPPLIER_FIELD_LIMITS.contactNameMax} ký tự.`,
                },
              ]}
            >
              <Input
                maxLength={SUPPLIER_FIELD_LIMITS.contactNameMax}
                placeholder="Họ tên người đại diện..."
                autoComplete="name"
              />
            </Form.Item>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Form.Item
              name="phone"
              label="Số điện thoại"
              rules={[
                {
                  max: SUPPLIER_FIELD_LIMITS.phoneMax,
                  message: `Số điện thoại tối đa ${SUPPLIER_FIELD_LIMITS.phoneMax} ký tự.`,
                },
              ]}
            >
              <Input
                maxLength={SUPPLIER_FIELD_LIMITS.phoneMax}
                placeholder="0912 345 678"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                className="font-mono"
              />
            </Form.Item>

            <Form.Item
              name="email"
              label="Email liên hệ"
              rules={[
                {
                  max: SUPPLIER_FIELD_LIMITS.emailMax,
                  message: `Email tối đa ${SUPPLIER_FIELD_LIMITS.emailMax} ký tự.`,
                },
                {
                  validator(_, value) {
                    const trimmed = typeof value === 'string' ? value.trim() : '';
                    if (!trimmed || SUPPLIER_EMAIL_REGEX.test(trimmed)) {
                      return Promise.resolve();
                    }
                    return Promise.reject(
                      new Error('Nhập email đúng định dạng (ví dụ: lienhe@nhacungcap.vn).'),
                    );
                  },
                },
              ]}
            >
              <Input
                maxLength={SUPPLIER_FIELD_LIMITS.emailMax}
                placeholder="contact@supplier.vn"
                type="email"
                autoComplete="email"
              />
            </Form.Item>
          </div>

          <Form.Item
            name="address"
            label="Địa chỉ"
            rules={[
              {
                max: SUPPLIER_FIELD_LIMITS.addressMax,
                message: `Địa chỉ tối đa ${SUPPLIER_FIELD_LIMITS.addressMax} ký tự.`,
              },
            ]}
          >
            <Input.TextArea
              rows={2}
              maxLength={SUPPLIER_FIELD_LIMITS.addressMax}
              placeholder="Số nhà, đường, phường/xã, tỉnh/thành..."
              autoComplete="street-address"
            />
          </Form.Item>

          <Form.Item
            name="notes"
            label="Ghi chú"
            rules={[
              {
                max: SUPPLIER_FIELD_LIMITS.notesMax,
                message: `Ghi chú tối đa ${SUPPLIER_FIELD_LIMITS.notesMax} ký tự.`,
              },
            ]}
          >
            <Input.TextArea
              rows={3}
              maxLength={SUPPLIER_FIELD_LIMITS.notesMax}
              placeholder="Điều kiện giao nhận, đầu mối phụ trách hoặc lưu ý khác..."
            />
          </Form.Item>
        </Form>
      </div>
    </Modal>
  );
};
