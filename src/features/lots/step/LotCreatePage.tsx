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

      if (identificationStatus === 'VERIFIED') {
        let hasCustomError = false;
        if (!values.tone?.trim()) {
          form.setFields([{ name: 'tone', errors: ['Bắt buộc nhập Tone màu khi lô đã xác minh.'] }]);
          hasCustomError = true;
        }
        if (!values.calibre?.trim()) {
          form.setFields([{ name: 'calibre', errors: ['Bắt buộc nhập Cỡ kích thước khi lô đã xác minh.'] }]);
          hasCustomError = true;
        }
        if (!values.verificationReference?.trim()) {
          form.setFields([{ name: 'verificationReference', errors: ['Bắt buộc nhập căn cứ xác minh văn bản.'] }]);
          hasCustomError = true;
        }
        if (hasCustomError) return;
      }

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
        tone: values.tone?.trim() || (identificationStatus === 'UNKNOWN' ? 'UNKNOWN' : ''),
        calibre: values.calibre?.trim() || (identificationStatus === 'UNKNOWN' ? 'UNKNOWN' : ''),
        identificationStatus,
        manufacturedOn: values.manufacturedOn || undefined,
        verificationReference: values.verificationReference?.trim() || undefined,
        notes: values.notes?.trim() || undefined,
      };

      const res = await createLot(payload).unwrap();
      message.success(`Đã tạo định danh lô hàng thành công (Phiên bản 1).`);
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
            errors: ['Định danh lô hàng (Sản phẩm + Lô NSX + Tone + Calibre) đã tồn tại trong hệ thống.'],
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
            2. Trạng thái xác minh & Thuộc tính mẻ nung (Tone / Cỡ)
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
                  VERIFIED (Đã xác minh đầy đủ Tone, Cỡ và căn cứ thực tế)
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

          <div className="grid gap-4 sm:grid-cols-3 pt-3">
            <Form.Item
              name="tone"
              label={`Sắc độ / Tone màu ${identificationStatus === 'VERIFIED' ? '(*)' : ''}`}
              rules={[
                {
                  required: identificationStatus === 'VERIFIED',
                  message: 'Tone màu là bắt buộc với lô VERIFIED.',
                },
              ]}
            >
              <Input placeholder="Ví dụ: A1, B2, T01..." className="font-mono" />
            </Form.Item>

            <Form.Item
              name="calibre"
              label={`Cỡ kích thước thực tế (Calibre) ${identificationStatus === 'VERIFIED' ? '(*)' : ''}`}
              rules={[
                {
                  required: identificationStatus === 'VERIFIED',
                  message: 'Cỡ kích thước (Calibre) là bắt buộc với lô VERIFIED.',
                },
              ]}
            >
              <Input placeholder="Ví dụ: 01, 02..." className="font-mono" />
            </Form.Item>

            <Form.Item name="manufacturedOn" label="Ngày sản xuất (NSX)">
              <Input type="date" />
            </Form.Item>
          </div>

          <Form.Item
            name="verificationReference"
            label={`Căn cứ xác minh văn bản ${identificationStatus === 'VERIFIED' ? '(*)' : ''}`}
            rules={[
              {
                required: identificationStatus === 'VERIFIED',
                whitespace: true,
                message: 'Bắt buộc nhập căn cứ xác minh văn bản cho lô VERIFIED.',
              },
            ]}
          >
            <Input.TextArea
              rows={2}
              maxLength={500}
              showCount
              placeholder="Ghi rõ số tem nhãn pallet, số biên bản giao nhận kiểm hàng hoặc phiếu xuất xưởng NSX..."
            />
          </Form.Item>

          <Form.Item name="notes" label="Ghi chú nội bộ lô hàng">
            <Input.TextArea rows={2} maxLength={500} placeholder="Ghi chú thêm về quy cách đóng gói, ngoại quan..." />
          </Form.Item>
        </Card>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="outline" onClick={() => navigate('/lots')}>
            Hủy bỏ
          </Button>
          <Button type="primary" loading={isLoading} onClick={handleSubmit}>
            Lưu định danh lô (Version 1)
          </Button>
        </div>
      </Form>
    </div>
  );
};

export default LotCreatePage;
