import { useCallback, useContext, useEffect, useState } from 'react';
import { Alert, Button, Form, Input, Tag, Modal } from '@shared/ui';
import { UNSAFE_DataRouterContext, useBlocker, useNavigate } from 'react-router-dom';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { useGetRolesQuery, usePermissionsQuery, useCreateRoleMutation, useUpdateRolePermissionsMutation, type RolePermissionItem } from '../api/accountsApi';
import { PermissionChecklist, type CataloguePermission } from '../components/PermissionChecklist';
import { BulkRoleAssignment } from '../components/BulkRoleAssignment';
import '../accounts.css';

function errorMessage(error: unknown) {
  return (error as { data?: { message?: string } })?.data?.message || 'Không lưu được. Vui lòng kiểm tra kết nối và thử lại.';
}

const samePermissions = (left: string[], right: string[]) => [...left].sort().join('|') === [...right].sort().join('|');

function RoleEditor({ role, catalogue, unavailable, onDirtyChange }: { role: RolePermissionItem; catalogue: CataloguePermission[]; unavailable: boolean; onDirtyChange: (roleId: string, dirty: boolean) => void }) {
  const allowed = useHasPermission('access_control:update');
  const [save, { isLoading }] = useUpdateRolePermissionsMutation();
  const [draft, setDraft] = useState<string[] | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const permissions = draft ?? role.permissions;
  const dirty = !samePermissions(permissions, role.permissions);
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    onDirtyChange(role.id, dirty);
  }, [dirty, onDirtyChange, role.id]);
  useEffect(() => () => onDirtyChange(role.id, false), [onDirtyChange, role.id]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const submit = async () => {
    if (!allowed || unavailable) return;
    try {
      await save({ roleCode: role.code, permissionCodes: permissions }).unwrap();
      setDraft(null); onDirtyChange(role.id, false); setError(''); setSuccess(true);
    } catch (e) { setError(errorMessage(e)); setSuccess(false); }
    setConfirming(false);
  };
  const added = permissions.filter(code => !role.permissions.includes(code));
  const removed = role.permissions.filter(code => !permissions.includes(code));
  const permissionName = (code: string) => catalogue.find(item => item.code === code)?.name || code;
  return <section className="admin-panel">
    <div className="admin-heading"><h2>{role.name || role.code}, {role.userCount} tài khoản</h2>
      <span><Tag>{role.code}</Tag><Tag>{role.isSystemRole ? 'Vai trò hệ thống' : 'Vai trò tùy chỉnh'}</Tag><Tag color={role.isActive ? 'success' : 'default'}>{role.isActive ? 'Đang hoạt động' : 'Ngừng hoạt động'}</Tag></span></div>
    <p className="admin-muted">{role.description || 'Chọn các quyền cho tài khoản được gán vai trò này.'}</p>
    {error && <Alert type="error" message={error} />}
    {success && <Alert type="success" message="Đã lưu quyền truy cập của vai trò." />}
    {!allowed && <Alert type="info" message="Bạn đang xem quyền truy cập. Tài khoản chưa có quyền chỉnh sửa phân quyền." />}
    <PermissionChecklist catalogue={catalogue} value={permissions} disabled={!allowed || isLoading || unavailable}
      onChange={value => { setDraft(value); onDirtyChange(role.id, !samePermissions(value, role.permissions)); setSuccess(false); }} />
    {allowed && <div className="admin-save-bar">
      <Button loading={isLoading} disabled={unavailable || !dirty} onClick={() => setConfirming(true)}>Lưu quyền</Button>
      <Button variant="outline" disabled={!dirty || isLoading} onClick={() => { setDraft(null); onDirtyChange(role.id, false); setError(''); setSuccess(false); }}>Khôi phục quyền đã lưu</Button>
      {dirty && !success && <span className="admin-muted">Có thay đổi chưa lưu</span>}
    </div>}
    <Modal open={confirming} title="Xác nhận thay đổi phân quyền" okText="Xác nhận lưu" cancelText="Quay lại" confirmLoading={isLoading}
      onOk={() => void submit()} onCancel={() => setConfirming(false)}>
      <p>Vai trò <strong>{role.name || role.code}</strong> sẽ thêm {added.length} quyền và gỡ {removed.length} quyền. Thay đổi áp dụng cho {role.userCount} tài khoản đang giữ vai trò này.</p>
      <div className="max-h-80 overflow-y-auto break-words" role="region" aria-label="Chi tiết thay đổi quyền" tabIndex={0}>
        {added.length > 0 && <section className="mt-4"><h3>Quyền sẽ thêm</h3><ul className="list-disc pl-6">{added.map(code => <li key={code}>{permissionName(code)} (<code>{code}</code>)</li>)}</ul></section>}
        {removed.length > 0 && <section className="mt-4"><h3>Quyền sẽ gỡ</h3><ul className="list-disc pl-6">{removed.map(code => <li key={code}>{permissionName(code)} (<code>{code}</code>)</li>)}</ul></section>}
      </div>
    </Modal>
  </section>;
}

function UnsavedNavigationGuard({ dirty }: { dirty: boolean }) {
  const blocker = useBlocker(dirty);
  useEffect(() => {
    if (!dirty && blocker.state === 'blocked') blocker.proceed();
  }, [blocker, dirty]);
  return <Modal open={blocker.state === 'blocked'} title="Rời trang khi chưa lưu?" okText="Rời trang" cancelText="Tiếp tục chỉnh sửa"
    onOk={() => { if (blocker.state === 'blocked') blocker.proceed(); }}
    onCancel={() => { if (blocker.state === 'blocked') blocker.reset(); }}>
    <p>Có thay đổi quyền chưa lưu. Rời trang sẽ làm mất các bản nháp này.</p>
  </Modal>;
}

