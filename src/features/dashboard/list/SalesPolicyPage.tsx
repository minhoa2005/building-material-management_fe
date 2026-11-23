import { FileDoneOutlined, HistoryOutlined, ReloadOutlined, SaveOutlined, WarningOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useEffect, useState, type FC } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Card, DataTable, DetailPageSkeleton, EmptyState, Form, Input, PageContainer, PageHeader, Radio, Switch, Tag, message } from '@shared/ui';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import {
  useGetSalesPolicyQuery, useGetStockAlertsQuery, useScanStockAlertsMutation, useUpdateSalesPolicyMutation,
  type SalesPolicyValues, type StockAlertRow,
} from '../api/dashboardApi';

const TITLE = 'Chính sách bán hàng & ngưỡng kho';
type Failure = { status?: number; data?: { message?: string; fieldErrors?: { path: string; message: string }[] } };
const toNumber = (value: unknown) => (value === '' || value == null ? value : Number(value));

function PolicyForm({ policy, version, canEdit, onReload }: { policy: SalesPolicyValues; version: number; canEdit: boolean; onReload: () => void }) {
  const [form] = Form.useForm<SalesPolicyValues>();
  const [save, { isLoading }] = useUpdateSalesPolicyMutation();
  const [conflict, setConflict] = useState(false);
  useEffect(() => { form.setFieldsValue(policy); }, [form, policy]);

  const submit = async (values: SalesPolicyValues) => {
    setConflict(false);
    try {
      await save({ ...values, version }).unwrap();
      message.success('Đã lưu chính sách bán hàng & ngưỡng kho.');
    } catch (error) {
      const failure = error as Failure;
      if (failure.status === 409) setConflict(true);
      const fields = (failure.data?.fieldErrors ?? []).map((f) => ({ name: f.path.replace(/^body\./, '') as keyof SalesPolicyValues, errors: [f.message] }));
      if (fields.length) form.setFields(fields);
    }
  };

  return (
    <Card title={<span className="inline-flex items-center gap-2 text-(length:--font-size-lg) font-semibold"><FileDoneOutlined aria-hidden="true" />Thiết lập chung</span>}>
      <div className="space-y-4">
        {conflict && <Alert type="warning" showIcon message="Chính sách vừa được người khác cập nhật." description="Tải lại để xem giá trị mới nhất; nội dung bạn nhập vẫn được giữ." action={<Button variant="outline" size="sm" onClick={() => { setConflict(false); onReload(); }}>Tải lại</Button>} />}
        <Form form={form} layout="vertical" requiredMark initialValues={policy} onFinish={(v) => void submit(v)} disabled={!canEdit || isLoading} aria-label="Chính sách bán hàng">
          <div className="grid gap-4 lg:grid-cols-2">
            <Form.Item name="agingInventoryThresholdDays" label="Ngưỡng tồn lâu (ngày)" normalize={toNumber} rules={[{ required: true, message: 'Nhập số ngày.' }, { type: 'integer', min: 1, max: 3650, message: 'Từ 1 đến 3.650 ngày.' }]} extra="Lô còn tồn lâu hơn số ngày này được cảnh báo trên bảng điều hành.">
              <Input type="number" inputMode="numeric" suffix="ngày" />
            </Form.Item>
            <Form.Item name="defaultOddLotThreshold" label="Ngưỡng lô lẻ mặc định" normalize={toNumber} rules={[{ required: true, message: 'Nhập ngưỡng lô lẻ.' }, { type: 'number', min: 0, max: 100000, message: 'Không được âm.' }]} extra="Ghi nhận để phân loại lô lẻ; chưa tự động gắn nhãn lô.">
              <Input type="number" inputMode="decimal" suffix="m²" />
            </Form.Item>
            <Form.Item name="returnDaysWindow" label="Thời hạn nhận trả hàng" normalize={toNumber} rules={[{ required: true, message: 'Nhập số ngày.' }, { type: 'integer', min: 0, max: 365, message: 'Từ 0 đến 365 ngày.' }]} extra="Ghi nhận chính sách; quy trình hàng khách trả chưa tự chặn theo thời hạn này.">
              <Input type="number" inputMode="numeric" suffix="ngày" />
            </Form.Item>
            <Form.Item name="suggestedLossRate" label="Tỷ lệ hao hụt đề xuất" normalize={toNumber} rules={[{ required: true, message: 'Nhập tỷ lệ.' }, { type: 'number', min: 0, max: 15, message: 'Từ 0 đến 15%.' }]} extra="Gợi ý cho nhân viên bán hàng khi tính lượng cần mua.">
              <Input type="number" inputMode="decimal" suffix="%" />
            </Form.Item>
            <Form.Item name="allowOverStockOrder" label="Cho phép đặt hàng vượt tồn khả dụng" valuePropName="checked" extra="Ghi nhận chính sách; tạo đơn bán chưa áp dụng tự động.">
              <Switch />
            </Form.Item>
          </div>
          {canEdit && (
            <div className="flex justify-end border-t border-border-divider pt-4">
              <Button htmlType="submit" leftIcon={<SaveOutlined aria-hidden="true" />} loading={isLoading} className="w-full sm:w-auto">Lưu chính sách</Button>
            </div>
          )}
        </Form>
      </div>
    </Card>
  );
}

