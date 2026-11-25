import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EyeOutlined, LockOutlined, UnlockOutlined, UserAddOutlined, SafetyCertificateOutlined, ReloadOutlined, ClearOutlined } from '@ant-design/icons';
import { Alert, Button, Input, Select, Table, Tag, Pagination } from '@shared/ui';
import { getCurrentUser, useHasPermission } from '@shared/hooks/useCurrentRole';
import { useDebounce } from '@shared/hooks/useDebounce';
import { useGetUsersQuery, useUserOptionsQuery, useToggleUserStatusMutation } from '../api/accountsApi';
import { AccountStatusModal } from '../components/AccountStatusModal';
import type { StaffAccount } from '../types';
import '../accounts.css';

export function AccountListPage() {
  const navigate = useNavigate();
  const canCreate = useHasPermission('user:create');
  const canUpdate = useHasPermission('user:update');
  const canReadRoles = useHasPermission('access_control:read');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), 300);
  const effectiveSearch = search.trim() ? debouncedSearch : '';
  const [role, setRole] = useState<string>();
  const [status, setStatus] = useState<string>();
  const [page, setPage] = useState(1);
  const { data, error, isFetching, refetch } = useGetUsersQuery({ search: effectiveSearch, role, status, page, limit: 10 });
  const options = useUserOptionsQuery();
  const [toggleStatus, { isLoading: changing }] = useToggleUserStatusMutation();
  const [statusTarget, setStatusTarget] = useState<StaffAccount | null>(null);
  const [statusError, setStatusError] = useState('');
  const reset = () => { setSearch(''); setRole(undefined); setStatus(undefined); setPage(1); };
  const roleName = (row: StaffAccount) => options.data?.data.roles.find(role => role.code.toLowerCase() === row.role.toLowerCase())?.name || row.role;
  // Inactive warehouses are flagged with a warning tag so the admin knows to open the account and remove them (25/11/2026).
  const warehouseNames = (row: StaffAccount) => {
    const ids = row.warehouseIds ?? [];
    if (!ids.length) return 'Chưa phân công';
    if (!options.data) return `${ids.length} kho`;
    const active = ids.map(id => options.data?.data.warehouses.find(item => item.id === id)).filter(Boolean).map(w => `${w!.code}, ${w!.name}`);
    const inactive = ids.length - active.length;
    return <span>{active.join(', ')}{inactive > 0 && <Tag color="gold" className="ml-1" title="Mở tài khoản và bỏ kho đã ngừng khỏi phân công">{inactive} kho đã ngừng hoạt động</Tag>}</span>;
  };
  const actions = (row: StaffAccount) => <div className="account-row-actions">
    <Button size="sm" variant="outline" icon={<EyeOutlined />} onClick={() => navigate('/accounts/' + row.id)}>Xem</Button>
    {canUpdate && <Button size="sm" variant={row.status === 'active' ? 'danger-outline' : 'outline'} icon={row.status === 'active' ? <LockOutlined /> : <UnlockOutlined />}
      disabled={changing || row.status === 'active' && getCurrentUser()?.id === row.id} onClick={() => { setStatusError(''); setStatusTarget(row); }}>{row.status === 'active' ? 'Khoá' : 'Mở khoá'}</Button>}
  </div>;
  return <div className="admin-page">
    <header className="admin-heading"><div><h1>Tài khoản nhân viên</h1><p>Quản lý thông tin, vai trò và kho được phân công.</p></div>
      <div className="admin-actions">{canReadRoles && <Button variant="outline" icon={<SafetyCertificateOutlined />} onClick={() => navigate('/accounts/roles')}>Vai trò và phân quyền</Button>}{canCreate && <Button icon={<UserAddOutlined />} onClick={() => navigate('/accounts/create')}>Tạo tài khoản</Button>}</div>
    </header>
    <section className="admin-panel"><div className="admin-toolbar">
      <Input aria-label="Tìm tài khoản" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} placeholder="Tìm theo tên đăng nhập, họ tên, điện thoại" />
      <Select<string> aria-label="Lọc vai trò" allowClear placeholder="Tất cả vai trò" value={role} showSearch optionFilterProp="label" loading={options.isLoading} options={options.data?.data.roles.map(r => ({ value: r.code, label: r.name }))} onChange={v => { setRole(v); setPage(1); }} />
      <Select<string> aria-label="Lọc trạng thái" allowClear placeholder="Tất cả trạng thái" value={status} options={[{ value: 'active', label: 'Hoạt động' }, { value: 'inactive', label: 'Đã vô hiệu hóa' }]} onChange={v => { setStatus(v); setPage(1); }} />
      <Button variant="outline" icon={<ClearOutlined />} onClick={reset} disabled={!search && !role && !status}>Xóa bộ lọc</Button>
      <Button variant="outline" icon={<ReloadOutlined />} loading={isFetching} onClick={() => void refetch()}>Tải lại</Button>
    </div></section>
    {error && <Alert type="error" message="Không tải được danh sách tài khoản. Hãy thử tải lại." />}
    {statusError && <Alert type="error" message={statusError} />}
    {options.error && <Alert type="warning" message="Không tải được danh mục vai trò và kho." action={<Button variant="outline" onClick={() => void options.refetch()}>Thử lại</Button>} />}
    <section className="admin-panel"><div className="admin-heading"><h2>Danh sách tài khoản</h2><span className="admin-count">{data?.data.total ?? 0} kết quả</span></div>
      <Table className="accounts-desktop-table" tableLayout="fixed" rowKey="id" loading={isFetching} dataSource={data?.data.items ?? []} scroll={{ x: 1250 }}
        locale={{ emptyText: error ? 'Không tải được dữ liệu' : 'Không có tài khoản phù hợp' }}
        pagination={{ current: page, pageSize: 10, total: data?.data.total ?? 0, onChange: setPage, showSizeChanger: false }} columns={[
          { title: 'STT', width: 64, render: (_, __, index) => (page - 1) * 10 + index + 1 },
          { title: 'Tài khoản', dataIndex: 'username', width: 220, className: 'account-text-cell' },
          { title: 'Họ tên', dataIndex: 'fullName', width: 170, className: 'account-text-cell' },
          { title: 'Liên hệ', width: 220, className: 'account-text-cell', render: (_, row) => <div><div>{row.email || '—'}</div><small>{row.phone || '—'}</small></div> },
          { title: 'Vai trò', width: 170, render: (_, row) => <Tag className="account-role-tag">{roleName(row)}</Tag> },
          { title: 'Kho được phân công', width: 220, className: 'account-text-cell', render: (_, row) => warehouseNames(row) },
          { title: 'Trạng thái', width: 145, render: (_, row) => <Tag color={row.status === 'active' ? 'green' : 'red'}>{row.status === 'active' ? 'Hoạt động' : 'Đã khoá'}</Tag> },
          { title: 'Thao tác', width: 210, render: (_, row) => actions(row) },
        ]} />
      <div className="accounts-mobile-list" aria-label="Danh sách tài khoản trên điện thoại" aria-busy={isFetching}>
        {(data?.data.items ?? []).map(row => <article className="account-mobile-card" key={row.id}>
          <div className="admin-heading"><strong>{row.fullName}</strong><Tag color={row.status === 'active' ? 'green' : 'red'}>{row.status === 'active' ? 'Hoạt động' : 'Đã khoá'}</Tag></div>
          <p className="account-mobile-username">{row.username}</p>
          <dl><div><dt>Vai trò</dt><dd>{roleName(row)}</dd></div><div><dt>Kho được phân công</dt><dd>{warehouseNames(row)}</dd></div><div><dt>Email</dt><dd>{row.email || '—'}</dd></div><div><dt>Điện thoại</dt><dd>{row.phone || '—'}</dd></div></dl>
          {actions(row)}
        </article>)}
        {!data?.data.items.length && <p>{error ? 'Không tải được dữ liệu' : 'Không có tài khoản phù hợp'}</p>}
        <Pagination current={page} pageSize={10} total={data?.data.total ?? 0} onChange={setPage} showSizeChanger={false} simple />
      </div>
    </section>
    {statusTarget && <AccountStatusModal username={statusTarget.username} active={statusTarget.status === 'active'} loading={changing}
      onCancel={() => { if (!changing) setStatusTarget(null); }} onConfirm={async reason => {
        try { await toggleStatus({ id: statusTarget.id, isActive: statusTarget.status !== 'active', reason }).unwrap(); setStatusTarget(null); }
        catch (error) { setStatusError((error as { data?: { message?: string } })?.data?.message || 'Không đổi được trạng thái tài khoản.'); }
      }} />}
  </div>;
}
export default AccountListPage;
