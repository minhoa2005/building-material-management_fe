import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShopOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { useCurrentRole } from '@shared/hooks';
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  PageHeader,
  Result,
  message,
} from '@shared/ui';
import {
  useCreateSupplierMutation,
  type CreateSupplierInput,
} from '@features/suppliers/api/suppliersApi';

export const SupplierCreatePage: React.FC = () => {
  const role = useCurrentRole();
  const navigate = useNavigate();
  const isAccountant = role === 'accountant';

  const [form] = Form.useForm();
  const [errorMsg, setErrorMsg] = useState('');
  const [createSupplier, { isLoading }] = useCreateSupplierMutation();

  if (!isAccountant) {
    return (
      <div className="w-full min-w-0 space-y-6 p-6">
        <Result
          status="403"
          title="Truy cập bị từ chối"
          subTitle="Chỉ nhân viên Kế toán (Accountant) mới có quyền tạo hồ sơ nhà cung cấp mới theo quy trình nghiệp vụ."
        />
      </div>
    );
  }

  const handleSubmit = async () => {
    setErrorMsg('');
    try {
      const values = await form.validateFields();

      const payload: CreateSupplierInput = {
        code: values.code.trim().toUpperCase(),
        name: values.name.trim(),
        taxCode: values.taxCode?.trim() || undefined,
        contactPerson: values.contactPerson?.trim() || undefined,
        phone: values.phone?.trim() || undefined,
        email: values.email?.trim() || undefined,
        address: values.address?.trim() || undefined,
        notes: values.notes?.trim() || undefined,
      };

      const res = await createSupplier(payload).unwrap();
      message.success(`Đã tạo nhà cung cấp "${res.data.name}" (${res.data.code}) thành công (Phiên bản 1).`);
      navigate(`/suppliers/${res.data.id}`);
    } catch (err: unknown) {
      const apiErr = err as { data?: { message?: string; code?: string } };
      if (apiErr?.data?.message) {
        setErrorMsg(
          apiErr.data.code === 'ERR-CORE-409-002'
            ? 'Mã nhà cung cấp này đã tồn tại trong hệ thống. Vui lòng chọn mã khác.'
            : apiErr.data.message
        );
      } else if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Đã xảy ra lỗi khi tạo nhà cung cấp.');
      }
    }
  };

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate('/suppliers')}
        >
          Quay lại danh sách
        </Button>
      </div>

      <PageHeader
        title="Tạo Nhà Cung Cấp Mới"
        icon={<ShopOutlined />}
        breadcrumbItems={[
          { title: 'Nhà Cung Cấp', path: '/suppliers' },
          'Tạo mới',
        ]}
      />

      {errorMsg && <Alert type="error" message={errorMsg} showIcon />}

      <Form form={form} layout="vertical" className="space-y-6">
        <Card className="p-5 space-y-4">
          <h3 className="text-base font-semibold text-text-main border-b border-border-divider pb-2">
            1. Thông tin pháp lý bắt buộc
          </h3>

          <div className="grid gap-4 sm:grid-cols-2">
            <Form.Item
              name="code"
              label="Mã nhà cung cấp (*)"
              rules={[
                { required: true, whitespace: true, message: 'Nhập mã nhà cung cấp.' },
                { max: 30, message: 'Tối đa 30 ký tự.' },
              ]}
              extra="Tự động chuẩn hóa viết hoa, không khoảng trắng (Ví dụ: SUP-VIG01)."
            >
              <Input placeholder="SUP-VIG01" className="font-mono uppercase" />
            </Form.Item>

            <Form.Item
              name="name"
              label="Tên nhà cung cấp (*)"
              rules={[
                { required: true, whitespace: true, message: 'Nhập tên nhà cung cấp.' },
                { max: 200, message: 'Tối đa 200 ký tự.' },
              ]}
            >
              <Input placeholder="Công ty Cổ phần Viglacera Hà Nội..." />
            </Form.Item>
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <h3 className="text-base font-semibold text-text-main border-b border-border-divider pb-2">
            2. Thông tin thuế & Liên hệ
          </h3>

          <div className="grid gap-4 sm:grid-cols-2">
            <Form.Item name="taxCode" label="Mã số thuế (MST)">
              <Input placeholder="0101234567" className="font-mono" />
            </Form.Item>

            <Form.Item name="contactPerson" label="Người đại diện / Liên hệ">
              <Input placeholder="Họ tên người đại diện kinh doanh..." />
            </Form.Item>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Form.Item name="phone" label="Số điện thoại">
              <Input placeholder="0912 345 678" className="font-mono" />
            </Form.Item>

            <Form.Item
              name="email"
              label="Email liên hệ"
              rules={[{ type: 'email', message: 'Email không đúng định dạng.' }]}
            >
              <Input placeholder="contact@supplier.vn" />
            </Form.Item>
          </div>

          <Form.Item name="address" label="Địa chỉ trụ sở / kho xuất hàng">
            <Input.TextArea rows={2} placeholder="Số nhà, đường, khu công nghiệp, tỉnh/thành..." />
          </Form.Item>

          <Form.Item name="notes" label="Ghi chú nghiệp vụ">
            <Input.TextArea rows={2} placeholder="Điều kiện giao nhận, chiết khấu hoặc thông tin bổ trợ..." />
          </Form.Item>
        </Card>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="outline" onClick={() => navigate('/suppliers')}>
            Hủy bỏ
          </Button>
          <Button type="primary" loading={isLoading} onClick={handleSubmit}>
            Lưu nhà cung cấp (Version 1)
          </Button>
        </div>
      </Form>
    </div>
  );
};

export default SupplierCreatePage;