function Thresholds({ canScan }: { canScan: boolean }) {
  const [status, setStatus] = useState<'BELOW' | 'ALL'>('BELOW');
  const { data, error, isFetching, refetch } = useGetStockAlertsQuery(status === 'ALL' ? undefined : { status });
  const [scan, { isLoading: scanning }] = useScanStockAlertsMutation();
  const rows = data?.data.items ?? [];
  const summary = data?.data.summary;

  const runScan = async () => {
    try {
      const result = (await scan().unwrap()).data;
      message.success(`Đã kiểm tra ${result.evaluated} ngưỡng: ${result.below} dưới ngưỡng, gửi ${result.created} thông báo mới.`);
      void refetch();
    } catch { /* Reported by the global error middleware. */ }
  };

  return (
    <Card title={<span className="inline-flex items-center gap-2 text-(length:--font-size-lg) font-semibold"><WarningOutlined aria-hidden="true" />Ngưỡng tồn tối thiểu theo kho</span>}
      extra={canScan && <Button variant="outline" size="sm" leftIcon={<ReloadOutlined aria-hidden="true" />} loading={scanning} onClick={() => void runScan()}>Kiểm tra & gửi cảnh báo</Button>}>
      <div className="space-y-4">
        <p className="text-(length:--font-size-sm) text-text-secondary">
          Hệ thống kiểm tra tồn khả dụng (hàng đạt chất lượng, chưa giữ chỗ, ở vị trí lưu trữ) với ngưỡng tối thiểu mỗi 15 phút và gửi thông báo, email cho người phụ trách kho khi xuống dưới ngưỡng.
          Ngưỡng được đặt trong trang chi tiết từng sản phẩm.
        </p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Radio.Group optionType="button" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: 'BELOW', label: `Dưới ngưỡng${summary ? ` (${summary.below})` : ''}` }, { value: 'ALL', label: `Tất cả${summary ? ` (${summary.total})` : ''}` }]} />
        </div>
        {error ? <Alert type="error" showIcon message="Không tải được danh sách ngưỡng tồn." action={<Button variant="outline" size="sm" onClick={() => void refetch()}>Thử lại</Button>} /> : (
          <DataTable<StockAlertRow>
            bare
            loading={isFetching}
            rowKey={(row) => `${row.product.id}:${row.warehouse.id}`}
            dataSource={rows}
            pageSize={10}
            scroll={{ x: 'max-content' }}
            columns={[
              { title: 'Sản phẩm', key: 'product', render: (_, row) => <Link to={`/products/${row.product.id}`}><span className="font-medium">{row.product.sku}</span><span className="block text-(length:--font-size-sm) text-text-secondary">{row.product.name}</span></Link> },
              { title: 'Kho', key: 'warehouse', render: (_, row) => row.warehouse.name },
              { title: 'Khả dụng', key: 'available', align: 'right', render: (_, row) => <span className="tabular-nums">{row.availableQty} {row.product.baseUnit}</span> },
              { title: 'Tối thiểu', key: 'minimum', align: 'right', render: (_, row) => <span className="tabular-nums">{row.minimumQty}</span> },
              { title: 'Mục tiêu', key: 'target', align: 'right', render: (_, row) => <span className="tabular-nums">{row.targetQty}</span> },
              { title: 'Cần bổ sung', key: 'shortage', align: 'right', render: (_, row) => <span className="tabular-nums">{row.shortageQty === '0' ? '—' : `${row.shortageQty} ${row.product.baseUnit}`}</span> },
              { title: 'Trạng thái', key: 'status', render: (_, row) => row.status === 'BELOW' ? <Tag color="error" icon={<WarningOutlined aria-hidden="true" />}>Dưới ngưỡng</Tag> : <Tag color="success">Đạt</Tag> },
            ]}
          />
        )}
        {!error && !isFetching && rows.length === 0 && (
          <EmptyState variant="simple" description={status === 'BELOW' ? 'Không có mặt hàng nào dưới ngưỡng.' : 'Chưa sản phẩm nào được đặt ngưỡng tồn theo kho.'} />
        )}
      </div>
    </Card>
  );
}

