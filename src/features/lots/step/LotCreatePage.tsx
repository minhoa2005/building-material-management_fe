import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarcodeOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { useCurrentRole } from '@shared/hooks';
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  PageHeader,
  Result,
  Select,
  message,
} from '@shared/ui';
import {
  useCreateLotMutation,
  type CreateLotInput,
} from '@features/lots/api/lotsApi';
import { useGetProductsQuery } from '@features/products/api/productsApi';

export const LotCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const role = useCurrentRole();
  const canCreate = role === 'owner' || role === 'warehouse';

  const [form] = Form.useForm();
  const [errorMsg, setErrorMsg] = useState('');
  const [identificationStatus, setIdentificationStatus] = useState<'VERIFIED' | 'UNKNOWN'>('VERIFIED');

  const { data: productsData, isLoading: isLoadingProducts } = useGetProductsQuery({
    isActive: true,
    limit: 100,
  });
  const [createLot, { isLoading }] = useCreateLotMutation();

  const products = productsData?.data?.items || [];

  if (!canCreate) {
    return (
      <Result
        status="403"
        title="Không có quyền truy cập"
        subTitle="Chỉ Chủ cửa hàng (Owner) hoặc Nhân viên kho (Warehouse) mới có quyền tạo định danh lô hàng."
      />
    );
  }

  const handleSubmit = async () => {
    setErrorMsg('');
    try {
      const values = await form.validateFields();

      if (values.manufacturedOn) {
        const selectedDate = new Date(values.manufacturedOn);
        if (selectedDate > new Date()) {
          form.setFields([{ name: 'manufacturedOn', errors: ['Ngày sản xuất không được vượt quá ngày hiện tại.'] }]);
          return;
        }
      }

      const payload: CreateLotInput = {
        productId: values.productId,
        manufacturerLot: values.manufacturerLot.trim(),
        identificationStatus,
        manufacturedOn: values.manufacturedOn || undefined,
        piecesPerCarton: Number(values.piecesPerCarton),
        cartonLengthMm: String(values.cartonLengthMm).trim(),
        cartonWidthMm: String(values.cartonWidthMm).trim(),
        cartonHeightMm: String(values.cartonHeightMm).trim(),
      };

      const res = await createLot(payload).unwrap();
      message.success('Đã tạo lô hàng thành công.');
      navigate(`/lots/${res.data.id}`);
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'errorFields' in err) {
        return;
      }

      const apiErr = err as { data?: { message?: string; code?: string } };
      if (apiErr?.data?.code === 'ERR-CORE-409-002') {
        form.setFields([
          {
            name: 'manufacturerLot',
            errors: ['Số lô nhà máy này đã tồn tại cho sản phẩm đã chọn.'],
          },
        ]);
        return;
      }

      if (apiErr?.data?.message) {
        setErrorMsg(apiErr.data.message);
      } else if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Đã xảy ra lỗi khi tạo lô hàng.');
      }
    }
  };

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate('/lots')}
        >
          Quay lại danh sách
        </Button>
      </div>

      <PageHeader
        title="Tạo định danh lô hàng mới"
        icon={<BarcodeOutlined />}
        breadcrumbItems={[
          { title: 'Lô hàng', path: '/lots' },
          'Tạo mới',
        ]}
      />

      {errorMsg && <Alert type="error" message={errorMsg} showIcon />}

      <Form
        form={form}
        layout="vertical"
        initialValues={{
          identificationStatus: 'VERIFIED',
        }}
        className="space-y-6"
      >
        <Card className="p-5 space-y-4">
          <h3 className="text-base font-semibold text-text-main border-b border-border-divider pb-2">
            1. Sản phẩm & Lô sản xuất nhà máy
          </h3>

          <div className="grid gap-4 sm:grid-cols-2">
            <Form.Item
              name="productId"
              label="Sản phẩm gạch áp dụng (*)"
              rules={[{ required: true, message: 'Vui lòng chọn sản phẩm đang kinh doanh.' }]}
            >
              <Select
                showSearch
                placeholder="Tìm SKU hoặc tên sản phẩm..."
                loading={isLoadingProducts}
                optionFilterProp="label"
                options={products.map((p) => ({
                  value: p.id,
                  label: `${p.sku} - ${p.name}`,
                }))}
              />
            </Form.Item>

            <Form.Item
              name="manufacturerLot"
              label="Số lô nhà máy / Lô NSX (*)"
              rules={[
                { required: true, whitespace: true, message: 'Nhập số lô do nhà máy in trên vỏ bao bì.' },
                { max: 100, message: 'Tối đa 100 ký tự.' },
              ]}
            >
              <Input placeholder="Ví dụ: L2611-A01, BATCH-99..." className="font-mono uppercase" />
            </Form.Item>
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <h3 className="text-base font-semibold text-text-main border-b border-border-divider pb-2">
            2. Trạng thái xác minh & Ngày sản xuất
          </h3>

          <div className="space-y-2">
            <label className="text-sm font-semibold text-text-main">
              Trạng thái xác minh (*):
            </label>
            <div className="flex gap-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="status"
                  value="VERIFIED"
                  checked={identificationStatus === 'VERIFIED'}
                  onChange={() => setIdentificationStatus('VERIFIED')}
                />
                <span className="text-sm font-medium text-status-success">
                  VERIFIED (Đã xác minh nhận diện và quy cách thùng)
                </span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="status"
                  value="UNKNOWN"
                  checked={identificationStatus === 'UNKNOWN'}
                  onChange={() => setIdentificationStatus('UNKNOWN')}
                />
                <span className="text-sm font-medium text-status-warning">
                  UNKNOWN (Chưa xác định rõ thông số thực tế)
                </span>
              </label>
            </div>
            <p className="text-xs text-text-secondary">
              Lưu ý: Lô ở trạng thái UNKNOWN sẽ không thể phân bổ (allocatable) vào các lệnh xuất bán cho đến khi được xác minh hoàn chỉnh.
            </p>
          </div>

          <Form.Item name="manufacturedOn" label="Ngày sản xuất (NSX)" className="sm:max-w-xs">
            <Input type="date" />
          </Form.Item>
        </Card>

        <Card className="p-5 space-y-4">
          <h3 className="text-base font-semibold text-text-main border-b border-border-divider pb-2">
            3. Quy cách thùng (carton)
          </h3>
          <p className="text-xs text-text-secondary">
            Mỗi thùng chứa một sản phẩm của một lô. Lô VERIFIED sẽ dùng số viên/thùng này để tạo hệ số quy đổi.
          </p>

          <div className="grid gap-4 sm:grid-cols-4">
            <Form.Item
              name="piecesPerCarton"
              label="Số viên / thùng (*)"
              rules={[
                { required: true, message: 'Nhập số viên mỗi thùng.' },
                { pattern: /^[1-9]\d*$/, message: 'Phải là số nguyên ≥ 1.' },
              ]}
            >
              <Input inputMode="numeric" placeholder="Ví dụ: 4" />
            </Form.Item>

            {(
              [
                ['cartonLengthMm', 'Dài thùng (mm)'],
                ['cartonWidthMm', 'Rộng thùng (mm)'],
                ['cartonHeightMm', 'Cao thùng (mm)'],
              ] as const
            ).map(([name, label]) => (
              <Form.Item
                key={name}
                name={name}
                label={`${label} (*)`}
                rules={[
                  { required: true, message: 'Bắt buộc nhập.' },
                  { pattern: /^\d+(\.\d{1,3})?$/, message: 'Số dương, tối đa 3 chữ số thập phân.' },
                  {
                    validator: (_, v) =>
                      v && Number(v) <= 0 ? Promise.reject(new Error('Phải lớn hơn 0.')) : Promise.resolve(),
                  },
                ]}
              >
                <Input inputMode="decimal" placeholder="Ví dụ: 620" />
              </Form.Item>
            ))}
          </div>
        </Card>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="outline" onClick={() => navigate('/lots')}>
            Hủy bỏ
          </Button>
          <Button type="primary" loading={isLoading} onClick={handleSubmit}>
            Lưu lô hàng
          </Button>
        </div>
      </Form>
    </div>
  );
};

export default LotCreatePage;
