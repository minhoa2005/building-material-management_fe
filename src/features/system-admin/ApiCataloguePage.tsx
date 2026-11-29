import { ApiOutlined, DeleteOutlined, EditOutlined, PlusOutlined, SyncOutlined } from '@ant-design/icons';
import { useState, type FC } from 'react';
import { Alert, Button, Card, CollapsibleFilters, DataTable, Dialog, EmptyState, Form, Input, PageContainer, PageHeader, Radio, SearchFilterInput, Select, Switch, Tag, message } from '@shared/ui';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import {
  useCreateApiEndpointMutation, useDeleteApiEndpointMutation, useGetApiEndpointsQuery, useSyncApiEndpointsMutation, useUpdateApiEndpointMutation,
  type ApiEndpointInput, type ApiEndpointQuery, type ApiEndpointRow, type HttpMethod,
} from './api/systemApi';

const TITLE = 'Danh mục API';
const METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'ANY'];
const METHOD_COLOR: Record<HttpMethod, string> = { GET: 'blue', POST: 'green', PUT: 'gold', PATCH: 'purple', DELETE: 'red', ANY: 'default' };
type Failure = { data?: { message?: string; fieldErrors?: { path: string; message: string }[] } };

function EndpointDialog({ editing, open, onClose }: { editing: ApiEndpointRow | null; open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<ApiEndpointInput>();
  const [create, { isLoading: creating }] = useCreateApiEndpointMutation();
  const [update, { isLoading: updating }] = useUpdateApiEndpointMutation();
  const system = editing?.source === 'SYSTEM';
  const busy = creating || updating;

  const submit = async (values: ApiEndpointInput) => {
    try {
      if (editing) await update({ id: editing.id, body: system ? { name: values.name, description: values.description ?? '', module: values.module, isActive: values.isActive } : values }).unwrap();
      else await create(values).unwrap();
      message.success(editing ? 'Đã cập nhật API.' : 'Đã thêm API vào danh mục.');
      onClose();
    } catch (error) {
      const fields = ((error as Failure).data?.fieldErrors ?? []).map((f) => ({ name: f.path.replace(/^body\./, '') as keyof ApiEndpointInput, errors: [f.message] }));
      if (fields.length) form.setFields(fields);
    }
  };

  return (
    <Dialog open={open} onClose={() => !busy && onClose()} title={editing ? 'Sửa API' : 'Thêm API'} icon={<ApiOutlined />} width={640} destroyOnHidden>
      <Form form={form} layout="vertical" requiredMark disabled={busy} onFinish={(v) => void submit(v)} preserve={false}
        initialValues={editing ? { method: editing.method, url: editing.url, name: editing.name, description: editing.description, module: editing.module, isActive: editing.isActive } : { method: 'GET', isActive: true }}>
        {system && <Alert type="info" showIcon className="mb-4" message="API do hệ thống phát hiện: URL và phương thức lấy từ mã nguồn, chỉ sửa được tên, mô tả, module và trạng thái sử dụng." />}
        <div className="grid gap-4 sm:grid-cols-3">
          <Form.Item name="method" label="Phương thức" rules={[{ required: true, message: 'Chọn phương thức.' }]}>
            <Select disabled={system} options={METHODS.map((m) => ({ value: m, label: m === 'ANY' ? 'Mọi phương thức' : m }))} />
          </Form.Item>
          <Form.Item name="url" label="URL" className="sm:col-span-2" rules={[{ required: true, message: 'Nhập URL.' }, { pattern: /^\/\S*$/, message: 'URL bắt đầu bằng / và không chứa khoảng trắng.' }, { max: 300, message: 'Tối đa 300 ký tự.' }]} extra={system ? undefined : 'Ví dụ: /api/reports/custom hoặc đường dẫn dịch vụ ngoài cần theo dõi.'}>
            <Input disabled={system} className="font-mono" />
          </Form.Item>
        </div>
        <Form.Item name="name" label="Tên" rules={[{ required: true, whitespace: true, message: 'Nhập tên.' }, { min: 2, max: 160, message: 'Từ 2 đến 160 ký tự.' }]}>
          <Input />
        </Form.Item>
        <Form.Item name="description" label="Mô tả" rules={[{ max: 2000, message: 'Tối đa 2.000 ký tự.' }]}>
          <Input.TextArea rows={4} showCount maxLength={2000} />
        </Form.Item>
        <div className="grid gap-4 sm:grid-cols-2">
          <Form.Item name="module" label="Module" rules={[{ max: 80, message: 'Tối đa 80 ký tự.' }]} extra="Để trống để tự lấy từ URL.">
            <Input />
          </Form.Item>
          {editing && (
            <Form.Item name="isActive" label="Đang sử dụng" valuePropName="checked">
              <Switch />
            </Form.Item>
          )}
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-border-divider pt-4 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose} disabled={busy} className="w-full sm:w-auto">Huỷ</Button>
          <Button htmlType="submit" loading={busy} className="w-full sm:w-auto">{editing ? 'Lưu thay đổi' : 'Thêm API'}</Button>
        </div>
      </Form>
    </Dialog>
  );
}

