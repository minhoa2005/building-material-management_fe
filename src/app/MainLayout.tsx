import { Suspense, useEffect, useMemo, useState, type FC, type ReactNode } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import {
  AlertOutlined,
  AppstoreOutlined,
  ControlOutlined,
  AuditOutlined,
  BarChartOutlined,
  BarcodeOutlined,
  CalendarOutlined,
  CheckSquareOutlined,
  DashboardOutlined,
  DatabaseOutlined,
  DragOutlined,
  HistoryOutlined,
  ImportOutlined,
  InboxOutlined,
  RollbackOutlined,
  SafetyCertificateOutlined,
  ScheduleOutlined,
  SettingOutlined,
  ShopOutlined,
  ShoppingOutlined,
  SlidersOutlined,
  SwapOutlined,
  TeamOutlined,
  UserAddOutlined,
  WarningOutlined,
  AccountBookOutlined,
} from '@ant-design/icons';
import { Button, Loader, PageSkeleton } from '@shared/ui';
import { usePendingReconciliationCount } from '@features/stocktakes';
import { NotificationBell } from '@features/notifications/NotificationBell';
import { GlobalSearch } from '@features/search/GlobalSearch';
import { clearSession } from '@shared/lib/authSession';
import { clearAccessToken } from '@shared/lib/authToken';
import { authApi } from '@features/auth/authApi';
import { baseApi } from '@shared/lib';
import { useAuthenticatedUser } from '@shared/hooks/useCurrentRole';
import { useAppDispatch } from './store';
import { AppHeader } from './AppHeader';
import { AppSidebar, type MenuGroup } from './AppSidebar';
import { getAccessibleSidebarRoutes, roleLandingFirstOrder } from './routes.config';
import { groupRoleNavigation } from './roleNavigation';

const DESKTOP_SIDEBAR_QUERY = '(min-width: 1024px)';

export interface MainLayoutProps {
  groups?: MenuGroup[];
  userName?: string;
  onLogout?: () => void;
  notificationsSlot?: ReactNode;
  title?: string;
}

export const rolePrimarySection: Record<string, string> = {
  admin: 'Quản trị hệ thống',
  owner: 'CHỦ CỬA HÀNG & ĐIỀU HÀNH',
  warehouse: 'PHÂN HỆ KHO VẬN',
  sales: 'KHO & HÀNG HÓA',
  accountant: 'PHÂN HỆ KẾ TOÁN',
};

