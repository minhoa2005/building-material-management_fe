import { ControlOutlined, HistoryOutlined, SaveOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useEffect, useState, type FC } from 'react';
import { Alert, Button, Card, DetailPageSkeleton, EmptyState, Form, Input, PageContainer, PageHeader, message } from '@shared/ui';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { useGetSystemSettingsQuery, useUpdateSystemSettingsMutation, type SystemSettingsValues } from '@features/dashboard/api/dashboardApi';

const TITLE = 'Cấu hình hệ thống';
type Failure = { status?: number; data?: { fieldErrors?: { path: string; message: string }[] } };
const toNumber = (value: unknown) => (value === '' || value == null ? value : Number(value));
const rowsRule = (max: number) => [{ required: true, message: 'Nhập số dòng.' }, { type: 'integer' as const, min: 1, max, message: `Từ 1 đến ${max}.` }];

function SettingsForm({ settings, defaults, version, canEdit, onReload }: {
  settings: SystemSettingsValues; defaults: SystemSettingsValues; version: number; canEdit: boolean; onReload: () => void;
}) {
  const [form] = Form.useForm<SystemSettingsValues>();
  const [save, { isLoading }] = useUpdateSystemSettingsMutation();
  const [conflict, setConflict] = useState(false);
  useEffect(() => { form.setFieldsValue(settings); }, [form, settings]);

  const submit = async (values: SystemSettingsValues) => {
    setConflict(false);
    try {
      await save({ ...values, defaultMinimumQty: String(values.defaultMinimumQty).trim(), version }).unwrap();
      message.success('Đã lưu cấu hình hệ thống.');
    } catch (error) {
      const failure = error as Failure;
      if (failure.status === 409) setConflict(true);
      const fields = (failure.data?.fieldErrors ?? []).map((f) => ({ name: f.path.replace(/^body\./, '') as keyof SystemSettingsValues, errors: [f.message] }));
      if (fields.length) form.setFields(fields);
    }
  };

  return (
    <div className="space-y-4">
      {conflict && <Alert type="warning" showIcon message="Cấu hình vừa được người khác cập nhật." description="Tải lại để xem giá trị mới nhất; nội dung bạn nhập vẫn được giữ." action={<Button variant="outline" size="sm" onClick={() => { setConflict(false); onReload(); }}>Tải lại</Button>} />}
      {!canEdit && <Alert type="info" showIcon message="Bạn chỉ được xem cấu hình. Quản trị viên mới được thay đổi." />}
      <Form form={form} layout="vertical" requiredMark initialValues={settings} onFinish={(v) => void submit(v)} disabled={!canEdit || isLoading} aria-label={TITLE}>
        <div className="space-y-6">
          <Card title={<span className="text-(length:--font-size-lg) font-semibold">Cảnh báo tồn thấp</span>}>
            <div className="grid gap-4 lg:grid-cols-2">
              <Form.Item
                name="defaultMinimumQty"
                label="Ngưỡng tồn tối thiểu mặc định"
                rules={[{ required: true, message: 'Nhập ngưỡng (0 để tắt).' }, { pattern: /^\d{1,9}(\.\d{1,3})?$/, message: 'Số không âm, tối đa 3 chữ số thập phân.' }]}
                extra={`Áp dụng cho sản phẩm đã có hàng trong kho nhưng chưa đặt ngưỡng riêng, tính theo đơn vị gốc của sản phẩm. Ngưỡng riêng trong trang sản phẩm luôn được ưu tiên. Nhập 0 để tắt. Mặc định: ${defaults.defaultMinimumQty}.`}
              >
                <Input inputMode="decimal" />
              </Form.Item>
              <Form.Item
                name="nearThresholdPercent"
                label="Mức cảnh báo sắp hết"
                normalize={toNumber}
                rules={[{ required: true, message: 'Nhập phần trăm (0 để tắt).' }, { type: 'integer', min: 0, max: 200, message: 'Từ 0 đến 200%.' }]}
                extra={`Báo "Sắp hết" khi tồn khả dụng còn dưới ngưỡng tối thiểu cộng thêm phần trăm này (ví dụ 20%: ngưỡng 100 thì cảnh báo khi dưới 120). Chỉ hiển thị trên màn hình, không gửi thông báo. Nhập 0 để tắt.`}
              >
                <Input type="number" inputMode="numeric" suffix="%" />
              </Form.Item>
            </div>
          </Card>
          <Card title={<span className="text-(length:--font-size-lg) font-semibold">Bảng điều hành</span>}>
            <div className="grid gap-4 lg:grid-cols-2">
              <Form.Item name="dashboardLowStockRows" label="Số mặt hàng dưới ngưỡng hiển thị" normalize={toNumber} rules={rowsRule(50)} extra={`Mặc định: ${defaults.dashboardLowStockRows}.`}>
                <Input type="number" inputMode="numeric" suffix="dòng" />
              </Form.Item>
              <Form.Item name="dashboardAgingLotRows" label="Số lô tồn lâu hiển thị" normalize={toNumber} rules={rowsRule(50)} extra={`Mặc định: ${defaults.dashboardAgingLotRows}.`}>
                <Input type="number" inputMode="numeric" suffix="dòng" />
              </Form.Item>
              <Form.Item name="dashboardApprovalItems" label="Số chứng từ mỗi hàng đợi duyệt" normalize={toNumber} rules={rowsRule(20)} extra={`Mặc định: ${defaults.dashboardApprovalItems}.`}>
                <Input type="number" inputMode="numeric" suffix="chứng từ" />
              </Form.Item>
              <Form.Item name="dashboardRecentDecisions" label="Số quyết định gần đây" normalize={toNumber} rules={rowsRule(50)} extra={`Mặc định: ${defaults.dashboardRecentDecisions}.`}>
                <Input type="number" inputMode="numeric" suffix="dòng" />
              </Form.Item>
            </div>
          </Card>
          {canEdit && (
            <div className="flex flex-wrap justify-end gap-3">
              <Button variant="outline" onClick={() => form.setFieldsValue(defaults)}>Điền giá trị mặc định</Button>
              <Button htmlType="submit" leftIcon={<SaveOutlined aria-hidden="true" />} loading={isLoading}>Lưu cấu hình</Button>
            </div>
          )}
        </div>
      </Form>
    </div>
  );
}

