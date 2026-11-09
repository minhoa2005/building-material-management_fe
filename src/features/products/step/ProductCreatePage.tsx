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

const validateDimension = (label: string, pairFieldName?: string, pairLabel?: string) => {
  return ({ getFieldValue }: { getFieldValue: (name: string) => unknown }) => ({
    validator(_: unknown, value: unknown) {
      const hasValue = value !== undefined && value !== null && String(value).trim() !== '';

      if (pairFieldName && pairLabel) {
        const pairVal = getFieldValue(pairFieldName);
        const hasPair = pairVal !== undefined && pairVal !== null && String(pairVal).trim() !== '';

        if (!hasValue && hasPair) {
          return Promise.reject(
            new Error(`Vui lòng nhập ${label.toLowerCase()} khi đã nhập ${pairLabel.toLowerCase()}.`)
          );
        }
      }

      if (hasValue) {
        const strVal = String(value).trim();
        const normalizedVal = strVal.replace(',', '.');
        const num = Number(normalizedVal);

        if (!/^\d+(?:\.\d+)?$/.test(normalizedVal) || isNaN(num) || num <= 0) {
          return Promise.reject(new Error(`${label} phải là số dương lớn hơn 0.`));
        }

        const parts = normalizedVal.split('.');
        if (parts[1] && parts[1].length > 6) {
          return Promise.reject(new Error(`${label} chỉ được tối đa 6 chữ số phần thập phân.`));
        }
      }

      return Promise.resolve();
    },
  });
};

const formatDimensionString = (val: unknown): string | undefined => {
  if (val === undefined || val === null) return undefined;
  const s = String(val).trim().replace(',', '.');
  return s !== '' ? s : undefined;
};

