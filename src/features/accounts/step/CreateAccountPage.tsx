import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Form } from '@shared/ui';
import { useHasPermission } from '@shared/hooks/useCurrentRole';
import { useCreateUserMutation, useUserOptionsQuery, type CreateUserPayload } from '../api/accountsApi';
import { AccountFields } from '../components/AccountFields';
import '../accounts.css';

export function CreateAccountPage() {
  const navigate = useNavigate();
  const allowed = useHasPermission('user:create');
  const options = useUserOptionsQuery();
  const [create, { isLoading }] = useCreateUserMutation();
  const [error, setError] = useState('');
  const save = async (values: CreateUserPayload & { confirmPassword?: string }) => {
    if (!allowed || !options.data || options.error) return;
    try {
      const result = await create({ username: values.username.trim(), fullName: values.fullName.trim(), roleCode: values.roleCode,
        password: values.password, email: values.email?.trim() || undefined, phone: values.phone?.trim(), warehouseIds: values.warehouseIds ?? [], isActive: true }).unwrap();
      navigate('/accounts/' + result.data.id);
    } catch (e) { setError((e as { data?: { message?: string } })?.data?.message || 'Không tạo được tài khoản. Dữ liệu bạn nhập vẫn được giữ lại.'); }
  };
  return <div className="admin-page"><header className="admin-heading"><div><h1>Tạo tài khoản nhân viên</h1><p>Thiết lập thông tin đăng nhập, vai trò và phạm vi kho.</p></div><Button variant="outline" to="/accounts">Về danh sách</Button></header>
    {error && <Alert type="error" message={error} />}
    {allowed ? <section className="admin-panel"><Form layout="vertical" initialValues={{ warehouseIds: [] }} disabled={isLoading} onFinish={save}>
      <AccountFields /><div className="admin-save-bar"><Button htmlType="submit" loading={isLoading} disabled={!options.data || !!options.error}>Tạo tài khoản</Button><Button variant="outline" to="/accounts">Hủy</Button></div>
    </Form></section> : <Alert type="error" message="Bạn chưa có quyền tạo tài khoản." />}
  </div>;
}
export default CreateAccountPage;
