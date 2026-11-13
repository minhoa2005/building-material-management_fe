import { useState } from 'react';
import { Alert, Button, Input, Table } from '@shared/ui';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { useDebounce } from '@shared/hooks/useDebounce';
import { useGetUsersQuery, useUpdateUserMutation } from '../api/accountsApi';
import type { StaffAccount } from '../types';

export function BulkRoleAssignment({ roleCode }: { roleCode: string }) {
  const allowed = useHasPermission('user:update');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), 300);
  const effectiveSearch = search.trim() ? debouncedSearch : '';
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<StaffAccount[]>([]);
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const { data, isFetching, error } = useGetUsersQuery({ search: effectiveSearch, page, limit: 10 });
  const [update] = useUpdateUserMutation();
  if (!allowed) return null;
  const rows = data?.data.items ?? [];
  const eligible = rows.filter(row => row.role.toUpperCase() !== roleCode);
  const assign = async () => {
    setBusy(true);
    const failed: string[] = [];
    let completed = 0;
    for (const account of selected) {
      try { await update({ id: account.id, data: { roleCode } }).unwrap(); completed++; }
      catch { failed.push(account.username); }
    }
    setSelected(failed.length ? selected.filter(account => failed.includes(account.username)) : []);
    setResult(`Đã gán ${completed}/${selected.length} tài khoản.${failed.length ? ` Chưa gán được: ${failed.join(', ')}.` : ''}`);
    setBusy(false);
  };
  return <section className="admin-panel"><h2>Gán vai trò cho nhiều tài khoản</h2>
    <p className="admin-muted">Tick các tài khoản trên trang này rồi gán cùng vai trò {roleCode}. Tài khoản đã có vai trò này không cần chọn.</p>
    <div className="admin-toolbar"><Input aria-label="Tìm tài khoản để gán" value={search} onChange={event => { setSearch(event.target.value); setPage(1); setSelected([]); }} placeholder="Tìm tên đăng nhập, họ tên, điện thoại" />
      <span className="admin-count">Đã chọn {selected.length} tài khoản</span>
      <Button disabled={!selected.length || busy} loading={busy} onClick={() => void assign()}>Gán vai trò cho tài khoản đã chọn</Button></div>
    {result && <Alert type={result.includes('Chưa gán') ? 'warning' : 'success'} message={result} />}
    {error && <Alert type="error" message="Không tải được tài khoản." />}
    <Table rowKey="id" loading={isFetching} dataSource={rows} size="small"
      rowSelection={{ selectedRowKeys: selected.map(account => account.id), onChange: (_keys, selectedRows) => setSelected(selectedRows), getCheckboxProps: row => ({ disabled: row.role.toUpperCase() === roleCode || busy }) }}
      pagination={{ current: page, pageSize: 10, total: data?.data.total ?? 0, onChange: next => { setPage(next); setSelected([]); }, showSizeChanger: false }}
      columns={[{ title: 'Tài khoản', dataIndex: 'username' }, { title: 'Họ tên', dataIndex: 'fullName' }, { title: 'Vai trò hiện tại', dataIndex: 'role' }]}
      locale={{ emptyText: 'Không có tài khoản phù hợp' }} />
    {eligible.length > 0 && <p className="admin-muted">Checkbox ở đầu bảng chọn nhanh các tài khoản có thể gán trên trang hiện tại.</p>}
  </section>;
}