export const ProductCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const role = useCurrentRole();
  const isOwner = role === 'owner';

  const [form] = Form.useForm();
  const [errorMsg, setErrorMsg] = useState('');

  const { data: optionsData, isLoading: isLoadingOptions } = useGetProductOptionsQuery();
  const [createProduct, { isLoading }] = useCreateProductMutation();

  const uoms = optionsData?.data?.uoms || [];
  const categories = optionsData?.data?.categories || [];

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

      const payload: CreateProductInput = {
        sku: values.sku.trim().toUpperCase(),
        name: values.name.trim(),
        baseUnit: values.baseUnit,
        wholeBaseUnits: Boolean(values.wholeBaseUnits),
        lengthMm: formatDimensionString(values.lengthMm),
        widthMm: formatDimensionString(values.widthMm),
        thicknessMm: formatDimensionString(values.thicknessMm),
        categoryId: values.categoryId,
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
      // If client-side validation failed via validateFields(), error messages are already rendered beneath fields
      if (err && typeof err === 'object' && 'errorFields' in err) {
        return;
      }

      const apiErr = err as {
        data?: {
          message?: string;
          code?: string;
          fieldErrors?: Array<{ path?: string; field?: string; message: string }>;
        };
      };

      // 1. Backend validation field errors (e.g. from Zod validate middleware)
      if (Array.isArray(apiErr?.data?.fieldErrors) && apiErr.data.fieldErrors.length > 0) {
        const fieldErrorMap: Record<string, string[]> = {};
        const unhandledErrors: string[] = [];

        for (const item of apiErr.data.fieldErrors) {
          const rawPath = item.path || item.field || '';
          const fieldName = rawPath.replace(/^(body|query|params)\./, '');
          if (fieldName) {
            if (!fieldErrorMap[fieldName]) {
              fieldErrorMap[fieldName] = [];
            }
            fieldErrorMap[fieldName].push(item.message);
          } else if (item.message) {
            unhandledErrors.push(item.message);
          }
        }

        const fieldsToSet = Object.entries(fieldErrorMap).map(([name, errors]) => ({
          name,
          errors,
        }));

        if (fieldsToSet.length > 0) {
          form.setFields(fieldsToSet);
        }
        if (unhandledErrors.length > 0) {
          setErrorMsg(unhandledErrors.join('; '));
        }
        return;
      }

      // 2. Duplicate SKU error
      if (
        apiErr?.data?.code === 'ERR-CORE-409-002' ||
        (apiErr?.data?.message && /sku.*(tồn tại|duplicate|already exists)/i.test(apiErr.data.message))
      ) {
        form.setFields([
          {
            name: 'sku',
            errors: ['Mã SKU này đã tồn tại trong hệ thống. Vui lòng chọn SKU khác.'],
          },
        ]);
        return;
      }

      // 3. Base UOM error
      if (apiErr?.data?.message && /đơn vị (tính|gốc)/i.test(apiErr.data.message)) {
        form.setFields([
          {
            name: 'baseUnit',
            errors: [apiErr.data.message],
          },
        ]);
        return;
      }

      // 4. Fallback general error
      if (apiErr?.data?.message) {
        setErrorMsg(apiErr.data.message);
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
            1. Thông tin định danh &amp; Đơn vị tính cơ sở
          </h3>

          <div className="grid gap-4 sm:grid-cols-2">
            <Form.Item
              name="sku"
              label="Mã SKU (*)"
              rules={[
                { required: true, whitespace: true, message: 'Vui lòng nhập mã SKU sản phẩm.' },
                { max: 60, message: 'Mã SKU tối đa 60 ký tự.' },
              ]}
            >
              <Input placeholder="GAC-6060-VIG01" className="font-mono uppercase" />
            </Form.Item>

            <Form.Item
              name="name"
              label="Tên sản phẩm (*)"
              rules={[
                { required: true, whitespace: true, message: 'Vui lòng nhập tên sản phẩm.' },
                { max: 200, message: 'Tên sản phẩm tối đa 200 ký tự.' },
              ]}
            >
              <Input placeholder="Gạch Men Ceramic Viglacera 60x60 Vân Đá..." />
            </Form.Item>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Form.Item
              name="baseUnit"
              label="Đơn vị tính gốc (*)"
              rules={[{ required: true, message: 'Vui lòng chọn đơn vị tính gốc.' }]}
            >
              <Select
                placeholder="Chọn đơn vị gốc (Viên, Mét vuông...)"
                loading={isLoadingOptions}
                options={uoms.map((u) => ({
                  value: u.code,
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
            <Form.Item
              name="lengthMm"
              label="Chiều dài (mm)"
              dependencies={['widthMm']}
              rules={[validateDimension('Chiều dài', 'widthMm', 'Chiều rộng')]}
            >
              <Input inputMode="decimal" placeholder="600" className="font-mono" />
            </Form.Item>

            <Form.Item
              name="widthMm"
              label="Chiều rộng (mm)"
              dependencies={['lengthMm']}
              rules={[validateDimension('Chiều rộng', 'lengthMm', 'Chiều dài')]}
            >
              <Input inputMode="decimal" placeholder="600" className="font-mono" />
            </Form.Item>

            <Form.Item
              name="thicknessMm"
              label="Độ dày (mm)"
              rules={[validateDimension('Độ dày')]}
            >
              <Input inputMode="decimal" placeholder="9.5" className="font-mono" />
            </Form.Item>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Form.Item
              name="categoryId"
              label="Phân loại gạch (*)"
              rules={[{ required: true, message: 'Vui lòng chọn danh mục sản phẩm.' }]}
            >
              <Select
                placeholder="Chọn danh mục"
                loading={isLoadingOptions}
                notFoundContent="Không có danh mục đang hoạt động"
                options={categories.map(({ id, name }) => ({ value: id, label: name }))}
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
            <Form.Item
              name="brand"
              label="Thương hiệu"
              rules={[{ max: 100, message: 'Thương hiệu tối đa 100 ký tự.' }]}
            >
              <Input placeholder="Viglacera, Prime, Đồng Tâm, Taicera..." />
            </Form.Item>

            <Form.Item
              name="origin"
              label="Xuất xứ"
              rules={[{ max: 100, message: 'Xuất xứ tối đa 100 ký tự.' }]}
            >
              <Input placeholder="Việt Nam, Ấn Độ, Tây Ban Nha..." />
            </Form.Item>
          </div>

          <Form.Item
            name="description"
            label="Mô tả chi tiết"
            rules={[{ max: 2000, message: 'Mô tả chi tiết tối đa 2000 ký tự.' }]}
          >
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
