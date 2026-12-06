import { usePackagingUnit } from '@shared/hooks/usePackagingUnit';
import { useStackingFields } from '../components/StackingFields';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarcodeOutlined, ArrowLeftOutlined, CloseOutlined, SaveOutlined } from '@ant-design/icons';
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
import { metreInputPattern, mToMm } from '@shared/lib/units';

export const LotCreatePage: React.FC = () => {
  const {name: packagingName} = usePackagingUnit();

  const navigate = useNavigate();
  const role = useCurrentRole();
  const canCreate = role === 'owner' || role === 'warehouse';

  const stacking = useStackingFields();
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
        subTitle="Chỉ Chủ cửa hàng hoặc Nhân viên kho mới có quyền thêm lô hàng."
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
        tone: values.tone?.trim() || undefined,
        calibre: values.calibre?.trim() || undefined,
        verificationReference: values.verificationReference?.trim() || undefined,
        notes: values.notes?.trim() || undefined,
        manufacturedOn: values.manufacturedOn || undefined,
        stacking: stacking.read(),
        piecesPerCarton: Number(values.piecesPerCarton),
        cartonLengthMm: mToMm(values.cartonLengthMm) ?? '',
        cartonWidthMm: mToMm(values.cartonWidthMm) ?? '',
        cartonHeightMm: mToMm(values.cartonHeightMm) ?? '',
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
          Quay lại
        </Button>
      </div>

      <PageHeader
        title="Thêm lô hàng"
        icon={<BarcodeOutlined />}
        breadcrumbItems={[
          { title: 'Lô hàng', path: '/lots' },
          'Thêm mới',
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
            1. Sản phẩm & Số lô nhà máy
          </h3>

          <div className="grid gap-4 sm:grid-cols-2">
            <Form.Item
              name="productId"
              label="Sản phẩm (*)"
              rules={[{ required: true, message: 'Vui lòng chọn sản phẩm đang bán.' }]}
            >
              <Select
                showSearch
                placeholder="Tìm mã hàng hoặc tên sản phẩm..."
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
              label="Số lô nhà máy (*)"
              rules={[
                { required: true, whitespace: true, message: 'Nhập số lô in trên bao bì.' },
                { max: 100, message: 'Tối đa 100 ký tự.' },
              ]}
            >
              <Input placeholder="Ví dụ: L2611-A01, BATCH-99..." className="font-mono uppercase" />
            </Form.Item>
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <h3 className="text-base font-semibold text-text-main border-b border-border-divider pb-2">
            2. Trạng thái & Ngày sản xuất
          </h3>

          <div className="space-y-2">
            <label className="text-sm font-semibold text-text-main">
              Trạng thái kiểm tra (*):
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
                  Đã kiểm tra (rõ tông màu và quy cách {packagingName.toLocaleLowerCase('vi')})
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
                  Chưa rõ (chưa xác định thông số thực tế)
                </span>
              </label>
            </div>
            <p className="text-xs text-text-secondary">
              Lưu ý: Lô chưa rõ thông số sẽ chưa thể xuất bán cho đến khi được kiểm tra xong.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Form.Item
              name="tone"
              label={`Tông màu${identificationStatus === 'VERIFIED' ? ' (*)' : ''}`}
              rules={[
                { required: identificationStatus === 'VERIFIED', whitespace: true, message: 'Nhập mã tone in trên vỏ hộp.' },
                { max: 20, message: 'Tối đa 20 ký tự.' },
              ]}
            >
              <Input placeholder="Ví dụ: B08, A2" className="font-mono uppercase" />
            </Form.Item>

            <Form.Item
              name="calibre"
              label={`Cỡ gạch - Calibre${identificationStatus === 'VERIFIED' ? ' (*)' : ''}`}
              rules={[
                { required: identificationStatus === 'VERIFIED', whitespace: true, message: 'Nhập mã cỡ gạch thực tế.' },
                { max: 20, message: 'Tối đa 20 ký tự.' },
              ]}
            >
              <Input placeholder="Ví dụ: C1, C2" className="font-mono uppercase" />
            </Form.Item>

            <Form.Item name="manufacturedOn" label="Ngày sản xuất">
              <Input type="date" />
            </Form.Item>
          </div>

          <Form.Item
            name="verificationReference"
            label="Căn cứ xác minh"
            rules={[{ max: 500, message: 'Tối đa 500 ký tự.' }]}
          >
            <Input.TextArea rows={2} placeholder="Số tem nhãn, biên bản kiểm hàng thực tế..." />
          </Form.Item>

          <Form.Item name="notes" label="Ghi chú" rules={[{ max: 500, message: 'Tối đa 500 ký tự.' }]}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Card>

        <Card className="p-5 space-y-4">
          <h3 className="text-base font-semibold text-text-main border-b border-border-divider pb-2">
            3. Quy cách {packagingName.toLocaleLowerCase('vi')}
          </h3>
          <p className="text-xs text-text-secondary">
            Mỗi {packagingName.toLocaleLowerCase('vi')} chứa một sản phẩm của một lô. Lô đã kiểm tra sẽ dùng số viên/{packagingName.toLocaleLowerCase('vi')} này để quy đổi.
          </p>

          <div className="grid gap-4 sm:grid-cols-4">
            <Form.Item
              name="piecesPerCarton"
              label={`Số viên / ${packagingName.toLocaleLowerCase('vi')} (*)`}
              rules={[
                { required: true, message: `Nhập số viên mỗi ${packagingName.toLocaleLowerCase('vi')}.` },
                { pattern: /^[1-9]\d*$/, message: 'Phải là số nguyên ≥ 1.' },
              ]}
            >
              <Input inputMode="numeric" placeholder="Ví dụ: 4" />
            </Form.Item>

            {(
              [
                ['cartonLengthMm', `Dài ${packagingName.toLocaleLowerCase('vi')} (m)`],
                ['cartonWidthMm', `Rộng ${packagingName.toLocaleLowerCase('vi')} (m)`],
                ['cartonHeightMm', `Cao ${packagingName.toLocaleLowerCase('vi')} (m)`],
              ] as const
            ).map(([name, label]) => (
              <Form.Item
                key={name}
                name={name}
                label={`${label} (*)`}
                rules={[
                  { required: true, message: 'Bắt buộc nhập.' },
                  { pattern: metreInputPattern(6), message: 'Số mét dương, tối đa 6 chữ số thập phân.' },
                  {
                    validator: (_, v) =>
                      v && Number(String(v).replace(',', '.')) <= 0 ? Promise.reject(new Error('Phải lớn hơn 0.')) : Promise.resolve(),
                  },
                ]}
              >
                <Input inputMode="decimal" placeholder="Ví dụ: 0,62" />
              </Form.Item>
            ))}
          </div>
        </Card>

      {stacking.fields}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="outline" leftIcon={<CloseOutlined />} onClick={() => navigate('/lots')}>
            Hủy
          </Button>
          <Button type="primary" leftIcon={<SaveOutlined />} loading={isLoading} onClick={handleSubmit}>
            Lưu
          </Button>
        </div>
      </Form>
    </div>
  );
};

export default LotCreatePage;
