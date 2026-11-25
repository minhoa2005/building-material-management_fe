import { AlertOutlined, ControlOutlined, ReloadOutlined, WarningOutlined } from '@ant-design/icons';
import { useState, type FC } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Card, DataTable, EmptyState, PageContainer, PageHeader, Radio, Tag, message } from '@shared/ui';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { useGetStockAlertsQuery, useScanStockAlertsMutation, type StockAlertRow } from '../api/dashboardApi';

const TITLE = 'Cảnh báo tồn thấp';

/**
 * Low-stock alerts by warehouse (scope FE-04). Thresholds are set on each product's detail page; this page only
 * lists them. It replaces the former "Chính sách bán hàng & ngưỡng kho" page, removed on 25/11/2026 (scope LI-10).
 */
export const StockAlertsPage: FC = () => {
  const canScan = useHasPermission('product:update');
  const canReadSettings = useHasPermission('system_setting:read');
  const [status, setStatus] = useState<'BELOW' | 'NEAR' | 'ALL'>('BELOW');
  // Refetched on open: the default minimum and the near level may have changed in system settings.
  const { data, error, isFetching, refetch } = useGetStockAlertsQuery(status === 'ALL' ? undefined : { status }, { refetchOnMountOrArgChange: true });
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
    <PageContainer>
      <PageHeader
        title={TITLE}
        icon={<AlertOutlined />}
        breadcrumbItems={['Kho & hàng hóa', TITLE]}
        subtitle="Mặt hàng có tồn khả dụng thấp hơn ngưỡng tối thiểu của từng kho."
        extra={<>
          {canReadSettings && <Button variant="outline" leftIcon={<ControlOutlined aria-hidden="true" />} to="/system/settings">Cấu hình ngưỡng mặc định</Button>}
          {canScan && <Button variant="outline" leftIcon={<ReloadOutlined aria-hidden="true" />} loading={scanning} onClick={() => void runScan()}>Kiểm tra và gửi cảnh báo</Button>}
        </>}
      />
      <Card>
        <div className="space-y-4">
          <p className="text-(length:--font-size-sm) text-text-secondary">
            Tồn khả dụng là hàng đạt chất lượng, chưa giữ chỗ, đang ở vị trí lưu trữ. Hệ thống tự kiểm tra mỗi 15 phút và gửi thông báo cho người phụ trách kho.
            Ngưỡng riêng được đặt trong trang chi tiết từng sản phẩm; sản phẩm chưa có ngưỡng riêng dùng ngưỡng mặc định trong cấu hình hệ thống.
            "Sắp hết" chỉ hiển thị trên màn hình, không gửi thông báo.
          </p>
          <Radio.Group optionType="button" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: 'BELOW', label: `Dưới ngưỡng${summary ? ` (${summary.below})` : ''}` }, { value: 'NEAR', label: `Sắp hết${summary ? ` (${summary.near})` : ''}` }, { value: 'ALL', label: `Tất cả${summary ? ` (${summary.total})` : ''}` }]} />
          {error ? (
            <Alert type="error" showIcon message="Không tải được danh sách ngưỡng tồn." action={<Button variant="outline" size="sm" onClick={() => void refetch()}>Thử lại</Button>} />
          ) : !isFetching && rows.length === 0 ? (
            <EmptyState variant="simple" description={status === 'BELOW' ? 'Không có mặt hàng nào dưới ngưỡng.' : status === 'NEAR' ? 'Không có mặt hàng nào sắp hết.' : 'Chưa sản phẩm nào được đặt ngưỡng tồn theo kho.'} />
          ) : (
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
                { title: 'Loại ngưỡng', key: 'source', render: (_, row) => (row.source === 'DEFAULT' ? 'Mặc định hệ thống' : 'Riêng sản phẩm') },
                { title: 'Mục tiêu', key: 'target', align: 'right', render: (_, row) => <span className="tabular-nums">{row.targetQty}</span> },
                { title: 'Cần bổ sung', key: 'shortage', align: 'right', render: (_, row) => <span className="tabular-nums">{row.shortageQty === '0' ? '—' : `${row.shortageQty} ${row.product.baseUnit}`}</span> },
                { title: 'Trạng thái', key: 'status', render: (_, row) => row.status === 'BELOW' ? <Tag color="error" icon={<WarningOutlined aria-hidden="true" />}>Dưới ngưỡng</Tag> : row.status === 'NEAR' ? <Tag color="warning">Sắp hết</Tag> : <Tag color="success">Đạt</Tag> },
              ]}
            />
          )}
        </div>
      </Card>
    </PageContainer>
  );
};
