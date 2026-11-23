import { ArrowLeftOutlined, MailOutlined, SafetyOutlined } from '@ant-design/icons';
import { useEffect, useState, type FC, type ReactNode } from 'react';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { Form } from '../ui/Form';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';

/** Response of `POST …/email/otp` (self-service or administrator). */
export interface EmailOtpChallenge {
  challengeToken: string;
  maskedEmail: string;
  expiresAt: string;
  resendAfterSeconds: number;
}

export interface EmailChangeDialogProps {
  open: boolean;
  onClose: () => void;
  currentEmail?: string;
  /** True when an administrator changes someone else's email: the code reaches the account holder. */
  adminMode?: boolean;
  /** Short context line, for example the account being edited. */
  subject?: ReactNode;
  requestOtp: (newEmail: string) => Promise<EmailOtpChallenge>;
  confirmOtp: (challengeToken: string, otp: string) => Promise<void>;
  onChanged?: (newEmail: string) => void;
}

interface Failure { status?: number | string; data?: { message?: string; details?: { retryAfterSeconds?: number }; fieldErrors?: { path: string; message: string }[] } }
const fieldError = (error: unknown, field: string) => (error as Failure)?.data?.fieldErrors?.find((item) => item.path === `body.${field}`)?.message;
const messageOf = (error: unknown) => (error as Failure)?.data?.message || 'Không thực hiện được. Vui lòng thử lại.';

function useCountdown() {
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (until <= now) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [until, now]);
  return { seconds: Math.max(0, Math.ceil((until - now) / 1000)), start: (s: number) => { const t = Date.now(); setNow(t); setUntil(t + s * 1000); } };
}

/**
 * Two-step email change: enter the new address, then the 6-digit code emailed to it.
 * The backend validates, rate-limits and applies the change; this dialog only guides the user.
 */
