import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftOutlined, CloseOutlined, SaveOutlined, ShopOutlined } from '@ant-design/icons';
import { useNavigateBack, useSessionPermissions } from '@shared/hooks';
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  PageContainer,
  PageHeader,
  Result,
  message,
} from '@shared/ui';
import {
  useCreateSupplierMutation,
  type ApiResponse,
  type CreateSupplierInput,
} from '@features/suppliers/api/suppliersApi';
import { SUPPLIER_EMAIL_REGEX, SUPPLIER_FIELD_LIMITS } from '@features/suppliers/constants';

interface SupplierCreateFormValues {
  code: string;
  name: string;
  taxCode?: string;
  contactName?: string;
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
}

export const SupplierCreatePage: React.FC = () => {
  const permissions = useSessionPermissions();
  const canCreate = permissions.includes('supplier:create');
  const navigate = useNavigate();
  const goBack = useNavigateBack('/suppliers');

  const [form] = Form.useForm<SupplierCreateFormValues>();
  const [errorMsg, setErrorMsg] = useState('');
  const [createSupplier, { isLoading }] = useCreateSupplierMutation();

  if (!canCreate) {
    return (
      <PageContainer>
        <Result
          status="403"
          title="Truy cập bị từ chối"
          subTitle="Chỉ Kế toán hoặc vai trò có quyền tạo nhà cung cấp mới được phép thực hiện thao tác này."
          extra={
            <Button variant="outline" icon={<ArrowLeftOutlined />} onClick={goBack}>
              Quay lại
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const handleSubmit = async (values: SupplierCreateFormValues) => {
    setErrorMsg('');
    try {
      const payload: CreateSupplierInput = {
        code: values.code.trim().toUpperCase(),
        name: values.name.trim(),
        taxCode: values.taxCode?.trim() || undefined,
        contactName: values.contactName?.trim() || undefined,
        phone: values.phone?.trim() || undefined,
        email: values.email?.trim() || undefined,
        address: values.address?.trim() || undefined,
        notes: values.notes?.trim() || undefined,
      };

      const res = await createSupplier(payload).unwrap();
      message.success(`Đã thêm nhà cung cấp "${res.data.name}" (${res.data.code}) thành công.`);
      navigate(`/suppliers/${res.data.id}`);
    } catch (err: unknown) {
      const apiErr = err as { status?: number; data?: Partial<ApiResponse<unknown>> };
      const messageText = apiErr?.data?.message || '';
      const isDuplicateCode =
        apiErr?.data?.code === 'ERR-CORE-409-002' ||
        apiErr?.status === 409 ||
        /E11000|duplicate key/i.test(messageText);

      if (isDuplicateCode) {
        form.setFields([
          {
            name: 'code',
            errors: ['Mã nhà cung cấp này đã tồn tại trong hệ thống. Vui lòng chọn mã khác.'],
          },
        ]);
        return;
      }

      const fieldErrors = apiErr?.data?.fieldErrors ?? [];
      const mappedFields = fieldErrors
        .filter(({ path }) => path.startsWith('body.'))
        .map(({ path, message: fieldMsg }) => ({
          name: path.slice(5) as keyof SupplierCreateFormValues,
          errors: [fieldMsg],
        }));

      if (mappedFields.length > 0) {
        form.setFields(mappedFields);
      }

      if (messageText) {
        setErrorMsg(messageText);
      } else if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Đã xảy ra lỗi khi tạo nhà cung cấp.');
      }
    }
  };

  return (
    <PageContainer>
      <PageHeader
        title="Thêm nhà cung cấp"
        icon={<ShopOutlined />}
        subtitle="Khai báo thông tin nhà cung cấp mới để sử dụng khi lập đơn mua hàng."
        breadcrumbItems={[
          { title: 'Nhà cung cấp', path: '/suppliers' },
          'Thêm mới',
        ]}
        extra={
          <Button variant="outline" icon={<ArrowLeftOutlined />} onClick={goBack}>
            Quay lại
          </Button>
        }
      />

      {errorMsg && <Alert type="error" message={errorMsg} showIcon />}

      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        disabled={isLoading}
        validateTrigger={['onBlur', 'onSubmit']}
        scrollToFirstError={{ focus: true }}
        className="space-y-6"
      >
        <Card className="p-6 space-y-4">
          <h2 className="border-b border-border-divider pb-3 text-lg font-semibold text-text-main">
            Thông tin chung
          </h2>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Form.Item
              name="code"
              label="Mã nhà cung cấp"
              extra="Tự động viết hoa và không đổi được sau khi lưu."
              rules={[
                { required: true, whitespace: true, message: 'Nhập mã nhà cung cấp.' },
                {
                  max: SUPPLIER_FIELD_LIMITS.codeMax,
                  message: `Tối đa ${SUPPLIER_FIELD_LIMITS.codeMax} ký tự.`,
                },
              ]}
            >
              <Input
                maxLength={SUPPLIER_FIELD_LIMITS.codeMax}
                placeholder="SUP-VIG01"
                className="font-mono uppercase"
                autoComplete="off"
              />
            </Form.Item>

            <Form.Item
              name="name"
              label="Tên nhà cung cấp"
              rules={[
                { required: true, whitespace: true, message: 'Nhập tên nhà cung cấp.' },
                {
                  max: SUPPLIER_FIELD_LIMITS.nameMax,
                  message: `Tối đa ${SUPPLIER_FIELD_LIMITS.nameMax} ký tự.`,
                },
              ]}
            >
              <Input
                maxLength={SUPPLIER_FIELD_LIMITS.nameMax}
                placeholder="Công ty Cổ phần Viglacera Hà Nội..."
                autoComplete="organization"
              />
            </Form.Item>
          </div>
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="border-b border-border-divider pb-3 text-lg font-semibold text-text-main">
            Thông tin thuế & liên hệ
          </h2>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Form.Item
              name="taxCode"
              label="Mã số thuế"
              rules={[
                {
                  max: SUPPLIER_FIELD_LIMITS.taxCodeMax,
                  message: `Tối đa ${SUPPLIER_FIELD_LIMITS.taxCodeMax} ký tự.`,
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
              label="Người đại diện / Liên hệ"
              rules={[
                {
                  max: SUPPLIER_FIELD_LIMITS.contactNameMax,
                  message: `Tối đa ${SUPPLIER_FIELD_LIMITS.contactNameMax} ký tự.`,
                },
              ]}
            >
              <Input
                maxLength={SUPPLIER_FIELD_LIMITS.contactNameMax}
                placeholder="Họ tên người đại diện kinh doanh..."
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
                  message: `Tối đa ${SUPPLIER_FIELD_LIMITS.phoneMax} ký tự.`,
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
                  message: `Tối đa ${SUPPLIER_FIELD_LIMITS.emailMax} ký tự.`,
                },
                {
                  validator(_, value) {
                    const trimmed = typeof value === 'string' ? value.trim() : '';
                    if (!trimmed || SUPPLIER_EMAIL_REGEX.test(trimmed)) {
                      return Promise.resolve();
                    }
                    return Promise.reject(new Error('Email không đúng định dạng.'));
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
                message: `Tối đa ${SUPPLIER_FIELD_LIMITS.addressMax} ký tự.`,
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
                message: `Tối đa ${SUPPLIER_FIELD_LIMITS.notesMax} ký tự.`,
              },
            ]}
          >
            <Input.TextArea
              rows={3}
              maxLength={SUPPLIER_FIELD_LIMITS.notesMax}
              placeholder="Điều kiện giao hàng, đầu mối liên hệ hoặc lưu ý khác..."
            />
          </Form.Item>
        </Card>

        <div className="flex flex-col-reverse justify-end gap-2 pt-2 md:flex-row">
          <Button
            variant="outline"
            leftIcon={<CloseOutlined />}
            disabled={isLoading}
            onClick={goBack}
            className="w-full md:w-auto"
          >
            Hủy
          </Button>
          <Button
            type="primary"
            htmlType="submit"
            leftIcon={<SaveOutlined />}
            loading={isLoading}
            className="w-full md:w-auto"
          >
            Lưu
          </Button>
        </div>
      </Form>
    </PageContainer>
  );
};

export default SupplierCreatePage;
