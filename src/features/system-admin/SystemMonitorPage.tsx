import { BugOutlined, CheckOutlined, CloudServerOutlined, DatabaseOutlined, DashboardOutlined, MailOutlined, ReloadOutlined, ThunderboltOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useState, type FC, type ReactNode } from 'react';
import { Alert, Button, Card, DataTable, EmptyState, PageContainer, PageHeader, Radio, SearchFilterInput, Select, Tag, message } from '@shared/ui';
import { useGetErrorLogsQuery, useGetMonitorQuery, useResolveErrorLogMutation, type ErrorLogQuery, type ErrorLogRow } from './api/systemApi';

const TITLE = 'Giám sát máy chủ';
const SOURCE_LABEL: Record<ErrorLogRow['source'], string> = { HTTP: 'Yêu cầu API', WORKER: 'Tác vụ nền', PROCESS: 'Tiến trình' };

const duration = (seconds: number) => {
  const d = Math.floor(seconds / 86400); const h = Math.floor((seconds % 86400) / 3600); const m = Math.floor((seconds % 3600) / 60);
  return [d && `${d} ngày`, h && `${h} giờ`, `${m} phút`].filter(Boolean).join(' ');
};

function Metric({ icon, label, value, hint, tone }: { icon: ReactNode; label: string; value: ReactNode; hint?: ReactNode; tone?: 'danger' | 'success' }) {
  return (
    <Card className="h-full">
      <div className="flex items-start gap-4">
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-bg-brand-soft text-(length:--font-size-lg) text-text-brand">{icon}</span>
        <div className="min-w-0">
          <p className="text-(length:--font-size-sm) text-text-secondary">{label}</p>
          <p className={`text-(length:--font-size-xl) font-bold tabular-nums ${tone === 'danger' ? 'text-text-danger' : tone === 'success' ? 'text-text-success' : 'text-text-main'}`}>{value}</p>
          {hint && <p className="text-(length:--font-size-sm) text-text-secondary">{hint}</p>}
        </div>
      </div>
    </Card>
  );
}

function ErrorLogs() {
  const [query, setQuery] = useState<ErrorLogQuery>({ page: 1, limit: 20, status: 'open' });
  const [searchText, setSearchText] = useState('');
  const { data, error, isFetching, refetch } = useGetErrorLogsQuery(query, { pollingInterval: 30_000 });
  const [resolve, { isLoading: resolving, originalArgs }] = useResolveErrorLogMutation();
  const page = data?.data;
  const update = (patch: Partial<ErrorLogQuery>) => setQuery((prev) => ({ ...prev, ...patch, page: 1 }));

  return (
    <Card title={<span className="inline-flex items-center gap-2 text-(length:--font-size-lg) font-semibold"><BugOutlined aria-hidden="true" />Nhật ký lỗi</span>}>
      <div className="space-y-4">
        <p className="text-(length:--font-size-sm) text-text-secondary">Lỗi máy chủ (mã 5xx), lỗi tác vụ nền và lỗi tiến trình. Các lỗi giống nhau được gộp, đếm số lần xảy ra. Không lưu dữ liệu người dùng gửi lên.</p>
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <Radio.Group optionType="button" value={query.status} onChange={(e) => update({ status: e.target.value })} options={[{ value: 'open', label: 'Chưa xử lý' }, { value: 'resolved', label: 'Đã xử lý' }, { value: 'all', label: 'Tất cả' }]} />
          <div className="grid gap-2 sm:grid-cols-2 md:w-2/3">
            <Select allowClear placeholder="Nguồn lỗi" aria-label="Lọc theo nguồn lỗi" value={query.source} options={Object.entries(SOURCE_LABEL).map(([value, label]) => ({ value, label }))} onChange={(v?: string) => update({ source: v })} />
            <SearchFilterInput value={searchText} onChange={setSearchText} onSearch={() => update({ search: searchText.trim() || undefined })} onPressEnter={() => update({ search: searchText.trim() || undefined })} placeholder="Tìm theo nội dung, đường dẫn" />
          </div>
        </div>
        {error ? <Alert type="error" showIcon message="Không tải được nhật ký lỗi." action={<Button variant="outline" size="sm" onClick={() => void refetch()}>Thử lại</Button>} /> : page && page.items.length === 0 && !isFetching ? (
          <EmptyState variant="simple" description={query.status === 'open' ? 'Không có lỗi nào chưa xử lý.' : 'Không có lỗi khớp bộ lọc.'} />
        ) : (
          <>
            <DataTable<ErrorLogRow>
              bare
              loading={isFetching && !data}
              rowKey="id"
              dataSource={page?.items ?? []}
              total={page?.total ?? 0}
              page={query.page}
              pageSize={query.limit}
              onPageChange={(p, size) => setQuery((prev) => ({ ...prev, page: size !== prev.limit ? 1 : p, limit: size }))}
              scroll={{ x: 'max-content' }}
              columns={[
                { title: 'Lần cuối', dataIndex: 'lastSeenAt', render: (v: string) => <span className="whitespace-nowrap tabular-nums">{dayjs(v).format('HH:mm DD/MM/YYYY')}</span> },
                { title: 'Nguồn', key: 'source', render: (_, row) => <span>{SOURCE_LABEL[row.source]}{row.statusCode && <span className="block text-(length:--font-size-sm) text-text-secondary">HTTP {row.statusCode}</span>}</span> },
                { title: 'Vị trí', key: 'path', render: (_, row) => <span className="break-all font-mono text-(length:--font-size-sm)">{[row.method, row.path].filter(Boolean).join(' ') || '—'}</span> },
                {
                  title: 'Nội dung', key: 'message', render: (_, row) => (
                    <div className="max-w-xl">
                      <p className="break-words text-text-main">{row.errorName && <span className="font-mono">{row.errorName}: </span>}{row.message}</p>
                      {row.stack && (
                        <details className="mt-1">
                          <summary className="cursor-pointer text-(length:--font-size-sm) text-text-brand">Xem stack trace</summary>
                          <pre className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-md bg-bg-surface p-2 text-(length:--font-size-sm)">{row.stack}</pre>
                        </details>
                      )}
                    </div>
                  ),
                },
                { title: 'Số lần', dataIndex: 'count', align: 'right', render: (v: number) => <span className="tabular-nums">{v}</span> },
                {
                  title: 'Xử lý', key: 'resolve', fixed: 'right', render: (_, row) => row.resolvedAt
                    ? <span className="text-(length:--font-size-sm) text-text-secondary">{row.resolvedBy ?? 'Đã xử lý'}<span className="block tabular-nums">{dayjs(row.resolvedAt).format('DD/MM HH:mm')}</span></span>
                    : <Button variant="outline" size="sm" leftIcon={<CheckOutlined aria-hidden="true" />} loading={resolving && originalArgs === row.id} onClick={async () => {
                      try { await resolve(row.id).unwrap(); message.success('Đã đánh dấu lỗi đã xử lý.'); } catch { /* Reported globally. */ }
                    }}>Đã xử lý</Button>,
                },
              ]}
            />
          </>
        )}
      </div>
    </Card>
  );
}

