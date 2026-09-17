import { Suspense, useMemo, useState, type FC, type ReactNode } from 'react';
import { Outlet } from 'react-router-dom';
import { ShoppingCartOutlined } from '@ant-design/icons';
import { Loader } from '@shared/components/Loader';
import { AppHeader } from './AppHeader';
import { AppSidebar, type MenuGroup } from './AppSidebar';
import { routesConfig } from './routes.config';

export interface MainLayoutProps {
  groups?: MenuGroup[];
  userName?: string;
  userEmail?: string;
  onLogout?: () => void;
  notificationsSlot?: ReactNode;
  title?: string;
}

export const MainLayout: FC<MainLayoutProps> = ({
  groups: propGroups,
  userName = 'Quản trị viên',
  userEmail = 'admin@example.com',
  onLogout = () => {},
  notificationsSlot,
  title,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const defaultGroups: MenuGroup[] = useMemo(
    () =>
      routesConfig
        .filter((route) => route.meta?.sidebar)
        .sort((a, b) => (a.meta?.sidebar?.order ?? 0) - (b.meta?.sidebar?.order ?? 0))
        .map((route) => ({
          key: route.meta?.sidebar?.key || route.path,
          label: route.meta?.sidebar?.label || route.meta?.title || route.path,
          icon: <ShoppingCartOutlined />,
          path: route.path,
        })),
    [],
  );

  const groups = propGroups ?? defaultGroups;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-bg-app text-text-main">
      <AppHeader
        onToggleMenu={() => setSidebarOpen((prev) => !prev)}
        isMenuOpen={sidebarOpen}
        notificationsSlot={notificationsSlot}
        title={title}
      />
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <AppSidebar
          groups={groups}
          isOpen={sidebarOpen}
          userName={userName}
          userEmail={userEmail}
          onLogout={onLogout}
        />
        <main
          className="relative flex w-full flex-1 flex-col overflow-y-auto overflow-x-auto bg-bg-app"
          id="main-content-area"
        >
          <Suspense fallback={<Loader />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
};

export default MainLayout;
