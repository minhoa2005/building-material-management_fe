import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeftOutlined, ArrowRightOutlined, KeyOutlined, MailOutlined, SafetyOutlined } from "@ant-design/icons";
import { Alert, Button, Form, Input, PasswordChecklist, Radio } from "@shared/ui";
import { passwordMeetsPolicy } from "@shared/lib/passwordPolicy";
import { useForgotPasswordMutation, useForgotPasswordOtpMutation, useResetPasswordWithOtpMutation, type ForgotPasswordOtpChallenge } from "./authApi";

type Method = "password" | "otp";
type Failure = { status?: number | string; data?: { message?: string; details?: { retryAfterSeconds?: number }; fieldErrors?: { path: string; message: string }[] } };
const messageOf = (error: unknown, fallback: string) => (error as Failure)?.data?.message || fallback;
const fieldError = (error: unknown, field: string) => (error as Failure)?.data?.fieldErrors?.find((item) => item.path === `body.${field}`)?.message;

const INPUT_CLASS = "h-11! rounded-md border-border-standard";
const BUTTON_CLASS = "h-11! w-full! rounded-md font-semibold";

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

const METHODS: { value: Method; title: string; description: string; icon: React.ReactNode }[] = [
  { value: "otp", title: "Nhận mã OTP và tự đặt mật khẩu", description: "Nhập mã 6 số gửi tới email rồi chọn mật khẩu mới của bạn.", icon: <SafetyOutlined aria-hidden="true" /> },
  { value: "password", title: "Nhận mật khẩu mới qua email", description: "Hệ thống tạo mật khẩu ngẫu nhiên và gửi về email; mật khẩu cũ hết hiệu lực ngay.", icon: <KeyOutlined aria-hidden="true" /> },
];