/** Administrator-configured numbers (25/11/2026): default low-stock minimum, near level and dashboard rows. */
export const SystemSettingsPage: FC = () => {
  const canEdit = useHasPermission('system_setting:update');
  const { data, error, isLoading, isFetching, refetch } = useGetSystemSettingsQuery(undefined, { refetchOnMountOrArgChange: true });
  const config = data?.data;

  if (isLoading) return <DetailPageSkeleton title={TITLE} ariaLabel="Đang tải cấu hình" tableRows={4} tableColumns={2} />;
  if (error || !config) {
    return (
      <PageContainer>
        <PageHeader title={TITLE} icon={<ControlOutlined />} />
        <Alert type="error" showIcon message="Không tải được cấu hình hệ thống." action={<Button variant="outline" loading={isFetching} onClick={() => void refetch()}>Thử lại</Button>} />
      </PageContainer>
    );
  }
  return (
    <PageContainer>
      <PageHeader
        title={TITLE}
        icon={<ControlOutlined />}
        breadcrumbItems={['Quản trị hệ thống', TITLE]}
        subtitle={config.updatedAt ? `Cập nhật lần cuối ${dayjs(config.updatedAt).format('HH:mm DD/MM/YYYY')} bởi ${config.updatedBy ?? 'không rõ'}, phiên bản ${config.version}` : 'Đang dùng giá trị mặc định; chưa ai lưu cấu hình.'}
      />
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-8">
          <SettingsForm settings={config.settings} defaults={config.defaults} version={config.version} canEdit={canEdit} onReload={() => void refetch()} />
        </div>
        <Card className="min-w-0 xl:col-span-4" title={<span className="inline-flex items-center gap-2 text-(length:--font-size-lg) font-semibold"><HistoryOutlined aria-hidden="true" />Lịch sử thay đổi</span>}>
          {config.changeLog.length === 0 ? <EmptyState variant="simple" description="Chưa có thay đổi nào." /> : (
            <ul className="space-y-3">
              {config.changeLog.map((entry) => (
                <li key={entry.id} className="text-(length:--font-size-sm)">
                  <p className="font-medium text-text-main">{entry.field}: <span className="tabular-nums">{String(entry.oldValue)}</span> → <span className="tabular-nums">{String(entry.newValue)}</span></p>
                  <p className="text-text-secondary">{entry.changedBy}, {dayjs(entry.changedAt).format('HH:mm DD/MM/YYYY')}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </PageContainer>
  );
};