export const ApiCataloguePage: FC = () => {
  const canEdit = useHasPermission('api_catalogue:update');
  const [query, setQuery] = useState<ApiEndpointQuery>({ page: 1, limit: 50 });
  const [searchText, setSearchText] = useState('');
  const [dialog, setDialog] = useState<{ open: boolean; editing: ApiEndpointRow | null }>({ open: false, editing: null });
  const [confirmDelete, setConfirmDelete] = useState<ApiEndpointRow | null>(null);
  // 'modules' lists every module with its API count (25/11/2026); picking one opens the list filtered to it.
  const [view, setView] = useState<'list' | 'modules'>('list');
  const { data, error, isFetching, refetch } = useGetApiEndpointsQuery(query);
  const [sync, { isLoading: syncing }] = useSyncApiEndpointsMutation();
  const [remove, { isLoading: removing }] = useDeleteApiEndpointMutation();
  const page = data?.data;
  const update = (patch: Partial<ApiEndpointQuery>) => setQuery((prev) => ({ ...prev, ...patch, page: patch.page ?? 1 }));
  const activeFilters = [query.search, query.module, query.method, query.source, query.status].filter(Boolean).length;
  const filtered = activeFilters > 0;

  const runSync = async () => {
    try {
      const result = (await sync().unwrap()).data;
      message.success(`Đã đồng bộ ${result.discovered} API: thêm mới ${result.inserted}, không còn trong mã nguồn ${result.missing}.`);
    } catch { /* Reported by the global error middleware. */ }
  };

  return (
    <PageContainer>
      <PageHeader
        title={TITLE}
        icon={<ApiOutlined />}
        breadcrumbItems={['Quản trị hệ thống', TITLE]}
        subtitle={page ? `${page.summary.SYSTEM ?? 0} API do hệ thống phát hiện, ${page.summary.MANUAL ?? 0} API thêm tay` : 'Danh sách API của hệ thống, lưu trong cơ sở dữ liệu.'}
        extra={canEdit && <>
          <Button variant="outline" leftIcon={<SyncOutlined aria-hidden="true" />} loading={syncing} onClick={() => void runSync()}>Đồng bộ từ hệ thống</Button>
          <Button leftIcon={<PlusOutlined aria-hidden="true" />} onClick={() => setDialog({ open: true, editing: null })}>Thêm API</Button>
        </>}
      />
      <CollapsibleFilters activeCount={activeFilters} className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <div className="xl:col-span-2"><SearchFilterInput value={searchText} onChange={setSearchText} onSearch={() => update({ search: searchText.trim() || undefined })} onPressEnter={() => update({ search: searchText.trim() || undefined })} placeholder="Tìm theo URL, tên, mô tả" /></div>
        <Select allowClear showSearch placeholder="Module" aria-label="Lọc theo module" value={query.module} options={(page?.modules ?? []).map((m) => ({ value: m, label: m }))} onChange={(v?: string) => update({ module: v })} />
        <Select allowClear placeholder="Phương thức" aria-label="Lọc theo phương thức" value={query.method} options={METHODS.map((m) => ({ value: m, label: m }))} onChange={(v?: string) => update({ method: v })} />
        <Select allowClear placeholder="Nguồn / trạng thái" aria-label="Lọc theo nguồn hoặc trạng thái" value={query.source ?? query.status}
          options={[{ value: 'SYSTEM', label: 'Hệ thống phát hiện' }, { value: 'MANUAL', label: 'Thêm tay' }, { value: 'missing', label: 'Không còn trong mã nguồn' }, { value: 'inactive', label: 'Ngừng sử dụng' }]}
          onChange={(v?: string) => update(v === 'SYSTEM' || v === 'MANUAL' ? { source: v, status: undefined } : { status: v, source: undefined })} />
      </CollapsibleFilters>
      {filtered && <div><Button variant="link" onClick={() => { setSearchText(''); setQuery({ page: 1, limit: query.limit }); }}>Xoá bộ lọc</Button></div>}
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-(length:--font-size-sm) text-text-secondary">Cách xem</span>
        <Radio.Group optionType="button" aria-label="Cách xem danh mục API" value={view} onChange={(e) => setView(e.target.value as 'list' | 'modules')}
          options={[{ value: 'list', label: 'Danh sách API' }, { value: 'modules', label: 'Theo module' }]} />
      </div>
      {error ? <Alert type="error" showIcon message="Không tải được danh mục API." action={<Button variant="outline" size="sm" onClick={() => void refetch()}>Thử lại</Button>} /> : view === 'modules' ? (
        <section aria-label="API theo module" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {(page?.moduleCounts ?? []).map((m) => (
            <Card key={m.module || '__none'} className={query.module === m.module ? 'border-border-brand' : 'border-border-divider'}>
              <div className="flex h-full flex-col gap-2">
                <h2 className="m-0 break-all text-(length:--font-size-lg) font-semibold text-text-main">{m.module || 'Chưa gán module'}</h2>
                <p className="m-0 flex-1 text-text-secondary"><strong className="tabular-nums text-text-main">{m.count}</strong> API{m.missing > 0 && <Tag color="warning" className="ml-2">{m.missing} không còn trong mã</Tag>}</p>
                <Button variant="outline" size="sm" disabled={!m.module} onClick={() => { setView('list'); update({ module: m.module }); }}>Xem API của module</Button>
              </div>
            </Card>
          ))}
          {page && !(page.moduleCounts ?? []).length && <EmptyState variant="simple" description="Không có module nào khớp bộ lọc." />}
        </section>
      ) : (
        <>
          <DataTable<ApiEndpointRow>
            title="API"
            loading={isFetching}
            rowKey="id"
            dataSource={page?.items ?? []}
            total={page?.total ?? 0}
            page={query.page}
            pageSize={query.limit}
            onPageChange={(p, size) => setQuery((prev) => ({ ...prev, page: size !== prev.limit ? 1 : p, limit: size }))}
            scroll={{ x: 'max-content' }}
            columns={[
              { title: 'Phương thức', dataIndex: 'method', render: (v: HttpMethod) => <Tag color={METHOD_COLOR[v]} className="font-mono">{v}</Tag> },
              { title: 'URL', dataIndex: 'url', render: (v: string) => <span className="break-all font-mono text-(length:--font-size-sm)">{v}</span> },
              { title: 'Tên', key: 'name', render: (_, row) => <span>{row.name && row.name !== `${row.method} ${row.url}` ? row.name : <span className="text-text-secondary">Chưa đặt tên</span>}{row.description && <span className="line-clamp-2 block max-w-96 text-(length:--font-size-sm) text-text-secondary">{row.description}</span>}</span> },
              { title: 'Module', dataIndex: 'module' },
              { title: 'Nguồn', dataIndex: 'source', render: (v: ApiEndpointRow['source']) => (v === 'SYSTEM' ? 'Hệ thống' : 'Thêm tay') },
              { title: 'Trạng thái', key: 'status', render: (_, row) => !row.isActive ? <Tag>Ngừng sử dụng</Tag> : !row.isPresent ? <Tag color="warning">Không còn trong mã</Tag> : <Tag color="success">Đang hoạt động</Tag> },
              ...(canEdit ? [{
                title: '', key: 'actions', fixed: 'right' as const, render: (_: unknown, row: ApiEndpointRow) => (
                  <span className="flex gap-1">
                    <Button variant="ghost" size="sm" icon={<EditOutlined />} aria-label={`Sửa ${row.method} ${row.url}`} onClick={() => setDialog({ open: true, editing: row })} />
                    {row.source === 'MANUAL' && <Button variant="ghost" size="sm" danger icon={<DeleteOutlined />} aria-label={`Xoá ${row.method} ${row.url}`} onClick={() => setConfirmDelete(row)} />}
                  </span>
                ),
              }] : []),
            ]}
          />
          {!isFetching && page && page.items.length === 0 && <EmptyState variant="simple" description={filtered ? 'Không có API khớp bộ lọc.' : 'Danh mục trống. Bấm “Đồng bộ từ hệ thống” để lấy danh sách API.'} />}
        </>
      )}
      <EndpointDialog key={dialog.editing?.id ?? 'new'} open={dialog.open} editing={dialog.editing} onClose={() => setDialog({ open: false, editing: null })} />
      <Dialog open={Boolean(confirmDelete)} onClose={() => !removing && setConfirmDelete(null)} title="Xoá API khỏi danh mục" icon={<DeleteOutlined />}
        footer={<div className="flex justify-end gap-2"><Button variant="outline" disabled={removing} onClick={() => setConfirmDelete(null)}>Huỷ</Button><Button variant="danger" loading={removing} onClick={async () => {
          if (!confirmDelete) return;
          try { await remove(confirmDelete.id).unwrap(); message.success('Đã xoá API khỏi danh mục.'); setConfirmDelete(null); } catch { /* Reported globally. */ }
        }}>Xoá</Button></div>}>
        <p>Xoá <span className="font-mono">{confirmDelete?.method} {confirmDelete?.url}</span> ({confirmDelete?.name}) khỏi danh mục? Thao tác này chỉ xoá mục trong danh sách, không ảnh hưởng tới hệ thống.</p>
      </Dialog>
    </PageContainer>
  );
};
