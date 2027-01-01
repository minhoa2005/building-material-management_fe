import {
  AlertOutlined, AuditOutlined, ClockCircleOutlined, DashboardOutlined,HistoryOutlined,
  InboxOutlined, LineChartOutlined, ReloadOutlined, SafetyCertificateOutlined, WarningOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { isOperationalShortcutVisible } from '@config/salesVisibility';
import { useAccessibleHref } from '@app/useAccessibleHref';
import type { FC, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Card, DetailPageSkeleton, EmptyState, PageContainer, PageHeader, Table, Tag } from '@shared/ui';
import { useGetOwnerDashboardQuery, type OwnerDashboard } from '../api/dashboardApi';

const QUALITY_LABELS: Record<string, string> = { PENDING: 'Chờ kiểm', DAMAGED: 'Hư hỏng', BLOCKED: 'Phong toả' };
const TITLE = 'Bảng điều hành';

function Kpi({ icon, label, value, hint, to }: { icon: ReactNode; label: string; value: number; hint?: string; to?: string }) {
  const body = (
    <Card className="h-full transition-shadow hover:shadow-md">
      <div className="flex items-start gap-4">
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-bg-brand-soft text-(length:--font-size-lg) text-text-brand">{icon}</span>
        <div className="min-w-0">
          <p className="text-(length:--font-size-sm) text-text-secondary">{label}</p>
          <p className="text-(length:--font-size-2xl) font-bold tabular-nums text-text-main">{value.toLocaleString('vi-VN')}</p>
          {hint && <p className="text-(length:--font-size-sm) text-text-secondary">{hint}</p>}
        </div>
      </div>
    </Card>
  );
  return to ? <Link to={to} className="block h-full" aria-label={`${label}: ${value}`}>{body}</Link> : body;
}

function Approvals({ queues }: { queues: OwnerDashboard['approvals'] }) {
  return (
    <Card title={<span className="inline-flex items-center gap-2 text-(length:--font-size-lg) font-semibold"><AuditOutlined aria-hidden="true" />Việc chờ phê duyệt</span>} className="h-full">
      {queues.every(queue => queue.count === 0) ? (
        <EmptyState variant="simple" description="Không có việc nào đang chờ bạn phê duyệt." />
      ) : (
        <ul className="divide-y divide-border-divider" aria-label="Việc chờ phê duyệt">
          {queues.map((queue) => (
            <li key={queue.key} className="py-3 first:pt-0 last:pb-0">
              <div className="flex items-center justify-between gap-2">
                <Link to={queue.href} className="font-medium text-text-main hover:text-text-brand">{queue.label}</Link>
                <Tag color={queue.count ? 'gold' : undefined} className="tabular-nums">{queue.count}</Tag>
              </div>
              {queue.items.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {queue.items.map((item) => (
                    <Link key={item.id} to={item.href} className="rounded-md border border-border-divider px-2 py-1 font-mono text-(length:--font-size-sm) text-text-brand hover:border-border-brand">
                      {item.documentNo}
                    </Link>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function DashboardLink({ to, className, children }: { to: string; className: string; children: ReactNode }) {
  const href = useAccessibleHref()(to);
  return href ? <Link to={href} className={className}>{children}</Link> : <span className={className}>{children}</span>;
}

function Warnings({ data }: { data: OwnerDashboard }) {
  const accessibleHref = useAccessibleHref();
  const holds = Object.entries(data.warnings.qualityHolds);
  return (
    <Card title={<span className="inline-flex items-center gap-2 text-(length:--font-size-lg) font-semibold"><WarningOutlined aria-hidden="true" />Cảnh báo tồn kho</span>} className="h-full">
      <div className="space-y-6">
        <section aria-labelledby="dash-low-stock">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 id="dash-low-stock" className="font-semibold text-text-main">Dưới ngưỡng tối thiểu</h3>
            {accessibleHref("/inventory/stock-alerts") && <Link to="/inventory/stock-alerts" className="text-(length:--font-size-sm) text-text-brand">Xem tất cả</Link>}
          </div>
          {data.warnings.lowStock.length === 0 ? (
            <p className="text-(length:--font-size-sm) text-text-secondary">
              {data.kpis.thresholdsConfigured ? 'Mọi mặt hàng đều đạt ngưỡng tối thiểu.' : 'Chưa sản phẩm nào được đặt ngưỡng tồn theo kho.'}
            </p>
          ) : (
            <ul className="space-y-2">
              {data.warnings.lowStock.map((row) => (
                <li key={`${row.product.id}:${row.warehouse.id}`} className="flex items-start justify-between gap-2">
                  <DashboardLink to={`/products/${encodeURIComponent(row.product.id)}`} className="min-w-0">
                    <span className="block truncate font-medium text-text-main">{row.product.sku}, {row.product.name}</span>
                    <span className="block text-(length:--font-size-sm) text-text-secondary">{row.warehouse.name}</span>
                  </DashboardLink>
                  <span className="shrink-0 text-right text-(length:--font-size-sm) tabular-nums">
                    <span className="block font-semibold text-text-danger">{row.availableQty} {row.product.baseUnit}</span>
                    <span className="block text-text-secondary">tối thiểu {row.minimumQty}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby="dash-quality">
          <h3 id="dash-quality" className="mb-2 font-semibold text-text-main">Hàng chưa đạt chất lượng</h3>
          {holds.length === 0 ? <p className="text-(length:--font-size-sm) text-text-secondary">Không có dòng tồn chờ kiểm, hư hỏng hoặc phong toả.</p> : (
            <div className="flex flex-wrap gap-2">
              {holds.map(([code, lines]) => <Tag key={code}>{QUALITY_LABELS[code] ?? code}: <span className="tabular-nums">{lines}</span> dòng tồn</Tag>)}
            </div>
          )}
        </section>
        <section aria-labelledby="dash-aging">
          <h3 id="dash-aging" className="mb-2 font-semibold text-text-main">Lô tồn lâu hơn {data.warnings.agingThresholdDays} ngày</h3>
          {data.warnings.agingLots.count === 0 ? <p className="text-(length:--font-size-sm) text-text-secondary">Không có lô nào vượt ngưỡng tồn lâu.</p> : (
            <ul className="space-y-1">
              {data.warnings.agingLots.items.map((lot) => (
                <li key={lot.id} className="flex justify-between gap-2 text-(length:--font-size-sm)">
                  <DashboardLink to={lot.href} className="truncate text-text-main hover:text-text-brand">{lot.sku}, Lô {lot.lot}</DashboardLink>
                  <span className="shrink-0 tabular-nums text-text-secondary">từ {dayjs(lot.since).format('DD/MM/YYYY')}</span>
                </li>
              ))}
              {data.warnings.agingLots.count > data.warnings.agingLots.items.length && (
                <li className="text-(length:--font-size-sm) text-text-secondary">và {data.warnings.agingLots.count - data.warnings.agingLots.items.length} lô khác</li>
              )}
            </ul>
          )}
        </section>
      </div>
    </Card>
  );
}

export const OwnerDashboardPage: FC = () => {
  const accessibleHref = useAccessibleHref();
  const { data, error, isLoading, isFetching, refetch } = useGetOwnerDashboardQuery(undefined, { refetchOnMountOrArgChange: true });
  const dashboard = data?.data;

  if (isLoading) return <DetailPageSkeleton title={TITLE} ariaLabel="Đang tải bảng điều hành" tableRows={4} tableColumns={4} />;
  if (error || !dashboard) {
    return (
      <PageContainer>
        <PageHeader title={TITLE} icon={<DashboardOutlined />} />
        <Alert type="error" showIcon message="Không tải được bảng điều hành." action={<Button variant="outline" loading={isFetching} onClick={() => void refetch()}>Thử lại</Button>} />
      </PageContainer>
    );
  }
  const { kpis } = dashboard;
  const approvals = dashboard.approvals.flatMap(queue => {
    const href = isOperationalShortcutVisible(queue.href) && accessibleHref(queue.href);
    if (!href) return [];
    const items = queue.items.flatMap(item => {
      const detail = isOperationalShortcutVisible(item.href) && accessibleHref(item.href);
      return detail ? [{ ...item, href: detail }] : [];
    });
    return [{ ...queue, href, items }];
  });
  return (
    <PageContainer>
      <PageHeader
        title={TITLE}
        icon={<DashboardOutlined />}
        subtitle={<span className="inline-flex items-center gap-1"><ClockCircleOutlined aria-hidden="true" />Số liệu trực tiếp từ hệ thống, cập nhật lúc {dayjs(dashboard.generatedAt).format('HH:mm DD/MM/YYYY')}</span>}
        breadcrumbItems={[TITLE]}
        extra={<>
          <Button variant="outline" leftIcon={<ReloadOutlined aria-hidden="true" />} loading={isFetching} onClick={() => void refetch()}>Làm mới</Button>
          {accessibleHref("/reports/stock-balance") && <Button leftIcon={<LineChartOutlined aria-hidden="true" />} to="/reports/stock-balance">Báo cáo nhập xuất tồn</Button>}
        </>}
      />

      <section aria-label="Chỉ số chính" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={<AuditOutlined />} label="Việc chờ phê duyệt" value={approvals.reduce((total, queue) => total + queue.count, 0)} hint={approvals.map(queue => queue.label).join(', ')} />
        <Kpi icon={<AlertOutlined />} label="Mặt hàng dưới ngưỡng" value={kpis.lowStockItems} hint={`${kpis.nearThresholdItems ? `${kpis.nearThresholdItems} mặt hàng sắp hết, ` : ''}trên ${kpis.thresholdsConfigured} ngưỡng`} to={accessibleHref("/inventory/stock-alerts")} />
        <Kpi icon={<SafetyCertificateOutlined />} label="Dòng tồn chưa đạt chất lượng" value={kpis.qualityHoldLines} hint="Chờ kiểm, hư hỏng, phong toả" />
        <Kpi icon={<InboxOutlined />} label="Lô tồn lâu" value={kpis.agingLots} hint={`${kpis.activeProducts} sản phẩm, ${kpis.activeWarehouses} kho đang hoạt động`} to={accessibleHref("/lots")} />
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7"><Approvals queues={approvals} /></div>
        <div className="min-w-0 lg:col-span-5"><Warnings data={dashboard} /></div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="min-w-0 lg:col-span-7" title={<span className="inline-flex items-center gap-2 text-(length:--font-size-lg) font-semibold"><LineChartOutlined aria-hidden="true" />Hoạt động kho 12 tháng</span>}>
          <p className="mb-4 text-(length:--font-size-sm) text-text-secondary">Số giao dịch kho đã ghi sổ mỗi tháng (không cộng số lượng vì các sản phẩm có đơn vị gốc khác nhau).</p>
          <Table
            size="small"
            rowKey="month"
            pagination={false}
            scroll={{ x: 'max-content' }}
            dataSource={[...dashboard.monthlyActivity].reverse()}
            columns={[
              { title: 'Tháng', dataIndex: 'month', render: (value: string) => dayjs(`${value}-01`).format('MM/YYYY') },
              { title: 'Nhập kho', dataIndex: 'inbound', align: 'right', render: (v: number) => <span className="tabular-nums">{v}</span> },
              { title: 'Xuất kho', dataIndex: 'outbound', align: 'right', render: (v: number) => <span className="tabular-nums">{v}</span> },
              { title: 'Điều chuyển nội bộ', dataIndex: 'internal', align: 'right', render: (v: number) => <span className="tabular-nums">{v}</span> },
            ]}
          />
        </Card>
        <Card className="min-w-0 lg:col-span-5" title={<span className="inline-flex items-center gap-2 text-(length:--font-size-lg) font-semibold"><HistoryOutlined aria-hidden="true" />Quyết định gần đây</span>}>
          {dashboard.recentDecisions.length === 0 ? <EmptyState variant="simple" description="Chưa có quyết định nào được ghi nhận." /> : (
            <ul className="space-y-3">
              {dashboard.recentDecisions.map((event) => (
                <li key={event.id} className="text-(length:--font-size-sm)">
                  <p className="font-medium text-text-main">{event.actor}, {event.actionLabel}</p>
                  <p className="text-text-secondary">{event.subjectLabel}, <span className="font-mono">{event.subjectId}</span>, {dayjs(event.occurredAt).format('HH:mm DD/MM/YYYY')}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </PageContainer>
  );
};
