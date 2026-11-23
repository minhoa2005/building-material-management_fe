import { EyeOutlined, FileSearchOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useState, type FC } from 'react';
import { Alert, Button, DataTable, EmptyState, Input, PageContainer, PageHeader, SearchFilterInput, Select, SideDrawer, Spin, Tag } from '@shared/ui';
import { useGetAuditLogOptionsQuery, useGetAuditLogQuery, useGetAuditLogsQuery, type AuditLogQuery, type AuditLogRow } from './api/systemApi';

const TITLE = 'Nhật ký hệ thống';
const RESULT_LABEL: Record<AuditLogRow['result'], { label: string; color?: string }> = {
  SUCCESS: { label: 'Thành công', color: 'success' }, REJECTED: { label: 'Bị từ chối', color: 'warning' }, FAILED: { label: 'Thất bại', color: 'error' },
};
const show = (value: unknown) => (value == null || value === '' ? '—' : typeof value === 'object' ? JSON.stringify(value) : String(value));

function AuditDetail({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { data, isFetching, error } = useGetAuditLogQuery(id ?? '', { skip: !id });
  const event = data?.data;
  return (
    <SideDrawer open={Boolean(id)} onClose={onClose} title="Chi tiết nhật ký">
      {isFetching ? <div className="flex justify-center py-6"><Spin /></div> : error || !event ? <Alert type="error" showIcon message="Không tải được bản ghi nhật ký." /> : (
        <div className="space-y-6">
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div><dt className="text-(length:--font-size-sm) text-text-secondary">Thời gian</dt><dd className="tabular-nums">{dayjs(event.occurredAt).format('HH:mm:ss DD/MM/YYYY')}</dd></div>
            <div><dt className="text-(length:--font-size-sm) text-text-secondary">Người thực hiện</dt><dd>{event.actor ? `${event.actor.fullName} (${event.actor.username})` : 'Hệ thống'}</dd></div>
            <div><dt className="text-(length:--font-size-sm) text-text-secondary">Thao tác</dt><dd>{event.actionLabel} <span className="font-mono text-(length:--font-size-sm) text-text-secondary">{event.action}</span></dd></div>
            <div><dt className="text-(length:--font-size-sm) text-text-secondary">Kết quả</dt><dd><Tag color={RESULT_LABEL[event.result].color}>{RESULT_LABEL[event.result].label}</Tag></dd></div>
            <div><dt className="text-(length:--font-size-sm) text-text-secondary">Đối tượng</dt><dd>{event.subjectLabel}</dd></div>
            <div><dt className="text-(length:--font-size-sm) text-text-secondary">Mã đối tượng</dt><dd className="break-all font-mono text-(length:--font-size-sm)">{event.subjectId}</dd></div>
            {(event.versionBefore != null || event.versionAfter != null) && <div><dt className="text-(length:--font-size-sm) text-text-secondary">Phiên bản</dt><dd className="tabular-nums">{show(event.versionBefore)} → {show(event.versionAfter)}</dd></div>}
            {event.reason && <div className="sm:col-span-2"><dt className="text-(length:--font-size-sm) text-text-secondary">Lý do / ghi chú</dt><dd className="break-words">{event.reason}</dd></div>}
          </dl>
          <section aria-labelledby="audit-changes">
            <h3 id="audit-changes" className="mb-2 font-semibold text-text-main">Dữ liệu thay đổi</h3>
            {event.changes.length === 0 ? <p className="text-(length:--font-size-sm) text-text-secondary">Không có trường dữ liệu nào được ghi lại.</p> : (
              <ul className="divide-y divide-border-divider rounded-md border border-border-divider">
                {event.changes.map((change, index) => (
                  <li key={`${change.field}:${index}`} className="grid gap-1 p-3 text-(length:--font-size-sm)">
                    <span className="font-mono font-medium text-text-main">{change.field}</span>
                    <span className="break-all text-text-secondary">Trước: {show(change.before)}</span>
                    <span className="break-all text-text-main">Sau: {show(change.after)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </SideDrawer>
  );
}

export const AuditLogPage: FC = () => {
  const [query, setQuery] = useState<AuditLogQuery>({ page: 1, limit: 20 });
  const [searchText, setSearchText] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const options = useGetAuditLogOptionsQuery();
  const { data, error, isFetching, refetch } = useGetAuditLogsQuery(query);
  const page = data?.data;
  const update = (patch: Partial<AuditLogQuery>) => setQuery((prev) => ({ ...prev, ...patch, page: patch.page ?? 1 }));
  const filtered = Boolean(query.search || query.action || query.subjectType || query.actorId || query.result || query.from || query.to);

  return (
    <PageContainer>
      <PageHeader title={TITLE} icon={<FileSearchOutlined />} breadcrumbItems={['Quản trị hệ thống', TITLE]} subtitle="Mọi thao tác đã ghi nhận: đăng nhập, phê duyệt, ghi sổ, thay đổi tài khoản và cấu hình. Chỉ đọc." />
      <section aria-label="Bộ lọc" className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SearchFilterInput value={searchText} onChange={setSearchText} onSearch={() => update({ search: searchText.trim() || undefined })} onPressEnter={() => update({ search: searchText.trim() || undefined })} placeholder="Tìm theo lý do, thao tác, mã đối tượng" />
        <Select allowClear showSearch optionFilterProp="label" placeholder="Thao tác" aria-label="Lọc theo thao tác" value={query.action} options={options.data?.data.actions ?? []} onChange={(v?: string) => update({ action: v })} />
        <Select allowClear showSearch optionFilterProp="label" placeholder="Người thực hiện" aria-label="Lọc theo người thực hiện" value={query.actorId} options={options.data?.data.actors ?? []} onChange={(v?: string) => update({ actorId: v })} />
        <Select allowClear showSearch optionFilterProp="label" placeholder="Loại đối tượng" aria-label="Lọc theo loại đối tượng" value={query.subjectType} options={options.data?.data.subjectTypes ?? []} onChange={(v?: string) => update({ subjectType: v })} />
        <Select allowClear placeholder="Kết quả" aria-label="Lọc theo kết quả" value={query.result} options={Object.entries(RESULT_LABEL).map(([value, r]) => ({ value, label: r.label }))} onChange={(v?: string) => update({ result: v })} />
        <Input type="date" aria-label="Từ ngày" value={query.from ? dayjs(query.from).format('YYYY-MM-DD') : ''} onChange={(e) => update({ from: e.target.value ? dayjs(e.target.value).startOf('day').toISOString() : undefined })} />
        <Input type="date" aria-label="Đến ngày" value={query.to ? dayjs(query.to).format('YYYY-MM-DD') : ''} onChange={(e) => update({ to: e.target.value ? dayjs(e.target.value).endOf('day').toISOString() : undefined })} />
        {filtered && <Button variant="outline" onClick={() => { setSearchText(''); setQuery({ page: 1, limit: query.limit }); }}>Xoá bộ lọc</Button>}
      </section>
      {error ? <Alert type="error" showIcon message="Không tải được nhật ký hệ thống." action={<Button variant="outline" size="sm" onClick={() => void refetch()}>Thử lại</Button>} /> : (
        <>
          <DataTable<AuditLogRow>
            title="Bản ghi nhật ký"
            loading={isFetching}
            rowKey="id"
            dataSource={page?.items ?? []}
            total={page?.total ?? 0}
            page={query.page}
            pageSize={query.limit}
            onPageChange={(p, size) => setQuery((prev) => ({ ...prev, page: size !== prev.limit ? 1 : p, limit: size }))}
            scroll={{ x: 'max-content' }}
            columns={[
              { title: 'Thời gian', dataIndex: 'occurredAt', render: (v: string) => <span className="whitespace-nowrap tabular-nums">{dayjs(v).format('HH:mm:ss DD/MM/YYYY')}</span> },
              { title: 'Người thực hiện', key: 'actor', render: (_, row) => row.actor ? <span>{row.actor.fullName}<span className="block text-(length:--font-size-sm) text-text-secondary">{row.actor.username}</span></span> : 'Hệ thống' },
              { title: 'Thao tác', key: 'action', render: (_, row) => <span>{row.actionLabel}{row.actionLabel !== row.action && <span className="block font-mono text-(length:--font-size-sm) text-text-secondary">{row.action}</span>}</span> },
              { title: 'Đối tượng', key: 'subject', render: (_, row) => <span>{row.subjectLabel}<span className="block max-w-56 truncate font-mono text-(length:--font-size-sm) text-text-secondary">{row.subjectId}</span></span> },
              { title: 'Lý do / ghi chú', dataIndex: 'reason', render: (v: string | null) => <span className="line-clamp-2 max-w-80 break-words">{v ?? '—'}</span> },
              { title: 'Kết quả', dataIndex: 'result', render: (v: AuditLogRow['result']) => <Tag color={RESULT_LABEL[v].color}>{RESULT_LABEL[v].label}</Tag> },
              { title: '', key: 'view', fixed: 'right', render: (_, row) => <Button variant="ghost" size="sm" icon={<EyeOutlined />} aria-label={`Xem chi tiết ${row.actionLabel}`} onClick={() => setSelected(row.id)} /> },
            ]}
          />
          {!isFetching && page && page.items.length === 0 && <EmptyState variant="simple" description={filtered ? 'Không có bản ghi khớp bộ lọc.' : 'Chưa có bản ghi nhật ký nào.'} />}
        </>
      )}
      <AuditDetail id={selected} onClose={() => setSelected(null)} />
    </PageContainer>
  );
};
