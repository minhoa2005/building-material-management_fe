import { Alert, Form, Input, Select } from '@shared/ui';
import { useUserOptionsQuery } from '../api/accountsApi';

export function AccountFields({ editing = false, currentRole, currentWarehouseIds = [] }: {
  editing?: boolean; currentRole?: string; currentWarehouseIds?: string[];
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
      {editing
        // Email changes need an OTP sent to the new address (button "Đổi email" in the account summary).
        ? <Form.Item name="email" label="Email" extra="Dùng nút “Đổi email” ở phần thông tin tài khoản; cần mã xác thực gửi tới email mới."><Input disabled placeholder="Chưa cập nhật" /></Form.Item>
        : <Form.Item name="email" label="Email" extra="Mật khẩu ngẫu nhiên sẽ được gửi tới email này khi tạo tài khoản." rules={[{ required: true, message: 'Nhập email của tài khoản.' }, { type: 'email', message: 'Email chưa đúng định dạng.' }]}><Input autoComplete="email" /></Form.Item>}
      <Form.Item name="phone" label="Điện thoại" rules={[{ max: 30, message: 'Điện thoại không quá 30 ký tự.' }]}><Input autoComplete="tel" maxLength={30} /></Form.Item>
      <Form.Item name="roleCode" label="Vai trò" rules={[{ required: true, message: 'Chọn một vai trò cho tài khoản.' }]} extra="Mỗi tài khoản có một vai trò. Quyền được kế thừa từ vai trò đã chọn."><Select showSearch optionFilterProp="label" loading={isLoading} disabled={!!error} options={roleOptions} placeholder="Chọn vai trò" /></Form.Item>
      <Form.Item name="warehouseIds" label="Các kho được phân công"><Select mode="multiple" showSearch optionFilterProp="label" loading={isLoading} disabled={!!error} options={warehouseOptions} placeholder="Chọn kho" /></Form.Item>
    </div>
  </>;
}
