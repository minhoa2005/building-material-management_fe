import { useState } from 'react';
import { Alert, Button, Form, Input, Tag, Modal } from '@shared/ui';
import { useNavigate } from 'react-router-dom';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { useGetRolesQuery, usePermissionsQuery, useCreateRoleMutation, useUpdateRolePermissionsMutation, type RolePermissionItem } from '../api/accountsApi';
import { PermissionChecklist, type CataloguePermission } from '../components/PermissionChecklist';
import { BulkRoleAssignment } from '../components/BulkRoleAssignment';
import '../accounts.css';

function errorMessage(error: unknown) {
  return (error as { data?: { message?: string } })?.data?.message || 'Không lưu được. Vui lòng kiểm tra kết nối và thử lại.';
}

function RoleEditor({ role, catalogue, unavailable }: { role: RolePermissionItem; catalogue: CataloguePermission[]; unavailable: boolean }) {
  const allowed = useHasPermission('access_control:update');
  const [save, { isLoading }] = useUpdateRolePermissionsMutation();
  const [draft, setDraft] = useState<string[] | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const permissions = draft ?? role.permissions;
  const dirty = [...permissions].sort().join('|') !== [...role.permissions].sort().join('|');
  const submit = async () => {
    if (!allowed || unavailable) return;
    try {
      await save({ roleCode: role.code, permissionCodes: permissions }).unwrap();
      setError(''); setSuccess(true);
    } catch (e) { setError(errorMessage(e)); setSuccess(false); }
  };
  return <section className="admin-panel">
    <div className="admin-heading"><h2>{role.name || role.code}, {role.userCount} tài khoản</h2>
      <Tag>{role.isSystemRole ? 'Vai trò hệ thống' : 'Vai trò tùy chỉnh'}</Tag></div>
    <p className="admin-muted">{role.description || 'Chọn các quyền cho tài khoản được gán vai trò này.'}</p>
    {error && <Alert type="error" message={error} />}
    {success && <Alert type="success" message="Đã lưu quyền truy cập của vai trò." />}
    {!allowed && <Alert type="info" message="Bạn đang xem quyền truy cập. Tài khoản chưa có quyền chỉnh sửa phân quyền." />}
    <PermissionChecklist catalogue={catalogue} value={permissions} disabled={!allowed || isLoading || unavailable}
      onChange={value => { setDraft(value); setSuccess(false); }} />
    {allowed && <div className="admin-save-bar">
      <Button loading={isLoading} disabled={unavailable} onClick={() => void submit()}>Lưu quyền</Button>
      <Button variant="outline" disabled={!dirty || isLoading} onClick={() => { setDraft(null); setError(''); setSuccess(false); }}>Khôi phục quyền đã lưu</Button>
      {dirty && !success && <span className="admin-muted">Có thay đổi chưa lưu</span>}
    </div>}
  </section>;
}

export function RolePermissionsPage() {
  const navigate = useNavigate();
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
        <RoleEditor role={role} catalogue={catalogue} unavailable={unavailable} />
      </div>)}</div>
      <Modal open={showAccounts} title="Gán tài khoản vào vai trò" footer={null} width={900} onCancel={() => setShowAccounts(false)}>
        {showAccounts && roles.data.data.find(role => role.id === activeId) && <BulkRoleAssignment key={activeId} roleCode={roles.data.data.find(role => role.id === activeId)!.code} />}
      </Modal>
    </div>}
  </div>;
}
export default RolePermissionsPage;