export const SalesPolicyPage: FC = () => {
  const canEdit = useHasPermission('sales_policy:update');
  const { data, error, isLoading, isFetching, refetch } = useGetSalesPolicyQuery();
  const policy = data?.data;

  if (isLoading) return <DetailPageSkeleton title={TITLE} ariaLabel="Đang tải chính sách" tableRows={4} tableColumns={4} />;
  if (error || !policy) {
    return (
      <PageContainer>
        <PageHeader title={TITLE} icon={<FileDoneOutlined />} />
        <Alert type="error" showIcon message="Không tải được chính sách bán hàng." action={<Button variant="outline" loading={isFetching} onClick={() => void refetch()}>Thử lại</Button>} />
      </PageContainer>
    );
  }
  return (
    <PageContainer>
      <PageHeader
        title={TITLE}
        icon={<FileDoneOutlined />}
        breadcrumbItems={[{ title: 'Bảng điều hành', path: '/owner' }, TITLE]}
        subtitle={policy.updatedAt ? `Cập nhật lần cuối ${dayjs(policy.updatedAt).format('HH:mm DD/MM/YYYY')} bởi ${policy.updatedBy ?? 'không rõ'} · phiên bản ${policy.version}` : 'Đang dùng giá trị mặc định; chưa ai lưu chính sách.'}
      />
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-7"><PolicyForm policy={policy.policy} version={policy.version} canEdit={canEdit} onReload={() => void refetch()} /></div>
        <Card className="min-w-0 xl:col-span-5" title={<span className="inline-flex items-center gap-2 text-(length:--font-size-lg) font-semibold"><HistoryOutlined aria-hidden="true" />Lịch sử thay đổi</span>}>
          {policy.changeLog.length === 0 ? <EmptyState variant="simple" description="Chưa có thay đổi nào." /> : (
            <ul className="space-y-3">
              {policy.changeLog.map((entry) => (
                <li key={entry.id} className="text-(length:--font-size-sm)">
                  <p className="font-medium text-text-main">{entry.field}: <span className="tabular-nums">{String(entry.oldValue)}</span> → <span className="tabular-nums">{String(entry.newValue)}</span></p>
                  <p className="text-text-secondary">{entry.changedBy} · {dayjs(entry.changedAt).format('HH:mm DD/MM/YYYY')}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <Thresholds canScan={canEdit} />
    </PageContainer>
  );
};
