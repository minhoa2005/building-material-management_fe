import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AccountBookOutlined,
  AppstoreOutlined,
  ArrowRightOutlined,
  CheckCircleOutlined,
  CrownOutlined,
  InfoCircleOutlined,
  InboxOutlined,
  LockOutlined,
  ShopOutlined,
  ShoppingOutlined,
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
  icon: React.ReactNode;
  desc: string;
}

export const ROLE_ROUTE_MAP = roleLandingFirstOrder;
export const getTargetRouteByRole = getFirstSidebarRouteForRole;

export const DEMO_ROLES: DemoRolePreset[] = [
  {
    id: "admin",
    roleName: "Quản trị viên",
    roleTitle: "Quản trị hệ thống",
    email: "admin@ceratile.vn",
    password: "Admin@123",
    icon: <CrownOutlined className="text-brand" />,
    desc: "Quản lý tài khoản nhân viên, vai trò và quyền; không tham gia nghiệp vụ kho",
  },
  {
    id: "owner",
    roleName: "Chủ cửa hàng",
    roleTitle: "Ban điều hành",
    email: "owner@ceratile.vn",
    password: "Owner@123",
    icon: <ShopOutlined className="text-brand" />,
    desc: "Cấu hình sản phẩm & lô, phê duyệt bổ sung / chuyển kho / điều chỉnh tồn / trả hàng NCC, xem báo cáo",
  },
  {
    id: "sales",
    roleName: "Nhân viên Bán hàng",
    roleTitle: "Kinh doanh",
    email: "sales@ceratile.vn",
    password: "Sales@123",
    icon: <ShoppingOutlined className="text-brand" />,
    desc: "Tạo đơn bán, báo giá, quản lý tiền cọc và theo dõi công nợ khách",
  },
  {
    id: "warehouse",
    roleName: "Thủ kho & Điều phối",
    roleTitle: "Kho vận",
    email: "warehouse@ceratile.vn",
    password: "Kho@12345678",
    icon: <InboxOutlined className="text-brand" />,
    desc: "Nhập - kiểm - cất hàng, chuyển vị trí / chuyển kho, kiểm kê, soạn hàng xuất kho",
  },
  {
    id: "accountant",
    roleName: "Kế toán công nợ",
    roleTitle: "Kế toán",
    email: "accountant@ceratile.vn",
    password: "KeToan@123",
    icon: <AccountBookOutlined className="text-brand" />,
    desc: "Nhà cung cấp, yêu cầu bổ sung, đơn mua hàng, công nợ nhập và trả hàng NCC",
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
  const [username, setUsername] = useState("admin@ceratile.vn");
  const [password, setPassword] = useState("Admin@123");
  const [rememberMe, setRememberMe] = useState(true);
  const [selectedRole, setSelectedRole] = useState<string>("admin");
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

  const handleSelectRole = (role: DemoRolePreset) => {
    setSelectedRole(role.id);
    setUsername(role.email);
    setPassword(role.password);
    setErrorMessage(null);
  };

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
      {/* Brand Header with Ceramic Tile Motif */}
      <div className="mb-6 flex flex-col items-center text-center">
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

      {/* Role Switcher Demo Cards */}
      <div className="mb-6 rounded-xl border border-border-divider bg-bg-app/70 p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold text-text-secondary">
            Chọn nhanh vai trò mẫu (Demo):
          </span>
          <span className="text-[11px] text-text-muted">
            Nhấn để điền tự động
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {DEMO_ROLES.map((role) => {
            const isSelected = selectedRole === role.id;
            return (
              <Button
                key={role.id}
                variant="ghost"
                onClick={() => handleSelectRole(role)}
                className={`h-auto! flex! items-center! justify-start! gap-2! rounded-lg! border p-2! text-left transition-all last:col-span-2 ${
                  isSelected
                    ? "border-brand! bg-brand-light/60! shadow-xs"
                    : "border-border-divider! bg-bg-card! hover:border-brand-hover/60! hover:bg-bg-app!"
                }`}
              >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-bg-app text-sm">
                  {role.icon}
                </div>
                <div className="min-w-0 flex-1 text-left">
                  <div className="truncate text-xs font-semibold text-text-main">
                    {role.roleTitle}
                  </div>
                  <div className="truncate text-[10px] text-text-muted">
                    {role.roleName}
                  </div>
                </div>
                {isSelected && (
                  <CheckCircleOutlined className="shrink-0 text-xs text-brand" />
                )}
              </Button>
            );
          })}
        </div>

        {/* Selected Role Capabilities Summary */}
        <div className="mt-2.5 flex items-center gap-1.5 rounded-md bg-white/80 px-2.5 py-1.5 text-[11px] text-text-secondary border border-border-divider/70">
          <InfoCircleOutlined className="shrink-0 text-brand" />
          <span className="truncate">
            {DEMO_ROLES.find((r) => r.id === selectedRole)?.desc}
          </span>
        </div>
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
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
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
            placeholder="admin@ceratile.vn"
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
            placeholder="••••••••"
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
          Hệ thống bảo mật kết nối nội bộ &bull; Kiểm soát truy cập phân quyền
          chặt chẽ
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
                Hoặc liên hệ Hotline hỗ trợ kỹ thuật: <strong>1900 6868</strong>
                .
              </li>
              <li>
                Bạn có thể sử dụng các tài khoản <strong>Demo</strong> bên trên
                để thử nghiệm tính năng ngay lập tức.
              </li>
            </ul>
          </div>
        </div>
      </Dialog>
    </div>
  );
};
