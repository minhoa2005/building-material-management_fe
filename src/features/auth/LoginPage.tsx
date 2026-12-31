import React, { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  AccountBookOutlined,
  AppstoreOutlined,
  CheckCircleOutlined,
  CrownOutlined,
  InboxOutlined,
  LockOutlined,
  ShopOutlined,
  ShoppingOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { Alert, Button, Checkbox, Input, Spin, message } from "@shared/ui";
import { getAccessToken, setAccessToken } from "@shared/lib/authToken";
import { clearSession, saveSessionProfile } from "@shared/lib/authSession";
import { getFirstSidebarRouteForRole, roleLandingFirstOrder } from "@app/routes.config";
import { useAppDispatch } from "@app/store";
import { baseApi } from "@shared/lib";
import { getCurrentUser } from "@shared/hooks";
import { useLazyGetMeQuery, useLoginMutation } from "./authApi";

export const ROLE_ROUTE_MAP = roleLandingFirstOrder;
export const getTargetRouteByRole = getFirstSidebarRouteForRole;

export interface DemoAccountPreset {
  id: "owner" | "warehouse" | "sales" | "accountant" | "admin";
  roleLabel: string;
  username: string;
  password: string;
  icon: React.ReactNode;
  fullWidth?: boolean;
}

export const DEMO_ACCOUNTS: DemoAccountPreset[] = [
  {
    id: "owner",
    roleLabel: "Chủ kho",
    username: "minhtdhe4122005",
    password: "Tanthuong@123",
    icon: <ShopOutlined aria-hidden="true" />,
  },
  {
    id: "warehouse",
    roleLabel: "Warehouse",
    username: "trunghieuhn2004",
    password: "Tanthuong@123",
    icon: <InboxOutlined aria-hidden="true" />,
  },
  {
    id: "sales",
    roleLabel: "Sale",
    username: "minhtdhe190690",
    password: "Tanthuong@123",
    icon: <ShoppingOutlined aria-hidden="true" />,
  },
  {
    id: "accountant",
    roleLabel: "Kế toán",
    username: "phamhaitrung03@gmail.com",
    password: "Tanthuong@123",
    icon: <AccountBookOutlined aria-hidden="true" />,
  },
  {
    id: "admin",
    roleLabel: "Quản trị viên (Admin)",
    username: "admin@ceratile.vn",
    password: "Admin@123",
    icon: <CrownOutlined aria-hidden="true" />,
    fullWidth: true,
  },
];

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
  const [selectedDemoId, setSelectedDemoId] = useState<DemoAccountPreset["id"] | null>(null);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [authRetry, setAuthRetry] = useState(0);
  const [authError, setAuthError] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [failedAttempts, setFailedAttempts] = useState<number>(0);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);

  const selectedDemoAccount =
    DEMO_ACCOUNTS.find((account) => account.id === selectedDemoId) ?? null;

  const handleSelectDemoAccount = (account: DemoAccountPreset) => {
    setSelectedDemoId(account.id);
    setUsername(account.username);
    setPassword(account.password);
    setErrorMessage(null);
  };

  // Nếu đã đăng nhập (có token), gọi API getMe để xác minh danh tính rồi đưa về trang chủ theo role
  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;

    let isMounted = true;

    triggerGetMe().unwrap().then((res) => {
      if (!isMounted) return;
      const role = saveSessionProfile(res.data);
      navigate(getFirstSidebarRouteForRole(role, [role], res.data.permissions ?? []), { replace: true });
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
        const targetRoute = getFirstSidebarRouteForRole(role, [role], loggedUser.permissions ?? []);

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

  // Opening "/" while signed in went through this page and flashed "Đang xác thực phiên đăng nhập…" (25/11/2026).
  // With a token and a saved profile the user goes straight to their landing page; an expired token is still
  // refused by the API and ends the session there.
  const saved = getAccessToken() ? getCurrentUser() : null;
  if (saved?.role && !authError) {
    return <Navigate to={getFirstSidebarRouteForRole(saved.role, [saved.role], saved.permissions ?? [])} replace />;
  }

  if (authError) {
    return <div role="alert"><p>Không thể kiểm tra phiên đăng nhập. Vui lòng thử lại.</p><Button onClick={() => { setAuthError(false); setIsCheckingAuth(true); setAuthRetry((value) => value + 1); }}>Thử lại</Button></div>;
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
      {/* Brand header */}
      <div className="mb-6 flex flex-col items-center text-center">
        <div className="relative mb-3 flex h-14 w-14 items-center justify-center rounded-md bg-brand text-white">
          <AppstoreOutlined aria-hidden="true" className="text-(length:--font-size-2xl)" />
        </div>

        <h1 className="text-(length:--font-size-2xl) font-bold leading-tight text-text-main">
          Tân Thương
        </h1>
        <p className="mt-1 text-(length:--font-size-sm) text-text-secondary">
          Hệ thống Quản lý Kho Gạch Ốp Lát
        </p>
      </div>

      {/* Demo Account Quick-Fill Selector */}
      <section
        aria-labelledby="demo-accounts-heading"
        className="mb-6 rounded-xl border border-border-divider bg-bg-app p-4"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2
            id="demo-accounts-heading"
            className="text-(length:--font-size-sm) font-semibold text-text-main"
          >
            Tài khoản demo nhanh
          </h2>
          <span className="text-(length:--font-size-sm) text-text-secondary">
            Nhấn để điền sẵn
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {DEMO_ACCOUNTS.map((account) => {
            const isSelected = selectedDemoId === account.id;
            return (
              <Button
                key={account.id}
                htmlType="button"
                variant="outline"
                disabled={loading}
                aria-pressed={isSelected}
                title={`${account.roleLabel}: ${account.username}`}
                onClick={() => handleSelectDemoAccount(account)}
                className={`h-auto! min-h-12! w-full justify-start! rounded-md px-3! py-2! text-left transition-colors [&>span]:w-full [&>span]:min-w-0 ${
                  account.fullWidth ? "sm:col-span-2" : ""
                } ${
                  isSelected
                    ? "border-border-brand! bg-bg-brand-soft! text-text-brand-dark!"
                    : "border-border-standard! bg-bg-card! text-text-main! hover:border-border-brand! hover:bg-brand-50!"
                }`}
              >
                <span className="flex w-full min-w-0 items-center gap-2">
                  <span className="shrink-0 text-(length:--font-size-md) text-brand">
                    {account.icon}
                  </span>
                  <span className="min-w-0 flex-1 text-left">
                    <span
                      className={`block truncate text-(length:--font-size-sm) font-semibold leading-tight ${
                        isSelected ? "text-text-brand-dark" : "text-text-main"
                      }`}
                    >
                      {account.roleLabel}
                    </span>
                    <span className="mt-0.5 block truncate text-(length:--font-size-sm) font-normal leading-tight text-text-secondary">
                      {account.username}
                    </span>
                  </span>
                  {isSelected && (
                    <CheckCircleOutlined
                      aria-hidden="true"
                      className="shrink-0 text-(length:--font-size-md) text-brand"
                    />
                  )}
                </span>
              </Button>
            );
          })}
        </div>

        {selectedDemoAccount && (
          <div
            role="status"
            aria-live="polite"
            className="mt-3 flex items-center justify-between gap-2 rounded-md border border-border-divider bg-bg-card px-3 py-2 text-(length:--font-size-sm)"
          >
            <span className="min-w-0 truncate text-text-secondary">
              Đã điền{" "}
              <strong className="font-semibold text-text-main">
                {selectedDemoAccount.roleLabel}
              </strong>
            </span>
            <span className="shrink-0 font-medium text-text-brand">
              Sẵn sàng đăng nhập
            </span>
          </div>
        )}
      </section>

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
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="username"
            className="mb-2 block text-(length:--font-size-sm) font-semibold text-text-main"
          >
            Tên đăng nhập hoặc Email
          </label>
          <Input
            id="username"
            size="large"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              setSelectedDemoId(null);
            }}
            placeholder="Tên đăng nhập hoặc email"
            prefix={<UserOutlined aria-hidden="true" className="text-text-secondary" />}
            autoComplete="username"
            allowClear
            className="rounded-md h-11! border-border-standard hover:border-brand focus:border-brand focus:shadow-xs"
          />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <label
              htmlFor="password"
              className="text-(length:--font-size-sm) font-semibold text-text-main"
            >
              Mật khẩu
            </label>
            <Button
              htmlType="button"
              variant="link"
              size="sm"
              onClick={() => navigate("/forgot")}
              className="h-auto! min-h-0! p-0! text-(length:--font-size-sm)! font-medium text-brand hover:underline"
            >
              Quên mật khẩu?
            </Button>
          </div>
          <Input.Password
            id="password"
            size="large"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setSelectedDemoId(null);
            }}
            placeholder="••••••••"
            prefix={<LockOutlined aria-hidden="true" className="text-text-secondary" />}
            autoComplete="current-password"
            className="rounded-md h-11! border-border-standard hover:border-brand focus:border-brand focus:shadow-xs"
          />
        </div>

        <div className="flex items-center justify-between pt-1">
          <Checkbox
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
          >
            <span className="text-(length:--font-size-sm) text-text-secondary select-none">
              Ghi nhớ đăng nhập
            </span>
          </Checkbox>
        </div>

        <Button
          htmlType="submit"
          variant="primary"
          size="large"
          loading={loading}
          className="mt-3! h-11! w-full! rounded-md text-(length:--font-size-md) font-semibold"
        >
          {loading ? "Đang xác thực..." : "Đăng nhập hệ thống"}
        </Button>
      </form>
    </div>
  );
};
