import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRightOutlined, MailOutlined } from "@ant-design/icons";
import { Alert, Button, Input } from "@shared/ui";
import { useForgotPasswordMutation } from "./authApi";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ForgotPasswordPage: React.FC = () => {
  const [forgotPassword, { isLoading }] = useForgotPasswordMutation();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = email.trim();
    setError(null);
    if (!EMAIL_PATTERN.test(trimmed)) {
      setError("Nhập email đúng định dạng.");
      return;
    }
    try {
      await forgotPassword({ email: trimmed }).unwrap();
      setSentTo(trimmed);
    } catch (cause) {
      setError((cause as { data?: { message?: string } })?.data?.message || "Không gửi được yêu cầu. Vui lòng thử lại.");
    }
  };

  return (
    <div className="w-full">
      <div className="mb-6 text-center">
        <h2 className="text-2xl font-bold tracking-tight text-text-main">Quên mật khẩu</h2>
        <p className="mt-1 text-xs text-text-secondary">
          Nhập email của tài khoản. Hệ thống sẽ gửi mật khẩu mới về email đó.
        </p>
      </div>

      {sentTo ? (
        <div className="space-y-4">
          <Alert
            type="success"
            showIcon
            title="Đã gửi yêu cầu"
            description={`Nếu ${sentTo} thuộc một tài khoản đang hoạt động, mật khẩu mới đã được gửi tới email này. Dùng mật khẩu đó để đăng nhập; mật khẩu cũ không còn hiệu lực.`}
          />
          <Button variant="primary" size="large" to="/login" className="h-11! w-full! rounded-lg text-sm font-semibold">
            Về trang đăng nhập
          </Button>
        </div>
      ) : (
        <form onSubmit={(event) => void handleSubmit(event)} noValidate className="space-y-4">
          {error && <Alert type="error" showIcon title={error} />}
          <div>
            <label htmlFor="forgot-email" className="mb-1.5 block text-xs font-semibold text-text-main">
              Email tài khoản
            </label>
            <Input
              id="forgot-email"
              size="large"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="ten@congty.vn"
              prefix={<MailOutlined className="text-text-muted" />}
              autoComplete="email"
              className="h-11! rounded-lg border-border-standard"
            />
          </div>
          <Button
            htmlType="submit"
            variant="primary"
            size="large"
            loading={isLoading}
            rightIcon={<ArrowRightOutlined />}
            className="h-11! w-full! rounded-lg text-sm font-semibold"
          >
            Gửi mật khẩu mới
          </Button>
          <p className="m-0 text-center text-xs text-text-secondary">
            Nhớ mật khẩu rồi? <Link to="/login" className="font-medium text-brand hover:underline">Đăng nhập</Link>
          </p>
        </form>
      )}
    </div>
  );
};