export function RolePermissionsPage() {
  const navigate = useNavigate();
  const dataRouter = useContext(UNSAFE_DataRouterContext);
  const roles = useGetRolesQuery();
  const permissions = usePermissionsQuery();
  const canCreate = useHasPermission('access_control:create');
  const canReadUsers = useHasPermission('user:read');
  const [create, { isLoading }] = useCreateRoleMutation();
  const [selected, setSelected] = useState<string>();
  const [showCreate, setShowCreate] = useState(false);
  const [failure, setFailure] = useState('');
  const [created, setCreated] = useState('');
  const [showAccounts, setShowAccounts] = useState(false);
  const [dirtyRoleIds, setDirtyRoleIds] = useState<Set<string>>(() => new Set());
  const setRoleDirty = useCallback((roleId: string, dirty: boolean) => {
    setDirtyRoleIds(current => {
      if (current.has(roleId) === dirty) return current;
      const next = new Set(current);
      if (dirty) next.add(roleId); else next.delete(roleId);
      return next;
    });
  }, []);
  const [form] = Form.useForm();
  const catalogue = permissions.data?.data ?? [];
  const activeId = selected ?? roles.data?.data[0]?.id;
  const unavailable = !!roles.error || !!permissions.error || !!roles.isFetching || !!permissions.isFetching;
  return <div className="admin-page">
    <header className="admin-heading"><div><h1>Vai trò và phân quyền</h1><p>Chọn vai trò → tick các quyền được phép → bấm Lưu quyền.</p></div>
      <div className="admin-actions">{canReadUsers && <Button variant="outline" onClick={() => navigate('/accounts')}>Quản lý tài khoản</Button>}
        {canCreate && <Button onClick={() => setShowCreate(value => !value)}>{showCreate ? 'Đóng tạo vai trò' : 'Tạo vai trò'}</Button>}</div>
    </header>
    {(roles.error || permissions.error) && <Alert type="error" message="Không tải được vai trò hoặc danh mục quyền."
      action={<Button variant="outline" onClick={() => { void roles.refetch(); void permissions.refetch(); }}>Thử lại</Button>} />}
    {(roles.isLoading || permissions.isLoading) && <p role="status">Đang tải vai trò và danh mục quyền…</p>}
    {created && <Alert type="success" message={created} />}
    {showCreate && canCreate && <section className="admin-panel"><h2>Tạo vai trò mới</h2>
      {failure && <Alert type="error" message={failure} />}
      <Form form={form} layout="vertical" className="space-y-4" initialValues={{ permissionCodes: [] }} disabled={isLoading || unavailable}
        onFinish={async (values: { code: string; name: string; description?: string; permissionCodes: string[] }) => {
          try {
            const result = await create({ ...values, code: values.code.trim(), name: values.name.trim(), description: values.description?.trim() }).unwrap();
            form.resetFields(); setFailure(''); setShowCreate(false); setSelected(result.data.id); setCreated(`Đã tạo vai trò ${values.name.trim()}.`);
          } catch (e) { setFailure(errorMessage(e)); }
        }}>
        <div className="admin-form-grid">
          <Form.Item name="code" label="Mã vai trò" rules={[{ required: true, pattern: /^[A-Z][A-Z0-9_]{1,59}$/, message: 'Nhập 2–60 ký tự: chữ in hoa, số hoặc _, bắt đầu bằng chữ.' }]}><Input placeholder="Ví dụ: NHAN_VIEN_KHO" maxLength={60} /></Form.Item>
          <Form.Item name="name" label="Tên vai trò" rules={[{ required: true, whitespace: true, max: 160, message: 'Nhập tên vai trò, tối đa 160 ký tự.' }]}><Input maxLength={160} /></Form.Item>
          <Form.Item className="admin-form-wide" name="description" label="Mô tả"><Input.TextArea maxLength={500} rows={2} /></Form.Item>
        </div>
        <Form.Item name="permissionCodes"><PermissionChecklist catalogue={catalogue} disabled={isLoading || unavailable} /></Form.Item>
        <Button htmlType="submit" loading={isLoading} disabled={unavailable}>Lưu vai trò mới</Button>
      </Form>
    </section>}
    {roles.data?.data.length === 0 && <section className="admin-panel">Chưa có vai trò nào.</section>}
    {!!roles.data?.data.length && <div className="role-permission-workspace">
      <section className="admin-panel role-selector-panel"><h2>Chọn vai trò cần phân quyền</h2><nav className="role-selector-buttons" aria-label="Danh sách vai trò">{roles.data.data.map(role => <button key={role.id} type="button" aria-pressed={activeId === role.id} onClick={() => setSelected(role.id)}>
        <strong>{role.name || role.code}</strong><small>{role.userCount} tài khoản, {role.permissions.length} quyền</small>
      </button>)}</nav></section>
      <div>{canReadUsers && <div className="role-members-action"><Button variant="outline" onClick={() => setShowAccounts(true)}>Gán tài khoản vào vai trò này</Button></div>}
        {roles.data.data.map(role => <div key={role.id} hidden={role.id !== activeId}>
        <RoleEditor role={role} catalogue={catalogue} unavailable={unavailable} onDirtyChange={setRoleDirty} />
      </div>)}</div>
      <Modal open={showAccounts} title="Gán tài khoản vào vai trò" footer={null} width={900} onCancel={() => setShowAccounts(false)}>
        {showAccounts && roles.data.data.find(role => role.id === activeId) && <BulkRoleAssignment key={activeId} roleCode={roles.data.data.find(role => role.id === activeId)!.code} />}
      </Modal>
    </div>}
    {dataRouter && <UnsavedNavigationGuard dirty={dirtyRoleIds.size > 0} />}
  </div>;
}
export default RolePermissionsPage;
