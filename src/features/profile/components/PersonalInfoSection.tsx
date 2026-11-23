import { EditOutlined, MailOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { Alert, Button, Card, Descriptions, EmailChangeDialog, Form, Input, message } from '@shared/ui';
import { saveSessionProfile } from '@shared/lib/authSession';
import { useConfirmMyEmailMutation, useRequestMyEmailOtpMutation, useUpdateMyAccountMutation } from '../api/profileApi';
import { PHONE_PATTERN, failureOf, serverFieldErrors } from '../lib/profileFormat';
import type { MyAccount } from '../types';

interface FormValues { fullName: string; phone?: string }

export function PersonalInfoSection({ account, onReload }: { account: MyAccount; onReload: () => void }) {
  const [form] = Form.useForm<FormValues>();
  const [editing, setEditing] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [update, { isLoading }] = useUpdateMyAccountMutation();
  const [requestOtp] = useRequestMyEmailOtpMutation();
  const [confirmEmail] = useConfirmMyEmailMutation();
  const [changingEmail, setChangingEmail] = useState(false);

  const startEdit = () => {
    form.setFieldsValue({ fullName: account.fullName, phone: account.phone ?? '' });
    setConflict(false);
    setEditing(true);
  };

  const submit = async (values: FormValues) => {
    const fullName = values.fullName.trim();
    const phone = (values.phone ?? '').trim();
    const payload = {
      ...(fullName !== account.fullName && { fullName }),
      ...(phone !== (account.phone ?? '') && { phone }),
    };
    if (!Object.keys(payload).length) {
      setEditing(false);
      message.info('Thông tin cá nhân chưa có thay đổi.');
      return;
    }
    try {
      const result = await update({ ...payload, version: account.version }).unwrap();
      // Keep the sidebar name in sync with the server-confirmed profile.
      saveSessionProfile(result.data);
      setEditing(false);
      message.success('Đã cập nhật thông tin cá nhân.');
    } catch (error) {
      const failure = failureOf(error);
      if (failure.status === 409) setConflict(true);
      const fields = serverFieldErrors(error);
      if (fields.length) form.setFields(fields as Parameters<typeof form.setFields>[0]);
    }
  };

  return (
    <Card
      title={<span className="text-(length:--font-size-lg) font-semibold">Thông tin cá nhân</span>}
      extra={!editing && <Button variant="outline" leftIcon={<EditOutlined aria-hidden="true" />} onClick={startEdit}>Chỉnh sửa</Button>}
    >
      <div className="space-y-6">
        {conflict && (
          <Alert
            type="warning"
            showIcon
            message="Thông tin tài khoản vừa được cập nhật ở nơi khác."
            description="Tải lại để xem dữ liệu mới nhất trước khi chỉnh sửa tiếp. Nội dung bạn đang nhập vẫn được giữ trên biểu mẫu."
            action={<Button variant="outline" size="sm" onClick={() => { setConflict(false); onReload(); }}>Tải lại</Button>}
          />
        )}

        {editing ? (
          <Form form={form} layout="vertical" requiredMark onFinish={submit} disabled={isLoading} aria-label="Chỉnh sửa thông tin cá nhân">
            <div className="grid gap-4 lg:grid-cols-2">
              <Form.Item
                name="fullName"
                label="Họ và tên"
                rules={[
                  { required: true, whitespace: true, message: 'Nhập họ và tên.' },
                  { min: 2, max: 160, message: 'Họ và tên từ 2 đến 160 ký tự.' },
                ]}
              >
                <Input autoComplete="name" maxLength={160} />
              </Form.Item>
              <Form.Item
                name="phone"
                label="Số điện thoại"
                rules={[{ pattern: PHONE_PATTERN, message: 'Số điện thoại gồm 6–30 ký tự: chữ số, khoảng trắng và + ( ) . -' }]}
                extra="Để trống nếu muốn xoá số điện thoại."
              >
                <Input autoComplete="tel" inputMode="tel" maxLength={30} />
              </Form.Item>
              <Form.Item label="Tên đăng nhập" extra="Không thể thay đổi tên đăng nhập.">
                <Input value={account.username} disabled />
              </Form.Item>
              <Form.Item label="Email" extra="Đổi email bằng nút “Đổi email” (cần mã xác thực gửi tới email mới).">
                <Input value={account.email ?? ''} placeholder="Chưa cập nhật" disabled />
              </Form.Item>
            </div>
            <div className="flex flex-col-reverse gap-2 border-t border-border-divider pt-4 sm:flex-row sm:justify-end">
              <Button variant="outline" disabled={isLoading} onClick={() => { setEditing(false); setConflict(false); }} className="w-full sm:w-auto">Huỷ</Button>
              <Button htmlType="submit" loading={isLoading} className="w-full sm:w-auto">Lưu thay đổi</Button>
            </div>
          </Form>
        ) : (
          <Descriptions
            column={{ xs: 1, lg: 2 }}
            layout="vertical"
            colon={false}
            items={[
              { key: 'fullName', label: 'Họ và tên', children: account.fullName },
              { key: 'phone', label: 'Số điện thoại', children: account.phone || 'Chưa cập nhật' },
              { key: 'username', label: 'Tên đăng nhập', children: <span className="font-mono">{account.username}</span> },
              {
                key: 'email',
                label: 'Email',
                children: (
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <span className="break-all">{account.email || 'Chưa cập nhật'}</span>
                    <Button variant="link" size="sm" leftIcon={<MailOutlined aria-hidden="true" />} onClick={() => setChangingEmail(true)}>Đổi email</Button>
                  </span>
                ),
              },
            ]}
          />
        )}
      </div>
      <EmailChangeDialog
        open={changingEmail}
        onClose={() => setChangingEmail(false)}
        currentEmail={account.email}
        requestOtp={async (newEmail) => (await requestOtp({ newEmail }).unwrap()).data}
        confirmOtp={async (challengeToken, otp) => {
          const result = await confirmEmail({ challengeToken, otp }).unwrap();
          saveSessionProfile(result.data);
        }}
        onChanged={(email) => message.success(`Đã đổi email thành ${email}.`)}
      />
    </Card>
  );
}