export const EmailChangeDialog: FC<EmailChangeDialogProps> = ({ open, onClose, currentEmail, adminMode = false, subject, requestOtp, confirmOtp, onChanged }) => {
  const [emailForm] = Form.useForm<{ newEmail: string }>();
  const [otpForm] = Form.useForm<{ otp: string }>();
  const [challenge, setChallenge] = useState<(EmailOtpChallenge & { newEmail: string }) | null>(null);
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [failure, setFailure] = useState('');
  const countdown = useCountdown();
  const busy = sending || confirming;

  // Both forms unmount with the modal (destroyOnHidden), so clearing state is enough to start fresh next time.
  const reset = () => { setChallenge(null); setFailure(''); };
  const close = () => { if (busy) return; reset(); onClose(); };

  const send = async (newEmail: string) => {
    setSending(true);
    setFailure('');
    try {
      const result = await requestOtp(newEmail.trim());
      setChallenge({ ...result, newEmail: newEmail.trim().toLowerCase() });
      countdown.start(result.resendAfterSeconds);
    } catch (error) {
      const failed = error as Failure;
      const retry = failed?.data?.details?.retryAfterSeconds;
      if (failed?.status === 429 && retry) countdown.start(retry);
      const onField = fieldError(error, 'newEmail');
      if (onField && !challenge) emailForm.setFields([{ name: 'newEmail', errors: [onField] }]);
      else setFailure(messageOf(error));
    } finally {
      setSending(false);
    }
  };

  const confirm = async ({ otp }: { otp: string }) => {
    if (!challenge) return;
    setConfirming(true);
    setFailure('');
    try {
      await confirmOtp(challenge.challengeToken, otp);
      const changed = challenge.newEmail;
      reset();
      onChanged?.(changed);
      onClose();
    } catch (error) {
      // Shown as an alert: antd Input.OTP re-emits onChange on re-render, which would clear a field-level error.
      setFailure(fieldError(error, 'otp') ?? messageOf(error));
    } finally {
      setConfirming(false);
    }
  };

  const title = (
    <span className="inline-flex items-center gap-2">
      {challenge ? <SafetyOutlined aria-hidden="true" className="text-text-brand" /> : <MailOutlined aria-hidden="true" className="text-text-brand" />}
      {challenge ? 'Nhập mã xác thực' : 'Đổi email'}
    </span>
  );

  return (
    <Modal open={open} onCancel={close} title={title} width="var(--size-modal-sm)" footer={null} mask={{ closable: !busy }} keyboard={!busy} destroyOnHidden>
      <div className="space-y-4 pt-2">
        {subject && <p className="text-(length:--font-size-sm) text-text-secondary">{subject}</p>}
        {failure && <Alert type="error" showIcon message={failure} />}

        {!challenge ? (
          <Form form={emailForm} layout="vertical" requiredMark onFinish={({ newEmail }) => void send(newEmail)} disabled={sending} aria-label="Nhập email mới">
            <Form.Item label="Email hiện tại">
              <Input value={currentEmail ?? ''} placeholder="Chưa cập nhật" disabled />
            </Form.Item>
            <Form.Item
              name="newEmail"
              label="Email mới"
              rules={[
                { required: true, whitespace: true, message: 'Nhập email mới.' },
                { type: 'email', message: 'Email chưa đúng định dạng.' },
                { max: 254, message: 'Email tối đa 254 ký tự.' },
                { validator: (_, value?: string) => value && currentEmail && value.trim().toLowerCase() === currentEmail.toLowerCase() ? Promise.reject(new Error('Email mới trùng với email hiện tại.')) : Promise.resolve() },
              ]}
              extra={adminMode
                ? 'Mã xác thực sẽ gửi tới email mới. Người dùng cần đọc mã cho bạn để hoàn tất.'
                : 'Mã xác thực 6 số sẽ được gửi tới email mới để xác nhận bạn sở hữu địa chỉ này.'}
            >
              <Input type="email" autoComplete="email" inputMode="email" maxLength={254} autoFocus />
            </Form.Item>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={close} disabled={sending} className="w-full sm:w-auto">Huỷ</Button>
              <Button htmlType="submit" loading={sending} disabled={countdown.seconds > 0} className="w-full sm:w-auto">
                {countdown.seconds > 0 ? `Gửi mã (${countdown.seconds}s)` : 'Gửi mã xác thực'}
              </Button>
            </div>
          </Form>
        ) : (
          <Form form={otpForm} layout="vertical" requiredMark onFinish={(values) => void confirm(values)} disabled={confirming} aria-label="Nhập mã xác thực">
            <p className="text-(length:--font-size-md) text-text-main">
              Đã gửi mã 6 số tới <strong className="font-semibold">{challenge.maskedEmail}</strong>.
              {adminMode ? ' Đề nghị người dùng mở hộp thư và đọc mã cho bạn.' : ' Mã có hiệu lực 10 phút.'}
            </p>
            <Form.Item
              name="otp"
              label="Mã xác thực"
              rules={[{ required: true, message: 'Nhập mã xác thực.' }, { pattern: /^[0-9]{6}$/, message: 'Mã xác thực gồm 6 chữ số.' }]}
              getValueFromEvent={(value: string) => value.replace(/\D/g, '')}
            >
              <Input.OTP length={6} inputMode="numeric" autoFocus aria-label="Mã xác thực 6 chữ số" />
            </Form.Item>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button variant="link" leftIcon={<ArrowLeftOutlined aria-hidden="true" />} disabled={confirming} onClick={() => { setChallenge(null); setFailure(''); }}>
                Đổi địa chỉ khác
              </Button>
              <Button variant="link" disabled={confirming || sending || countdown.seconds > 0} onClick={() => void send(challenge.newEmail)}>
                {countdown.seconds > 0 ? `Gửi lại mã sau ${countdown.seconds}s` : 'Gửi lại mã'}
              </Button>
            </div>
            <div className="mt-4 flex flex-col-reverse gap-2 border-t border-border-divider pt-4 sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={close} disabled={confirming} className="w-full sm:w-auto">Huỷ</Button>
              <Button htmlType="submit" loading={confirming} className="w-full sm:w-auto">Xác nhận đổi email</Button>
            </div>
          </Form>
        )}
      </div>
    </Modal>
  );
};