export const SystemMonitorPage: FC = () => {
  const { data, error, isFetching, refetch } = useGetMonitorQuery(undefined, { pollingInterval: 30_000, refetchOnMountOrArgChange: true });
  const m = data?.data;
  return (
    <PageContainer>
      <PageHeader
        title={TITLE}
        icon={<CloudServerOutlined />}
        breadcrumbItems={['Quản trị hệ thống', TITLE]}
        subtitle={m ? `Tự làm mới mỗi 30 giây, kiểm tra lúc ${dayjs(m.checkedAt).format('HH:mm:ss')}` : 'Tình trạng máy chủ, cơ sở dữ liệu, tác vụ nền và lỗi.'}
        extra={<Button variant="outline" leftIcon={<ReloadOutlined aria-hidden="true" />} loading={isFetching} onClick={() => void refetch()}>Làm mới</Button>}
      />
      {error && <Alert type="error" showIcon message="Không lấy được tình trạng server." description="Máy chủ có thể đang quá tải hoặc mất kết nối." action={<Button variant="outline" size="sm" onClick={() => void refetch()}>Thử lại</Button>} />}
      {m && (
        <>
          {m.server.status !== 'OK' && <Alert type="warning" showIcon message={`Cơ sở dữ liệu: ${m.database.stateLabel}`} description="API có thể trả lỗi cho tới khi kết nối được khôi phục." />}
          {!m.background.emailEnabled && <Alert type="warning" showIcon message="Email thông báo chưa được cấu hình." description="Mật khẩu của tài khoản mới, đặt lại mật khẩu và thông báo sẽ không được gửi qua email cho tới khi cấu hình máy chủ gửi thư." />}
          <section aria-label="Chỉ số server" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric icon={<CloudServerOutlined />} label="Trạng thái" value={m.server.status === 'OK' ? 'Hoạt động bình thường' : 'Suy giảm'} tone={m.server.status === 'OK' ? 'success' : 'danger'} hint={`Chạy liên tục ${duration(m.server.uptimeSeconds)}, ${m.server.environment}`} />
            <Metric icon={<DatabaseOutlined />} label="Cơ sở dữ liệu" value={m.database.pingMs != null ? `${m.database.pingMs} ms` : m.database.stateLabel} hint={m.database.name ? `${m.database.name}, ${m.database.collections ?? '?'} collection, ${m.database.dataSizeMb ?? '?'} MB` : m.database.stateLabel} />
            <Metric icon={<ThunderboltOutlined />} label="Thời gian phản hồi (p95)" value={`${m.requests.p95Ms} ms`} hint={`Trung vị ${m.requests.p50Ms} ms, ${m.requests.last5Minutes} yêu cầu/5 phút`} />
            <Metric icon={<BugOutlined />} label="Lỗi chưa xử lý" value={m.errors.open} tone={m.errors.open ? 'danger' : undefined} hint={`${m.errors.last24h} loại lỗi xuất hiện trong 24 giờ`} />
          </section>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card title={<span className="inline-flex items-center gap-2 text-(length:--font-size-lg) font-semibold"><DashboardOutlined aria-hidden="true" />Tiến trình máy chủ</span>}>
              <dl className="grid grid-cols-2 gap-4 text-(length:--font-size-md)">
                <div><dt className="text-(length:--font-size-sm) text-text-secondary">Bộ nhớ (RSS)</dt><dd className="tabular-nums">{m.server.memory ? `${m.server.memory.rssMb} MB` : 'Không đo được trên nền tảng này'}</dd></div>
                <div><dt className="text-(length:--font-size-sm) text-text-secondary">Heap đang dùng</dt><dd className="tabular-nums">{m.server.memory ? `${m.server.memory.heapUsedMb} / ${m.server.memory.heapTotalMb} MB` : 'Không đo được trên nền tảng này'}</dd></div>
                <div><dt className="text-(length:--font-size-sm) text-text-secondary">Node.js</dt><dd>{m.server.node}</dd></div>
                <div><dt className="text-(length:--font-size-sm) text-text-secondary">Nền tảng</dt><dd>{m.server.platform}</dd></div>
                <div><dt className="text-(length:--font-size-sm) text-text-secondary">Máy chủ</dt><dd className="break-all">{m.server.hostname ?? '—'}</dd></div>
                <div><dt className="text-(length:--font-size-sm) text-text-secondary">Tải CPU (1 / 5 / 15 phút)</dt><dd className="tabular-nums">{m.server.loadAverage ? m.server.loadAverage.join(' / ') : '—'}</dd></div>
                <div><dt className="text-(length:--font-size-sm) text-text-secondary">Tổng yêu cầu từ khi khởi động</dt><dd className="tabular-nums">{m.requests.total.toLocaleString('vi-VN')}</dd></div>
                <div><dt className="text-(length:--font-size-sm) text-text-secondary">Lỗi 5xx / 4xx</dt><dd className="tabular-nums">{m.requests.errors5xx} / {m.requests.errors4xx}</dd></div>
              </dl>
              <p className="mt-4 text-(length:--font-size-sm) text-text-secondary">Số liệu yêu cầu tính riêng cho tiến trình hiện tại và đặt lại khi máy chủ khởi động lại.</p>
            </Card>
            <Card title={<span className="inline-flex items-center gap-2 text-(length:--font-size-lg) font-semibold"><MailOutlined aria-hidden="true" />Tác vụ nền</span>}>
              <dl className="grid grid-cols-2 gap-4 text-(length:--font-size-md)">
                <div><dt className="text-(length:--font-size-sm) text-text-secondary">Email thông báo</dt><dd>{m.background.emailEnabled ? <Tag color="success">Đang bật</Tag> : <Tag>Chưa cấu hình</Tag>}</dd></div>
                <div><dt className="text-(length:--font-size-sm) text-text-secondary">Email chờ / lỗi / đã gửi</dt><dd className="tabular-nums">{m.background.emails.PENDING ?? 0} / {m.background.emails.FAILED ?? 0} / {m.background.emails.SENT ?? 0}</dd></div>
                <div><dt className="text-(length:--font-size-sm) text-text-secondary">Sự kiện thông báo chờ / lỗi</dt><dd className="tabular-nums">{(m.background.events.PENDING ?? 0) + (m.background.events.PROCESSING ?? 0)} / {m.background.events.FAILED ?? 0}</dd></div>
                <div><dt className="text-(length:--font-size-sm) text-text-secondary">Quét tồn dưới ngưỡng lần cuối</dt><dd className="tabular-nums">{m.background.lowStockLastScan ? dayjs(m.background.lowStockLastScan).format('HH:mm DD/MM/YYYY') : 'Chưa chạy'}</dd></div>
              </dl>
            </Card>
          </div>
        </>
      )}
      <ErrorLogs />
    </PageContainer>
  );
};