export const MainLayout: FC<MainLayoutProps> = ({
  groups: propGroups,
  userName: defaultUserName = '',
  onLogout,
  notificationsSlot,
  title,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(() => window.matchMedia(DESKTOP_SIDEBAR_QUERY).matches);
  const [mobile, setMobile] = useState(!sidebarOpen);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  // Stocktake slips waiting for this user's reconciliation decision (0 unless the user may approve).
  const pendingPlans = usePendingReconciliationCount();
  useEffect(() => {
    const breakpoint = window.matchMedia(DESKTOP_SIDEBAR_QUERY);
    const onChange = (event: MediaQueryListEvent) => { setSidebarOpen(event.matches); setMobile(!event.matches); };
    breakpoint.addEventListener('change', onChange);
    return () => breakpoint.removeEventListener('change', onChange);
  }, []);
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  const savedUser = useAuthenticatedUser();
  const currentUserName = savedUser?.name || defaultUserName;
  const currentUserRole = savedUser?.role ?? '';

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    // Invalidate pending responses before they can restore the old session.
    clearSession();
    clearAccessToken();
    try {
      await dispatch(authApi.endpoints.logout.initiate()).unwrap();
    } catch {
      // End the local session even if the server is unreachable.
    } finally {
      dispatch(baseApi.util.resetApiState());
      navigate('/login', { replace: true });
      onLogout?.();
      setIsLoggingOut(false);
    }
  };

  const defaultGroups: MenuGroup[] = useMemo(() => {
    const getIcon = (path: string) => {
      switch (path) {
        case '/owner':
          return <DashboardOutlined />;
        case '/products':
          return <AppstoreOutlined />;
        case '/lots':
          return <BarcodeOutlined />;
        case '/replenishments':
          return <CheckSquareOutlined />;
        case '/supplier-returns':
          return <RollbackOutlined />;
        case '/warehouses':
          return <InboxOutlined />;
        case '/transfers':
          return <SwapOutlined />;
        case '/stocktake-plans':
          return <CalendarOutlined />;
        case '/stocktakes':
          return <AuditOutlined />;
        case '/adjustments':
          return <SlidersOutlined />;
        case '/suppliers':
          return <ShopOutlined />;
        case '/reports/stock-balance':
        case '/reports/transfer':
        case '/reports/inventory-by-lot-location':
        case '/reports/stocktake-adjustment':
        case '/reports/purchase-receipt':
          return <BarChartOutlined />;
        case '/inventory':
          return <DatabaseOutlined />;
        case '/inventory/movements':
          return <HistoryOutlined />;
        case '/purchase-orders':
          return <ShoppingOutlined />;
        case '/return-inspections':
        case '/inspections':
          return <AuditOutlined />;
        case '/receipts':
          return <ImportOutlined />;
        case '/custody-receipts':
          return <SafetyCertificateOutlined />;
        case '/defective-goods':
          return <WarningOutlined />;
        case '/location-moves':
          return <DragOutlined />;
        case '/inventory/stock-alerts':
          return <AlertOutlined />;
        case '/system/settings':
          return <ControlOutlined />;
        case '/settings/uoms':
        case '/settings/opening-stocks':
          return <SettingOutlined />;
        case '/accounts':
          return <TeamOutlined />;
        case '/accounts/create':
          return <UserAddOutlined />;
        case '/accountant':
          return <AccountBookOutlined />;
        case '/warehouse':
          return <InboxOutlined />;
        case '/delivery-calendar':
          return <ScheduleOutlined />;
        default:
          return <DashboardOutlined />;
      }
    };

    const landingPath = roleLandingFirstOrder[currentUserRole];
    const filtered = getAccessibleSidebarRoutes(currentUserRole, savedUser?.permissions ?? [])
      .sort((a, b) => {
        if (a.path === landingPath) return -1;
        if (b.path === landingPath) return 1;
        return (a.meta?.sidebar?.order ?? 0) - (b.meta?.sidebar?.order ?? 0);
      });

    const entries = filtered.map((route, idx) => {
      let sectionTitle = route.meta?.sidebar?.sectionTitle;
      if (idx === 0) {
        sectionTitle = rolePrimarySection[currentUserRole] || sectionTitle;
      }

      return {
        key: route.meta?.sidebar?.key || route.path,
        // One label per screen for every role (25/11/2026): the same page no longer has role-specific names.
        label: route.meta?.sidebar?.label || route.meta?.title || route.path,
        sectionTitle,
        // Only live counts are shown as badges; static badge text was removed (it showed a fixed "12" on Đơn bán).
        badge: route.path === '/stocktakes' && pendingPlans > 0 ? pendingPlans : undefined,
        badgeColor: route.meta?.sidebar?.badgeColor,
        icon: getIcon(route.path),
        path: route.path,
      };
    });
    return groupRoleNavigation(entries, currentUserRole);
  }, [currentUserRole, savedUser, pendingPlans]);

  const groups = propGroups ?? defaultGroups;

  return (
    <div
      className="app-shell flex h-dvh flex-col overflow-hidden bg-bg-app text-text-main"
      onKeyDown={event => {
        if (mobile && sidebarOpen && event.key === 'Escape' && !event.defaultPrevented) {
          setSidebarOpen(false);
          document.querySelector<HTMLElement>('[aria-controls="app-navigation"]')?.focus();
        }
      }}
    >
      <a className="skip-navigation" href="#main-content-area">Đến nội dung chính</a>
      <AppHeader
        onToggleMenu={() => setSidebarOpen((prev) => !prev)}
        isMenuOpen={sidebarOpen}
        notificationsSlot={notificationsSlot ?? <NotificationBell />}
        searchSlot={<GlobalSearch />}
        title={title}
      />
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {sidebarOpen && mobile && <Button type="text" aria-label="Đóng menu" className="absolute inset-0 z-10 !h-full !w-full !border-0 bg-bg-app/80" onClick={() => setSidebarOpen(false)} />}
        <div
          className="absolute inset-y-0 left-0 z-20 lg:static"
          inert={!sidebarOpen}
          aria-hidden={!sidebarOpen}
          onClick={event => {
            if (mobile && event.target instanceof Element && event.target.closest('a')) setSidebarOpen(false);
          }}
        >
          <AppSidebar
            groups={groups}
            isOpen={sidebarOpen}
            userName={currentUserName}
            onLogout={handleLogout}
            isLoggingOut={isLoggingOut}
          />
        </div>
        <main
          inert={mobile && sidebarOpen}
          className="relative flex min-w-0 w-full flex-1 flex-col overflow-y-auto overflow-x-hidden bg-bg-app"
          id="main-content-area" tabIndex={-1}
        >
          {isLoggingOut ? <Loader /> : (
            <Suspense fallback={<PageSkeleton />}>
              <Outlet />
            </Suspense>
          )}
        </main>
      </div>
    </div>
  );
};

export default MainLayout;
