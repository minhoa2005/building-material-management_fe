import { DownloadOutlined, EyeOutlined, FileSearchOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useMemo, useState, type FC } from 'react';
import { Alert, Button, Card, CollapsibleFilters, DataTable, EmptyState, Input, PageContainer, PageHeader, Radio, SearchFilterInput, Select, SideDrawer, Spin, TableSkeleton, Tag, message } from '@shared/ui';
import { downloadTableWorkbook } from '@shared/lib/excel';
import { useGetAuditLogOptionsQuery, useGetAuditLogQuery, useGetAuditLogsQuery, useLazyGetAuditLogsQuery, type AuditLogQuery, type AuditLogRow } from './api/systemApi';

const TITLE = 'Nhật ký hệ thống';
const RESULT_LABEL: Record<AuditLogRow['result'], { label: string; color?: string }> = {
  SUCCESS: { label: 'Thành công', color: 'success' }, REJECTED: { label: 'Bị từ chối', color: 'warning' }, FAILED: { label: 'Thất bại', color: 'error' },
};
// Raw database ids (24 hex) mean nothing to the reader; the list shows them only in the detail drawer (25/11/2026).
const isRawId = (value?: string | null) => !value || /^[0-9a-f]{24}$/i.test(value);
const show = (value: unknown) => (value == null || value === '' ? '—' : typeof value === 'object' ? JSON.stringify(value) : String(value));

