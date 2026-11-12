import { Alert, Form, Input, Select } from '@shared/ui';
import { useUserOptionsQuery } from '../api/accountsApi';

export function AccountFields({ editing = false, emailRequired = false, currentRole, currentWarehouseIds = [] }: {
  editing?: boolean; emailRequired?: boolean; currentRole?: string; currentWarehouseIds?: string[];
}) {
  const { data, error, isLoading, refetch } = useUserOptionsQuery();
  const roles = data?.data.roles ?? [];
  const warehouses = data?.data.warehouses ?? [];
  const roleOptions = roles.map(role => ({ value: role.code, label: role.name || role.code }));
  if (currentRole && !roles.some(role => role.code === currentRole)) roleOptions.push({ value: currentRole, label: `${currentRole} (vai trò hiện tại)` });
  const warehouseOptions = warehouses.map(w => ({ value: w.id, label: `${w.code} · ${w.name}` }));
  currentWarehouseIds.filter(id => !warehouses.some(w => w.id === id)).forEach(id => warehouseOptions.push({ value: id, label: 'Kho đã phân công (không còn trong danh mục hoạt động)' }));
  return <>
    {error && <Alert type="error" message="Không tải được vai trò và kho." action={<button type="button" onClick={() => void refetch()}>Thử lại</button>} />}
    <div className="admin-form-grid">
      {!editing && <Form.Item name="username" label="Tên đăng nhập" rules={[{ required: true, whitespace: true, min: 3, message: 'Tên đăng nhập cần ít nhất 3 ký tự.' }]} normalize={(value: string) => value.trim()}><Input autoComplete="off" /></Form.Item>}
      <Form.Item name="fullName" label="Họ tên" rules={[{ required: true, whitespace: true, min: 2, message: 'Nhập họ tên từ 2 ký tự.' }]}><Input autoComplete="name" /></Form.Item>
      <Form.Item name="email" label="Email" rules={[{ required: emailRequired, message: 'Nhập email thay thế. Hệ thống hiện chưa hỗ trợ xóa email đã lưu.' }, { type: 'email', message: 'Email chưa đúng định dạng.' }]}><Input autoComplete="email" /></Form.Item>
      <Form.Item name="phone" label="Điện thoại" rules={[{ max: 30, message: 'Điện thoại không quá 30 ký tự.' }]}><Input autoComplete="tel" maxLength={30} /></Form.Item>
      <Form.Item name="roleCode" label="Vai trò" rules={[{ required: true, message: 'Chọn một vai trò cho tài khoản.' }]} extra="Mỗi tài khoản có một vai trò. Quyền được kế thừa từ vai trò đã chọn."><Select showSearch optionFilterProp="label" loading={isLoading} disabled={!!error} options={roleOptions} placeholder="Chọn vai trò" /></Form.Item>
      <Form.Item name="warehouseIds" label="Các kho được phân công"><Select mode="multiple" showSearch optionFilterProp="label" loading={isLoading} disabled={!!error} options={warehouseOptions} placeholder="Chọn kho" /></Form.Item>
      <Form.Item name="password" label={editing ? 'Mật khẩu mới' : 'Mật khẩu'} extra={editing ? 'Để trống để giữ mật khẩu hiện tại.' : 'Tối thiểu 8 ký tự.'} rules={[{ required: !editing, min: 8, message: 'Mật khẩu cần ít nhất 8 ký tự.' }]}><Input.Password autoComplete="new-password" /></Form.Item>
      <Form.Item name="confirmPassword" label="Nhập lại mật khẩu" dependencies={['password']} rules={[({ getFieldValue }) => ({ validator: (_, value) => (!getFieldValue('password') && !value || getFieldValue('password') === value) ? Promise.resolve() : Promise.reject(new Error('Mật khẩu nhập lại chưa khớp.')) })]}><Input.Password autoComplete="new-password" /></Form.Item>
    </div>
  </>;
}