export const ForgotPasswordPage: React.FC = () => {
  const [emailForm] = Form.useForm<{ email: string }>();
  const [resetForm] = Form.useForm<{ otp: string; newPassword: string; confirmPassword: string }>();
  const newPassword = Form.useWatch("newPassword", resetForm) ?? "";
  const [forgotPassword, { isLoading: sendingPassword }] = useForgotPasswordMutation();
  const [requestOtp, { isLoading: sendingOtp }] = useForgotPasswordOtpMutation();
  const [resetWithOtp, { isLoading: resetting }] = useResetPasswordWithOtpMutation();
  const [method, setMethod] = useState<Method>("otp");
  const [email, setEmail] = useState("");
  const [challenge, setChallenge] = useState<ForgotPasswordOtpChallenge | null>(null);
  const [done, setDone] = useState<"password" | "otp" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const countdown = useCountdown();
  const sending = sendingPassword || sendingOtp;

  const sendOtp = async (target: string) => {
    setError(null);
    try {
      const result = (await requestOtp({ email: target }).unwrap()).data;
      setChallenge(result);
      countdown.start(result.resendAfterSeconds);
    } catch (cause) {
      const retry = (cause as Failure)?.data?.details?.retryAfterSeconds;
      if ((cause as Failure)?.status === 429 && retry) countdown.start(retry);
      setError(messageOf(cause, "Không gửi được mã. Vui lòng thử lại."));
    }
  };

  const submitEmail = async ({ email: raw }: { email: string }) => {
    const trimmed = raw.trim();
    setEmail(trimmed);
    if (method === "otp") return sendOtp(trimmed);
    setError(null);
    try {
      await forgotPassword({ email: trimmed }).unwrap();
      setDone("password");
    } catch (cause) {
      setError(messageOf(cause, "Không gửi được yêu cầu. Vui lòng thử lại."));
    }
  };

  const submitReset = async ({ otp, newPassword: next }: { otp: string; newPassword: string }) => {
    if (!challenge) return;
    setError(null);
    try {
      await resetWithOtp({ challengeToken: challenge.challengeToken, otp, newPassword: next }).unwrap();
      setDone("otp");
    } catch (cause) {
      const onPassword = fieldError(cause, "newPassword");
      if (onPassword) resetForm.setFields([{ name: "newPassword", errors: [onPassword] }]);
      // OTP errors go to the alert: antd Input.OTP re-emits onChange on re-render, which would clear a field error.
      else setError(fieldError(cause, "otp") ?? messageOf(cause, "Không đặt lại được mật khẩu. Vui lòng thử lại."));
    }
  };

  const heading = done ? "Hoàn tất" : challenge ? "Đặt mật khẩu mới" : "Quên mật khẩu";
  const subtitle = done ? null : challenge
    ? `Nếu ${email} thuộc một tài khoản đang hoạt động, mã 6 số đã được gửi tới ${challenge.maskedEmail}. Mã có hiệu lực 10 phút.`
    : "Chọn cách lấy lại quyền truy cập, sau đó nhập email của tài khoản.";

  return (
    <div className="w-full">
      <div className="mb-6 text-center">
        <h2 className="text-(length:--font-size-2xl) font-bold text-text-main">{heading}</h2>
        {subtitle && <p className="mt-1 text-(length:--font-size-sm) text-text-secondary">{subtitle}</p>}
      </div>

      {error && <Alert type="error" showIcon title={error} className="mb-4" />}

      {done ? (
        <div className="space-y-4">
          <Alert
            type="success"
            showIcon
            title={done === "otp" ? "Đã đặt lại mật khẩu" : "Đã gửi yêu cầu"}
            description={done === "otp"
              ? "Hãy đăng nhập bằng mật khẩu mới vừa đặt."
              : `Nếu ${email} thuộc một tài khoản đang hoạt động, mật khẩu mới đã được gửi tới email này. Dùng mật khẩu đó để đăng nhập; mật khẩu cũ không còn hiệu lực.`}
          />
          <Button variant="primary" size="large" to="/login" className={BUTTON_CLASS}>Về trang đăng nhập</Button>
        </div>
      ) : challenge ? (
        <Form form={resetForm} layout="vertical" className="space-y-4" requiredMark onFinish={(values) => void submitReset(values)} disabled={resetting} aria-label="Đặt mật khẩu mới">
          <Form.Item
            name="otp"
            label="Mã xác thực"
            rules={[{ required: true, message: "Nhập mã xác thực." }, { pattern: /^[0-9]{6}$/, message: "Mã xác thực gồm 6 chữ số." }]}
            getValueFromEvent={(value: string) => value.replace(/\D/g, "")}
          >
            <Input.OTP length={6} inputMode="numeric" autoFocus aria-label="Mã xác thực 6 chữ số" />
          </Form.Item>
          <Form.Item
            name="newPassword"
            label="Mật khẩu mới"
            rules={[
              { required: true, message: "Nhập mật khẩu mới." },
              () => ({ validator: (_, value: string = "") => passwordMeetsPolicy(value) ? Promise.resolve() : Promise.reject(new Error("Mật khẩu mới chưa đạt yêu cầu bên dưới.")) }),
            ]}
          >
            <Input.Password size="large" autoComplete="new-password" maxLength={72} className={INPUT_CLASS} />
          </Form.Item>
          <Form.Item
            name="confirmPassword"
            label="Nhập lại mật khẩu mới"
            dependencies={["newPassword"]}
            rules={[
              { required: true, message: "Nhập lại mật khẩu mới." },
              ({ getFieldValue }) => ({ validator: (_, value?: string) => !value || value === getFieldValue("newPassword") ? Promise.resolve() : Promise.reject(new Error("Mật khẩu nhập lại không khớp.")) }),
            ]}
          >
            <Input.Password size="large" autoComplete="new-password" maxLength={72} className={INPUT_CLASS} />
          </Form.Item>
          <PasswordChecklist value={newPassword} className="mb-6 sm:grid-cols-1" />
          <Button htmlType="submit" variant="primary" size="large" loading={resetting} className={BUTTON_CLASS}>Đặt mật khẩu mới</Button>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <Button variant="link" leftIcon={<ArrowLeftOutlined aria-hidden="true" />} disabled={resetting} onClick={() => { setChallenge(null); setError(null); }}>
              Dùng email khác
            </Button>
            <Button variant="link" disabled={resetting || sending || countdown.seconds > 0} onClick={() => void sendOtp(email)}>
              {countdown.seconds > 0 ? `Gửi lại mã sau ${countdown.seconds}s` : "Gửi lại mã"}
            </Button>
          </div>
        </Form>
      ) : (
        <Form form={emailForm} layout="vertical" className="space-y-4" requiredMark onFinish={(values) => void submitEmail(values)} disabled={sending} initialValues={{ email }} aria-label="Quên mật khẩu">
          <fieldset className="m-0 mb-6 border-0 p-0">
            <legend className="mb-2! border-0! p-0 text-(length:--font-size-sm)! font-semibold text-text-main!">Cách lấy lại mật khẩu</legend>
            <Radio.Group value={method} onChange={(event) => { setMethod(event.target.value as Method); setError(null); }} className="flex! w-full flex-col gap-2">
              {METHODS.map((option) => (
                <Radio
                  key={option.value}
                  value={option.value}
                  className={`m-0! w-full rounded-md border p-4 ${method === option.value ? "border-border-brand bg-bg-brand-soft" : "border-border-standard"}`}
                >
                  <span className="flex items-start gap-2">
                    <span className="mt-0.5 text-text-brand">{option.icon}</span>
                    <span>
                      <span className="block font-semibold text-text-main">{option.title}</span>
                      <span className="block text-(length:--font-size-sm) text-text-secondary">{option.description}</span>
                    </span>
                  </span>
                </Radio>
              ))}
            </Radio.Group>
          </fieldset>
          <Form.Item
            name="email"
            label="Email tài khoản"
            rules={[{ required: true, whitespace: true, message: "Nhập email của tài khoản." }, { type: "email", message: "Nhập email đúng định dạng." }]}
          >
            <Input size="large" type="email" placeholder="ten@congty.vn" prefix={<MailOutlined aria-hidden="true" className="text-text-secondary" />} autoComplete="email" className={INPUT_CLASS} />
          </Form.Item>
          <Button
            htmlType="submit"
            variant="primary"
            size="large"
            loading={sending}
            disabled={method === "otp" && countdown.seconds > 0}
            rightIcon={<ArrowRightOutlined aria-hidden="true" />}
            className={BUTTON_CLASS}
          >
            {method === "otp" ? (countdown.seconds > 0 ? `Gửi mã (${countdown.seconds}s)` : "Gửi mã xác thực") : "Gửi mật khẩu mới"}
          </Button>
          <p className="mt-4 text-center text-(length:--font-size-sm) text-text-secondary">
            Nhớ mật khẩu rồi? <Link to="/login" className="font-medium text-brand hover:underline">Đăng nhập</Link>
          </p>
        </Form>
      )}
    </div>
  );
};
