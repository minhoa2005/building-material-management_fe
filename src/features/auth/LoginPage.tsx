import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AppstoreOutlined,
  ArrowRightOutlined,
  LockOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { Alert, Button, Checkbox, Dialog, Input, Spin, message } from "@shared/ui";
import { getAccessToken, setAccessToken } from "@shared/lib/authToken";
import { clearSession, saveSessionProfile } from "@shared/lib/authSession";
import { getFirstSidebarRouteForRole, roleLandingFirstOrder } from "@app/routes.config";
import { useAppDispatch } from "@app/store";
import { baseApi } from "@shared/lib";
import { useLazyGetMeQuery, useLoginMutation } from "./authApi";

export interface DemoRolePreset {
  id: string;
  roleName: string;
  roleTitle: string;
  email: string;
  password: string;
  icon?: React.ReactNode;
  desc?: string;
}

export const ROLE_ROUTE_MAP = roleLandingFirstOrder;
export const getTargetRouteByRole = getFirstSidebarRouteForRole;

/**
 * @deprecated Giữ lại export để tương thích ngược. Form login hiện tại tự động phân quyền theo tài khoản đăng nhập.
 */
export const DEMO_ROLES: DemoRolePreset[] = [];

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [loginMutation] = useLoginMutation();
  const [triggerGetMe] = useLazyGetMeQuery();

  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(() =>
    Boolean(getAccessToken()),
  );
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [authRetry, setAuthRetry] = useState(0);
  const [authError, setAuthError] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);

  const [failedAttempts, setFailedAttempts] = useState<number>(0);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);

  // Nếu đã đăng nhập (có token), gọi API getMe để xác minh danh tính rồi đưa về trang chủ theo role
  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;

    let isMounted = true;

    triggerGetMe().unwrap().then((res) => {
      if (!isMounted) return;
      const role = saveSessionProfile(res.data);
      navigate(getFirstSidebarRouteForRole(role, [role]), { replace: true });
    }).catch((error: unknown) => {
      if (!isMounted) return;
      const status = typeof error === 'object' && error !== null && 'status' in error ? error.status : undefined;
      if (status === 401 || error instanceof Error && error.message === 'Thông tin phiên đăng nhập không hợp lệ.') clearSession();
      else setAuthError(true);
      setIsCheckingAuth(false);
    });

    return () => {
      isMounted = false;
    };
  }, [navigate, triggerGetMe, authRetry]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Check temporary lockout
    const now = Date.now();
    if (lockedUntil && now < lockedUntil) {
      const remainingMinutes = Math.ceil((lockedUntil - now) / 60000);
      setErrorMessage(
        `Bạn đã nhập sai quá 5 lần liên tiếp. Tài khoản tạm khoá, vui lòng thử lại sau ${remainingMinutes} phút.`,
      );
      return;
    }

    const trimmedUser = username.trim();
    const trimmedPass = password.trim();

    if (!trimmedUser) {
      setErrorMessage("Vui lòng nhập tên đăng nhập hoặc email.");
      return;
    }

    if (!trimmedPass) {
      setErrorMessage("Vui lòng nhập mật khẩu.");
      return;
    }

    if (trimmedPass.length < 8) {
      setErrorMessage("Mật khẩu phải từ 8 ký tự trở lên.");
      return;
    }

    setLoading(true);

    loginMutation({ username: trimmedUser, password: trimmedPass })
      .unwrap()
      .then((res) => {
        setFailedAttempts(0);
        setLockedUntil(null);

        const token = res.data.accessToken;
        const loggedUser = res.data.user;

        dispatch(baseApi.util.resetApiState());
        const role = saveSessionProfile(loggedUser);
        setAccessToken(token);
        const targetRoute = getFirstSidebarRouteForRole(role, [role]);

        message.success(`Đăng nhập thành công! Chào mừng ${loggedUser.fullName}`);
        setLoading(false);
        navigate(targetRoute, { replace: true });
      })
      .catch((err) => {
        setLoading(false);
        const nextCount = failedAttempts + 1;
        setFailedAttempts(nextCount);
        if (nextCount >= 5) {
          setLockedUntil(Date.now() + 5 * 60 * 1000);
          setErrorMessage(
            "Bạn đã nhập sai 5 lần liên tiếp. Tài khoản tạm khoá 5 phút.",
          );
        } else {
          const apiMsg = err?.data?.message || err?.message || "Tên đăng nhập hoặc mật khẩu không chính xác.";
          setErrorMessage(apiMsg);
        }
      });
  };

  if (authError) {
    return (
      <div role="alert" className="space-y-4 text-center">
        <p className="text-sm text-status-danger">
          Không thể kiểm tra phiên đăng nhập. Vui lòng thử lại.
        </p>
        <Button
          onClick={() => {
            setAuthError(false);
            setIsCheckingAuth(true);
            setAuthRetry((value) => value + 1);
          }}
        >
          Thử lại
        </Button>
      </div>
    );
  }

  if (isCheckingAuth) {
    return (
      <div className="flex min-h-[360px] flex-col items-center justify-center space-y-4 py-12 text-center">
        <Spin size="large" />
        <p className="text-xs font-semibold text-text-secondary">
          Đang xác thực phiên đăng nhập...
        </p>
      </div>
    );
  }

  return (
    <div className="w-full">
      {/* Brand Header with Ceramic Tile Motif */}
      <div className="mb-8 flex flex-col items-center text-center">
        <div className="relative mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-linear-to-tr from-brand-dark to-brand text-white shadow-lg shadow-brand/25 ring-4 ring-brand-light">
          <AppstoreOutlined className="text-2xl" />
          <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-brand-dark ring-2 ring-white">
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
          </span>
        </div>

        <h2 className="text-2xl font-bold tracking-tight text-text-main">
          CERATILE ERP
        </h2>
        <p className="mt-1 text-xs text-text-secondary">
          Hệ thống Quản lý Kinh doanh &amp; Kho Gạch Ốp Lát
        </p>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="mb-4">
          <Alert
            title={errorMessage}
            type="error"
            showIcon
            closable
            onClose={() => setErrorMessage(null)}
          />
        </div>
      )}

      {/* Login Form */}
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <div>
          <label
            htmlFor="username"
            className="mb-1.5 block text-xs font-semibold text-text-main"
          >
            Tên đăng nhập hoặc Email
          </label>
          <Input
            id="username"
            size="large"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Nhập email hoặc tên đăng nhập"
            prefix={<UserOutlined className="text-text-muted" />}
            autoComplete="username"
            allowClear
            className="rounded-lg h-11! border-border-standard hover:border-brand focus:border-brand focus:shadow-xs"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="password"
              className="text-xs font-semibold text-text-main"
            >
              Mật khẩu
            </label>
            <Button
              variant="link"
              size="sm"
              onClick={() => setIsForgotModalOpen(true)}
              className="h-auto! min-h-0! p-0! text-xs! font-medium text-brand hover:underline"
            >
              Quên mật khẩu?
            </Button>
          </div>
          <Input.Password
            id="password"
            size="large"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Nhập mật khẩu"
            prefix={<LockOutlined className="text-text-muted" />}
            autoComplete="current-password"
            className="rounded-lg h-11! border-border-standard hover:border-brand focus:border-brand focus:shadow-xs"
          />
        </div>

        <div className="flex items-center justify-between pt-1">
          <Checkbox
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
          >
            <span className="text-xs text-text-secondary select-none">
              Ghi nhớ đăng nhập
            </span>
          </Checkbox>
        </div>

        <Button
          htmlType="submit"
          variant="primary"
          size="large"
          loading={loading}
          rightIcon={<ArrowRightOutlined />}
          className="mt-3! h-11! w-full! rounded-lg text-sm font-semibold shadow-md shadow-brand/20 transition-all hover:shadow-lg hover:shadow-brand/25"
        >
          {loading ? "Đang xác thực..." : "Đăng nhập hệ thống"}
        </Button>
      </form>

      {/* Footer Security Note */}
      <div className="mt-8 border-t border-border-divider pt-4 text-center">
        <p className="text-[11px] text-text-muted">
          Hệ thống bảo mật kết nối nội bộ &bull; Tự động phân quyền theo vai trò tài khoản
        </p>
      </div>

      {/* Forgot Password Dialog */}
      <Dialog
        open={isForgotModalOpen}
        onClose={() => setIsForgotModalOpen(false)}
        title="Quên mật khẩu tài khoản"
        footer={[
          <Button
            key="close"
            variant="primary"
            onClick={() => setIsForgotModalOpen(false)}
          >
            Đã hiểu
          </Button>,
        ]}
      >
        <div className="py-2 text-sm leading-relaxed text-text-secondary space-y-3">
          <p>
            Do tài khoản CERATILE ERP thuộc hệ thống quản trị kho và chuỗi cung
            ứng nội bộ, mật khẩu được quản lý tập trung bởi Quản trị viên hệ
            thống.
          </p>
          <div className="rounded-lg bg-bg-app p-3 text-xs text-text-main border border-border-divider">
            <p className="font-semibold mb-1">Quy trình cấp lại mật khẩu:</p>
            <ul className="list-disc pl-4 space-y-1 text-text-secondary">
              <li>Liên hệ Bộ phận IT / Ban Quản trị tại quầy văn phòng.</li>
              <li>
                Hoặc liên hệ Hotline hỗ trợ kỹ thuật: <strong>1900 6868</strong>.
              </li>
            </ul>
          </div>
        </div>
      </Dialog>
    </div>
  );
};
