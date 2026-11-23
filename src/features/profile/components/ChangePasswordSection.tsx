import { KeyOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Form, Input, PasswordChecklist, message } from '@shared/ui';
import { passwordMeetsPolicy } from '@shared/lib/passwordPolicy';
import { useChangeMyPasswordMutation } from '../api/profileApi';
import { serverFieldErrors } from '../lib/profileFormat';

interface FormValues { currentPassword: string; newPassword: string; confirmPassword: string }

/** Owner-only password change: requires the current password; the backend enforces the same policy. */
export function ChangePasswordSection() {
  const [form] = Form.useForm<FormValues>();
  const newPassword = Form.useWatch('newPassword', form) ?? '';
  const [changePassword, { isLoading }] = useChangeMyPasswordMutation();

  const submit = async ({ currentPassword, newPassword: next }: FormValues) => {
    try {
      await changePassword({ currentPassword, newPassword: next }).unwrap();
      form.resetFields();
      message.success('Đã đổi mật khẩu. Lần đăng nhập sau hãy dùng mật khẩu mới.');
    } catch (error) {
      const fields = serverFieldErrors(error);
      if (fields.length) form.setFields(fields as Parameters<typeof form.setFields>[0]);
    }
  };

  return (
    <Card title={<span className="inline-flex items-center gap-2 text-(length:--font-size-lg) font-semibold"><KeyOutlined aria-hidden="true" />Đổi mật khẩu</span>}>
      <div className="space-y-6">
        <Alert
          type="info"
          showIcon
          message="Chỉ chủ tài khoản đang đăng nhập mới đổi được mật khẩu của mình."
          description="Phiên đăng nhập trên các thiết bị khác chưa bị đăng xuất tự động sau khi đổi mật khẩu. Nếu nghi ngờ lộ mật khẩu, hãy báo quản trị viên."
        />
        <Form form={form} layout="vertical" requiredMark onFinish={submit} disabled={isLoading} aria-label="Đổi mật khẩu">
          <div className="grid gap-4 lg:grid-cols-2">
            <Form.Item
              name="currentPassword"
              label="Mật khẩu hiện tại"
              rules={[{ required: true, message: 'Nhập mật khẩu hiện tại.' }]}
              className="lg:col-span-2 lg:max-w-1/2"
            >
              <Input.Password autoComplete="current-password" />
            </Form.Item>
            <Form.Item
              name="newPassword"
              label="Mật khẩu mới"
              dependencies={['currentPassword']}
              rules={[
                { required: true, message: 'Nhập mật khẩu mới.' },
                () => ({ validator: (_, value: string = '') => passwordMeetsPolicy(value) ? Promise.resolve() : Promise.reject(new Error('Mật khẩu mới chưa đạt yêu cầu bên dưới.')) }),
                ({ getFieldValue }) => ({ validator: (_, value?: string) => value && value === getFieldValue('currentPassword') ? Promise.reject(new Error('Mật khẩu mới phải khác mật khẩu hiện tại.')) : Promise.resolve() }),
              ]}
            >
              <Input.Password autoComplete="new-password" maxLength={72} />
            </Form.Item>
            <Form.Item
              name="confirmPassword"
              label="Nhập lại mật khẩu mới"
              dependencies={['newPassword']}
              rules={[
                { required: true, message: 'Nhập lại mật khẩu mới.' },
                ({ getFieldValue }) => ({ validator: (_, value?: string) => !value || value === getFieldValue('newPassword') ? Promise.resolve() : Promise.reject(new Error('Mật khẩu nhập lại không khớp.')) }),
              ]}
            >
              <Input.Password autoComplete="new-password" maxLength={72} />
            </Form.Item>
          </div>
          <PasswordChecklist value={newPassword} />
          <div className="mt-6 flex flex-col-reverse gap-2 border-t border-border-divider pt-4 sm:flex-row sm:justify-end">
            <Button variant="outline" disabled={isLoading} onClick={() => form.resetFields()} className="w-full sm:w-auto">Nhập lại</Button>
            <Button htmlType="submit" loading={isLoading} className="w-full sm:w-auto">Đổi mật khẩu</Button>
          </div>
        </Form>
      </div>
    </Card>
  );
}
