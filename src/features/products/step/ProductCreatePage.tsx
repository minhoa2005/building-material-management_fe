import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppstoreAddOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { useCurrentRole } from '@shared/hooks';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Form,
  Input,
  PageHeader,
  Result,
  Select,
  message,
} from '@shared/ui';
import {
  useCreateProductMutation,
  useGetProductOptionsQuery,
  type CreateProductInput,
} from '@features/products/api/productsApi';

export const ProductCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const role = useCurrentRole();
  const isOwner = role === 'owner';

  const [form] = Form.useForm();
  const [errorMsg, setErrorMsg] = useState('');

  const { data: optionsData, isLoading: isLoadingOptions } = useGetProductOptionsQuery();
  const [createProduct, { isLoading }] = useCreateProductMutation();

  const uoms = optionsData?.data?.uoms || [];

  if (!isOwner) {
    return (
      <Result
        status="403"
        title="Không có quyền truy cập"
        subTitle="Chỉ Chủ cửa hàng (Owner) mới có quyền tạo sản phẩm mới vào danh mục."
      />
    );
  }

  const handleSubmit = async () => {
    setErrorMsg('');
    try {
      const values = await form.validateFields();

      const lengthMm = values.lengthMm ? Number(values.lengthMm) : undefined;
      const widthMm = values.widthMm ? Number(values.widthMm) : undefined;
      const thicknessMm = values.thicknessMm ? Number(values.thicknessMm) : undefined;

      if ((lengthMm && !widthMm) || (!lengthMm && widthMm)) {
        setErrorMsg('Chiều dài và chiều rộng phải cùng được nhập hoặc cùng để trống.');
        return;
      }

      if (lengthMm && lengthMm <= 0) {
        setErrorMsg('Chiều dài phải lớn hơn 0.');
        return;
      }
      if (widthMm && widthMm <= 0) {
        setErrorMsg('Chiều rộng phải lớn hơn 0.');
        return;
      }
      if (thicknessMm && thicknessMm <= 0) {
        setErrorMsg('Độ dày phải lớn hơn 0.');
        return;
      }

      const payload: CreateProductInput = {
        sku: values.sku.trim().toUpperCase(),
        name: values.name.trim(),
        baseUomId: values.baseUomId,
        wholeBaseUnits: Boolean(values.wholeBaseUnits),
        lengthMm,
        widthMm,
        thicknessMm,
        category: values.category?.trim() || undefined,
        brand: values.brand?.trim() || undefined,
        material: values.material?.trim() || undefined,
        surface: values.surface?.trim() || undefined,
        origin: values.origin?.trim() || undefined,
        description: values.description?.trim() || undefined,
      };

      const res = await createProduct(payload).unwrap();
      message.success('Đã tạo sản phẩm mới thành công (Phiên bản 1).');
      navigate(`/products/${res.data.id}`);
    } catch (err: unknown) {
      const apiErr = err as { data?: { message?: string; code?: string } };
      if (apiErr?.data?.message) {
        setErrorMsg(
          apiErr.data.code === 'ERR-CORE-409-002'
            ? 'Mã SKU này đã tồn tại trong hệ thống. Vui lòng chọn SKU khác.'
            : apiErr.data.message
        );
      } else if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Đã xảy ra lỗi khi tạo sản phẩm.');
      }
    }
  };

  return (
    <div className="w-full min-w-0 space-y-6 p-6">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate('/products')}
        >
          Quay lại danh sách
        </Button>
      </div>

      <PageHeader
        title="Tạo sản phẩm gạch mới"
        icon={<AppstoreAddOutlined />}
        breadcrumbItems={[
          { title: 'Sản phẩm & SKU', path: '/products' },
          'Tạo mới',
        ]}
      />

      {errorMsg && <Alert type="error" message={errorMsg} showIcon />}

      <Form
        form={form}
        layout="vertical"
        initialValues={{
          wholeBaseUnits: true,
        }}
        className="space-y-6"
      >
        <Card className="p-5 space-y-4">
          <h3 className="text-base font-semibold text-text-main border-b border-border-divider pb-2">
            1. Thông tin định danh & Đơn vị tính cơ sở
          </h3>

          <div className="grid gap-4 sm:grid-cols-2">
            <Form.Item
              name="sku"
              label="Mã SKU (*)"
              rules={[
                { required: true, whitespace: true, message: 'Nhập mã SKU sản phẩm.' },
                { max: 40, message: 'Tối đa 40 ký tự.' },
              ]}
              extra="Hệ thống tự động chuẩn hóa viết hoa (Ví dụ: GAC-6060-VIG01)."
            >
              <Input placeholder="GAC-6060-01" className="font-mono uppercase" />
            </Form.Item>

            <Form.Item
              name="name"
              label="Tên sản phẩm (*)"
              rules={[
                { required: true, whitespace: true, message: 'Nhập tên sản phẩm.' },
                { max: 200, message: 'Tối đa 200 ký tự.' },
              ]}
            >
              <Input placeholder="Gạch Men Ceramic Viglacera 60x60 Vân Đá..." />
            </Form.Item>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Form.Item
              name="baseUomId"
              label="Đơn vị tính gốc (*)"
              rules={[{ required: true, message: 'Chọn đơn vị tính gốc.' }]}
              extra="Đơn vị nhỏ nhất để kiểm soát tồn kho (mặc định sẽ tạo quy cách hệ số 1)."
            >
              <Select
                placeholder="Chọn đơn vị gốc (Viên, Mét vuông...)"
                loading={isLoadingOptions}
                options={uoms.map((u) => ({
                  value: u.id,
                  label: `${u.name} (${u.code})`,
                }))}
              />
            </Form.Item>

            <div className="flex items-center pt-8">
              <Form.Item name="wholeBaseUnits" valuePropName="checked" className="m-0">
                <Checkbox>
                  Đơn vị nguyên chiếc (không chia lẻ, ví dụ: Viên)
                </Checkbox>
              </Form.Item>
            </div>
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <h3 className="text-base font-semibold text-text-main border-b border-border-divider pb-2">
            2. Thuộc tính kỹ thuật gạch (Tùy chọn, điền đúng thực tế)
          </h3>

          <div className="grid gap-4 sm:grid-cols-3">
            <Form.Item name="lengthMm" label="Chiều dài (mm)">
              <Input type="number" min="1" placeholder="600" className="font-mono" />
            </Form.Item>

            <Form.Item name="widthMm" label="Chiều rộng (mm)">
              <Input type="number" min="1" placeholder="600" className="font-mono" />
            </Form.Item>

            <Form.Item name="thicknessMm" label="Độ dày (mm)">
              <Input type="number" min="0.1" step="0.1" placeholder="9.5" className="font-mono" />
            </Form.Item>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Form.Item name="category" label="Phân loại gạch">
              <Select
                allowClear
                placeholder="Chọn danh mục"
                options={[
                  { value: 'Gạch lát nền', label: 'Gạch lát nền' },
                  { value: 'Gạch ốp tường', label: 'Gạch ốp tường' },
                  { value: 'Gạch trang trí', label: 'Gạch trang trí' },
                  { value: 'Gạch ngoại thất', label: 'Gạch ngoại thất' },
                ]}
              />
            </Form.Item>

            <Form.Item name="material" label="Chất liệu xương gạch">
              <Select
                allowClear
                placeholder="Chọn chất liệu"
                options={[
                  { value: 'Ceramic', label: 'Ceramic' },
                  { value: 'Granite', label: 'Granite' },
                  { value: 'Porcelain', label: 'Porcelain' },
                  { value: 'Bán sứ', label: 'Bán sứ' },
                ]}
              />
            </Form.Item>

            <Form.Item name="surface" label="Bề mặt men">
              <Select
                allowClear
                placeholder="Chọn bề mặt"
                options={[
                  { value: 'Men bóng Nano', label: 'Men bóng Nano' },
                  { value: 'Men mờ (Matt)', label: 'Men mờ (Matt)' },
                  { value: 'Nhám chống trơn', label: 'Nhám chống trơn' },
                  { value: 'Bán bóng (Lappato)', label: 'Bán bóng (Lappato)' },
                ]}
              />
            </Form.Item>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Form.Item name="brand" label="Thương hiệu">
              <Input placeholder="Viglacera, Prime, Đồng Tâm, Taicera..." />
            </Form.Item>

            <Form.Item name="origin" label="Xuất xứ">
              <Input placeholder="Việt Nam, Ấn Độ, Tây Ban Nha..." />
            </Form.Item>
          </div>

          <Form.Item name="description" label="Mô tả chi tiết">
            <Input.TextArea rows={3} placeholder="Mô tả công năng, ứng dụng lát phòng khách, phòng tắm..." />
          </Form.Item>
        </Card>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="outline" onClick={() => navigate('/products')}>
            Hủy bỏ
          </Button>
          <Button type="primary" loading={isLoading} onClick={handleSubmit}>
            Lưu sản phẩm (Version 1)
          </Button>
        </div>
      </Form>
    </div>
  );
};

export default ProductCreatePage;