function AuditDetail({ id, onClose, onShowSubject }: { id: string | null; onClose: () => void; onShowSubject: (subjectId: string) => void }) {
  const { currentData, isFetching, error } = useGetAuditLogQuery(id ?? '', { skip: !id });
  const event = currentData?.data;
  return (
    <SideDrawer open={Boolean(id)} onClose={onClose} title="Chi tiết nhật ký">
      {isFetching ? <div className="flex justify-center py-6"><Spin /></div> : error ? <Alert type="error" showIcon message={auditDetailErrorMessage(error)} /> : !event ? <Alert type="error" showIcon message="Không tìm thấy bản ghi nhật ký." /> : (
        <div className="space-y-6">
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div><dt className="text-(length:--font-size-sm) text-text-secondary">Thời gian</dt><dd className="tabular-nums">{dayjs(event.occurredAt).format('DD/MM/YYYY HH:mm:ss')}</dd></div>
            <div><dt className="text-(length:--font-size-sm) text-text-secondary">Người thực hiện</dt><dd>{actorText(event)}</dd></div>
            <div><dt className="text-(length:--font-size-sm) text-text-secondary">Thao tác</dt><dd>{event.actionLabel}</dd></div>
            <div><dt className="text-(length:--font-size-sm) text-text-secondary">Mã thao tác (kỹ thuật)</dt><dd className="break-all font-mono text-(length:--font-size-sm)">{event.action}</dd></div>
            <div><dt className="text-(length:--font-size-sm) text-text-secondary">Kết quả</dt><dd><Tag color={RESULT_LABEL[event.result].color}>{RESULT_LABEL[event.result].label}</Tag></dd></div>
            <div><dt className="text-(length:--font-size-sm) text-text-secondary">Đối tượng</dt><dd>{event.subjectLabel}</dd></div>
            <div><dt className="text-(length:--font-size-sm) text-text-secondary">Mã đối tượng</dt><dd className="break-all font-mono text-(length:--font-size-sm)">{event.subjectId}</dd><Button variant="link" size="sm" className="px-0" onClick={() => onShowSubject(event.subjectId)}>Xem mọi thao tác trên đối tượng này</Button></div>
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

type ViewMode = 'events' | 'subjects';
const EXPORT_PAGE = 100;
const EXPORT_MAX = 20000;
function actorText(row: AuditLogRow) {
  if (row.actorSnapshot?.username) return `${row.actorSnapshot.username} (${row.actorSnapshot.roleCode})`;
  if (row.actorType === 'SYSTEM') return 'Hệ thống';
  return row.actor ? `${row.actor.fullName} (${row.actor.username})` : 'Không rõ người dùng';
}

function auditDetailErrorMessage(error: unknown) {
  if (error && typeof error === 'object' && 'status' in error) {
    if (error.status === 403) return 'Bạn không có quyền xem bản ghi nhật ký này.';
    if (error.status === 404) return 'Không tìm thấy bản ghi nhật ký.';
  }
  return 'Không tải được bản ghi nhật ký.';
}

/** Events of the loaded page grouped by the record they touched, in first-seen (newest) order. */
function groupBySubject(rows: AuditLogRow[]) {
  const groups = new Map<string, { key: string; label: string; subjectId: string; rows: AuditLogRow[] }>();
  for (const row of rows) {
    const key = `${row.subjectType}:${row.subjectId}`;
    // Many records share one label ("Tài khoản"); name the account when the actor acted on their own account.
    const label = row.actor && row.actor.id === row.subjectId ? `${row.subjectLabel}, ${row.actor.fullName}` : row.subjectLabel;
    const group = groups.get(key) ?? { key, label, subjectId: row.subjectId, rows: [] };
    group.rows.push(row);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/**
 * Downloads every event matching the current filters as Excel (25/11/2026: the audit log had no export). Pages of 100
 * (the API limit) are fetched in turn; more than 20,000 events asks the admin to narrow the filters first.
 */
function AuditExportButton({ query, disabled }: { query: AuditLogQuery; disabled: boolean }) {
  const [load] = useLazyGetAuditLogsQuery();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const rows: AuditLogRow[] = [];
      for (let pageNo = 1; ; pageNo++) {
        const result = (await load({ ...query, page: pageNo, limit: EXPORT_PAGE }).unwrap()).data;
        rows.push(...result.items);
        if (result.total > EXPORT_MAX) { message.warning(`Có ${result.total} bản ghi, vượt ${EXPORT_MAX}. Hãy thu hẹp bộ lọc rồi xuất lại.`); return; }
        if (!result.items.length || rows.length >= result.total) break;
      }
      if (!rows.length) { message.warning('Không có bản ghi phù hợp để xuất.'); return; }
      await downloadTableWorkbook(TITLE, ['Thời gian', 'Người thực hiện', 'Thao tác', 'Mã thao tác', 'Đối tượng', 'Mã đối tượng', 'Lý do / ghi chú', 'Kết quả', 'Số trường thay đổi'],
        rows.map((row) => [dayjs(row.occurredAt).format('DD/MM/YYYY HH:mm:ss'), actorText(row), row.actionLabel, row.action, row.subjectLabel, row.subjectId, row.reason ?? '', RESULT_LABEL[row.result].label, row.changeCount]));
    } catch { /* RTK Query failures are toasted by the global error middleware. */ } finally { setBusy(false); }
  };
  return <Button variant="outline" leftIcon={<DownloadOutlined aria-hidden="true" />} loading={busy} disabled={disabled} onClick={() => void run()}>Xuất Excel</Button>;
}

export const AuditLogPage: FC = () => {
  const [query, setQuery] = useState<AuditLogQuery>({ page: 1, limit: 20 });
  const [searchText, setSearchText] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>('events');
  const options = useGetAuditLogOptionsQuery();
  const { data, error, isFetching, refetch } = useGetAuditLogsQuery(query);
  const page = data?.data;
  const update = (patch: Partial<AuditLogQuery>) => setQuery((prev) => ({ ...prev, ...patch, page: patch.page ?? 1 }));
  const activeFilters = [query.search, query.action, query.subjectType, query.actorId, query.result, query.from, query.to].filter(Boolean).length;
  const filtered = activeFilters > 0;
  const showSubject = (subjectId: string) => { setSelected(null); setSearchText(subjectId); setView('events'); update({ search: subjectId }); };
  const groups = useMemo(() => groupBySubject(page?.items ?? []), [page]);

  return (
    <PageContainer>
      <PageHeader title={TITLE} icon={<FileSearchOutlined />} breadcrumbItems={['Quản trị hệ thống', TITLE]} subtitle="Mọi thao tác đã ghi nhận: đăng nhập, phê duyệt, ghi sổ, thay đổi tài khoản và cấu hình. Chỉ đọc."
        extra={<AuditExportButton query={query} disabled={isFetching || Boolean(error) || !page?.total} />} />
      <CollapsibleFilters activeCount={activeFilters} className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SearchFilterInput value={searchText} onChange={setSearchText} onSearch={() => update({ search: searchText.trim() || undefined })} onPressEnter={() => update({ search: searchText.trim() || undefined })} placeholder="Tìm theo lý do, thao tác, mã đối tượng" />
        <Select allowClear showSearch optionFilterProp="label" placeholder="Thao tác" aria-label="Lọc theo thao tác" value={query.action} options={options.data?.data.actions ?? []} onChange={(v?: string) => update({ action: v })} />
        <Select allowClear showSearch optionFilterProp="label" placeholder="Người thực hiện" aria-label="Lọc theo người thực hiện" value={query.actorId} options={options.data?.data.actors ?? []} onChange={(v?: string) => update({ actorId: v })} />
        <Select allowClear showSearch optionFilterProp="label" placeholder="Loại đối tượng" aria-label="Lọc theo loại đối tượng" value={query.subjectType} options={options.data?.data.subjectTypes ?? []} onChange={(v?: string) => update({ subjectType: v })} />
        <Select allowClear placeholder="Kết quả" aria-label="Lọc theo kết quả" value={query.result} options={Object.entries(RESULT_LABEL).map(([value, r]) => ({ value, label: r.label }))} onChange={(v?: string) => update({ result: v })} />
        <Input type="date" aria-label="Từ ngày" value={query.from ? dayjs(query.from).format('YYYY-MM-DD') : ''} onChange={(e) => update({ from: e.target.value ? dayjs(e.target.value).startOf('day').toISOString() : undefined })} />
        <Input type="date" aria-label="Đến ngày" value={query.to ? dayjs(query.to).format('YYYY-MM-DD') : ''} onChange={(e) => update({ to: e.target.value ? dayjs(e.target.value).endOf('day').toISOString() : undefined })} />
        {filtered && <Button variant="outline" onClick={() => { setSearchText(''); setQuery({ page: 1, limit: query.limit }); }}>Xoá bộ lọc</Button>}
      </CollapsibleFilters>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-(length:--font-size-sm) text-text-secondary">Cách xem</span>
        <Radio.Group optionType="button" aria-label="Cách xem nhật ký" value={view} onChange={(e) => setView(e.target.value as ViewMode)}
          options={[{ value: 'events', label: 'Từng thao tác' }, { value: 'subjects', label: 'Gộp theo đối tượng' }]} />
      </div>
      {error ? <Alert type="error" showIcon message="Không tải được nhật ký hệ thống." action={<Button variant="outline" size="sm" onClick={() => void refetch()}>Thử lại</Button>} /> : view === 'subjects' ? (
        <section aria-label="Nhật ký gộp theo đối tượng" className="space-y-4">
          <p className="m-0 text-(length:--font-size-sm) text-text-secondary">Gộp {page?.items.length ?? 0} thao tác của trang {query.page} theo phiếu / đối tượng. Bấm “Xem mọi thao tác” để lọc toàn bộ lịch sử của một đối tượng.</p>
          {isFetching && !page ? <TableSkeleton ariaLabel="Đang tải nhật ký" /> : groups.map((group) => (
            <Card key={group.key} className="border-border-divider">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="m-0 text-(length:--font-size-lg) font-semibold text-text-main">{group.label}</h2>
                  <span className="block truncate font-mono text-(length:--font-size-sm) text-text-secondary">{isRawId(group.subjectId) ? `Mã …${group.subjectId.slice(-6)}` : group.subjectId}</span>
                  <span className="text-(length:--font-size-sm) text-text-secondary">{group.rows.length} thao tác</span>
                </div>
                <Button variant="outline" size="sm" onClick={() => showSubject(group.subjectId)}>Xem mọi thao tác</Button>
              </div>
              <ul className="m-0 list-none divide-y divide-border-divider p-0">
                {group.rows.map((row) => (
                  <li key={row.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                    <span className="whitespace-nowrap tabular-nums text-text-secondary">{dayjs(row.occurredAt).format('DD/MM/YYYY HH:mm:ss')}</span>
                    <span className="min-w-0 flex-1 text-text-main">{row.actionLabel}<span className="block text-(length:--font-size-sm) text-text-secondary">{actorText(row)}</span></span>
                    <Tag color={RESULT_LABEL[row.result].color}>{RESULT_LABEL[row.result].label}</Tag>
                    <Button variant="ghost" size="sm" icon={<EyeOutlined />} aria-label={`Xem chi tiết ${row.actionLabel}`} onClick={() => setSelected(row.id)} />
                  </li>
                ))}
              </ul>
            </Card>
          ))}
          {page && page.total > query.limit && (
            <div className="flex items-center justify-end gap-2">
              <Button variant="outline" size="sm" disabled={query.page <= 1 || isFetching} onClick={() => update({ page: query.page - 1 })}>Trang trước</Button>
              <span className="tabular-nums text-text-secondary">Trang {query.page}/{Math.ceil(page.total / query.limit)}</span>
              <Button variant="outline" size="sm" disabled={query.page * query.limit >= page.total || isFetching} onClick={() => update({ page: query.page + 1 })}>Trang sau</Button>
            </div>
          )}
          {!isFetching && page && page.items.length === 0 && <EmptyState variant="simple" description={filtered ? 'Không có bản ghi khớp bộ lọc.' : 'Chưa có bản ghi nhật ký nào.'} />}
        </section>
      ) : (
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
              { title: 'Thời gian', dataIndex: 'occurredAt', render: (v: string) => <span className="whitespace-nowrap tabular-nums">{dayjs(v).format('DD/MM/YYYY HH:mm:ss')}</span> },
              { title: 'Người thực hiện', key: 'actor', render: (_, row) => actorText(row) },
              { title: 'Thao tác', key: 'action', render: (_, row) => row.actionLabel },
              { title: 'Đối tượng', key: 'subject', render: (_, row) => <span>{row.subjectLabel}{!isRawId(row.subjectId) && <span className="block max-w-56 truncate font-mono text-(length:--font-size-sm) text-text-secondary">{row.subjectId}</span>}</span> },
              { title: 'Lý do / ghi chú', dataIndex: 'reason', render: (v: string | null) => <span className="line-clamp-2 max-w-80 break-words">{v ?? '—'}</span> },
              { title: 'Kết quả', dataIndex: 'result', render: (v: AuditLogRow['result']) => <Tag color={RESULT_LABEL[v].color}>{RESULT_LABEL[v].label}</Tag> },
              { title: '', key: 'view', fixed: 'right', render: (_, row) => <Button variant="ghost" size="sm" icon={<EyeOutlined />} aria-label={`Xem chi tiết ${row.actionLabel}`} onClick={() => setSelected(row.id)} /> },
            ]}
          />
          {!isFetching && page && page.items.length === 0 && <EmptyState variant="simple" description={filtered ? 'Không có bản ghi khớp bộ lọc.' : 'Chưa có bản ghi nhật ký nào.'} />}
        </>
      )}
      <AuditDetail id={selected} onClose={() => setSelected(null)} onShowSubject={showSubject} />
    </PageContainer>
  );
};
