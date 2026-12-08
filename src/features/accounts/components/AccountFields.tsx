import { Alert, Form, Input, Select } from '@shared/ui';
import { useUserOptionsQuery } from '../api/accountsApi';

/** Same rule as the backend: 0xxxxxxxxx or +84xxxxxxxxx, spaces/dots/dashes ignored (25/11/2026). */
export const PHONE_PATTERN = /^(0|\+84)\d{9,10}$/;
const phoneRule = { validator: (_: unknown, value?: string) => !value || PHONE_PATTERN.test(value.replace(/[\s.-]/g, '')) ? Promise.resolve() : Promise.reject(new Error('Số điện thoại chưa đúng (ví dụ 0912 345 678 hoặc +84912345678).')) };

export function AccountFields({ editing = false, currentRole, currentWarehouseIds = [] }: {
  editing?: boolean; currentRole?: string; currentWarehouseIds?: string[];
}) {
  const { data, error, isLoading, refetch } = useUserOptionsQuery();
  const roles = data?.data.roles ?? [];
  const warehouses = data?.data.warehouses ?? [];
  const roleOptions: { value: string; label: string; disabled?: boolean }[] = roles.map(role => ({ value: role.code, label: role.name || role.code }));
  if (currentRole && !roles.some(role => role.code === currentRole)) roleOptions.push({ disabled: true, value: currentRole, label: `${currentRole} (vai trò hiện tại)` });
  const warehouseOptions = warehouses.map(w => ({ value: w.id, label: `${w.code}, ${w.name}` }));
  const inactiveIds = data ? currentWarehouseIds.filter(id => !warehouses.some(w => w.id === id)) : [];
  inactiveIds.forEach(id => warehouseOptions.push({ value: id, label: 'Kho đã ngừng hoạt động (nên bỏ khỏi phân công)' }));
  return <>
    {error && <Alert type="error" message="Không tải được vai trò và kho." action={<button type="button" onClick={() => void refetch()}>Thử lại</button>} />}
    {inactiveIds.length > 0 && <Alert type="warning" showIcon message={`Tài khoản đang được phân công ${inactiveIds.length} kho đã ngừng hoạt động.`} description="Nhân viên không thao tác được trên kho đã ngừng. Bỏ kho đó khỏi ô “Các kho được phân công” rồi lưu để danh sách quyền kho chính xác." />}
    <div className="admin-form-grid">
      {!editing && <Form.Item name="username" label="Tên đăng nhập" extra="3–50 ký tự: chữ không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang. Không đổi được sau khi tạo." rules={[{ required: true, whitespace: true, min: 3, message: 'Tên đăng nhập cần ít nhất 3 ký tự.' }, { max: 50, message: 'Tên đăng nhập tối đa 50 ký tự.' }, { pattern: /^[A-Za-z0-9._-]+$/, message: 'Chỉ dùng chữ không dấu, số, dấu chấm, gạch dưới hoặc gạch ngang.' }]} normalize={(value: string) => value.trim()}><Input autoComplete="off" /></Form.Item>}
      <Form.Item name="fullName" label="Họ tên" rules={[{ required: true, whitespace: true, min: 2, message: 'Nhập họ tên từ 2 ký tự.' }]}><Input autoComplete="name" /></Form.Item>
      {editing
        // Email changes need an OTP sent to the new address (button "Đổi email" in the account summary).
        ? <Form.Item name="email" label="Email" extra="Dùng nút “Đổi email” ở phần thông tin tài khoản; cần mã xác thực gửi tới email mới."><Input disabled placeholder="Chưa cập nhật" /></Form.Item>
        : <Form.Item name="email" label="Email" extra="Mật khẩu ngẫu nhiên sẽ được gửi tới email này khi tạo tài khoản." rules={[{ required: true, message: 'Nhập email của tài khoản.' }, { type: 'email', message: 'Email chưa đúng định dạng.' }]}><Input autoComplete="email" /></Form.Item>}
      <Form.Item name="phone" label="Điện thoại" extra="Không bắt buộc. Ví dụ 0912 345 678 hoặc +84912345678." rules={[{ max: 30, message: 'Điện thoại không quá 30 ký tự.' }, phoneRule]}><Input autoComplete="tel" inputMode="tel" maxLength={30} /></Form.Item>
      <Form.Item name="roleCode" label="Vai trò" rules={[{ required: true, message: 'Chọn một vai trò cho tài khoản.' }]} extra="Mỗi tài khoản có một vai trò. Quyền được kế thừa từ vai trò đã chọn."><Select showSearch optionFilterProp="label" loading={isLoading} disabled={!!error} options={roleOptions} placeholder="Chọn vai trò" /></Form.Item>
      <Form.Item name="warehouseIds" label="Các kho được phân công"><Select mode="multiple" showSearch optionFilterProp="label" loading={isLoading} disabled={!!error} options={warehouseOptions} placeholder="Chọn kho" /></Form.Item>
    </div>
  </>;
}
