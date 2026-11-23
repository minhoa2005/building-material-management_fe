import { getCurrentUser } from '@shared/hooks/useCurrentRole';
import React, { Profiler, Suspense, lazy } from 'react';
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  useLocation,
  useNavigationType,
  useRouteError,
  type RouteObject,
} from 'react-router-dom';
import { Button, Loader } from '@shared/ui';
import { getAccessToken } from '@shared/lib/authToken';
import { getSessionRole } from '@shared/lib/authSession';
import { useSessionPermissions } from '@shared/hooks';
import { AuthLayout } from './AuthLayout';
import { MainLayout } from './MainLayout';
import { canAccessAppRoute, getFirstSidebarRouteForRole, routesConfig, type AppRouteItem, type RouteMeta } from './routes.config';

const ForgotPasswordPage = lazy(() =>
  import('@features/auth').then((m) => ({ default: m.ForgotPasswordPage })),
);
const LoginPage = lazy(() =>
  import('@features/auth').then((m) => ({ default: m.LoginPage })),
);

type NavigationOrigin = 'initial' | 'history' | 'application';
const NavigationOriginContext = React.createContext<NavigationOrigin>('initial');

const NavigationOriginProvider: React.FC = () => {
  const location = useLocation();
  const action = useNavigationType();
  const [visit, setVisit] = React.useState<{ key: string; origin: NavigationOrigin }>(
    () => ({ key: location.key, origin: 'initial' }),
  );
  if (visit.key !== location.key) {
    setVisit({ key: location.key, origin: action === 'POP' ? 'history' : 'application' });
  }
  return <NavigationOriginContext.Provider value={visit.origin}><Outlet /></NavigationOriginContext.Provider>;
};

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiresAuth?: boolean;
  path: string;
  meta?: RouteMeta;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requiresAuth,
  path,
  meta,
}) => {
  const origin = React.useContext(NavigationOriginContext);
  const isAuth = Boolean(getAccessToken());
  const permissions = useSessionPermissions();

  if (requiresAuth && !isAuth) {
    return <Navigate to="/login" replace />;
  }

  const role = getSessionRole();
  if (requiresAuth && !role) return <Navigate to="/login" replace />;
  const grants = [...permissions, ...(getCurrentUser()?.permissions ?? [])];
  if (!canAccessAppRoute(path, meta, role ?? undefined, grants)) {
    const target = origin === 'history' && role
      ? getFirstSidebarRouteForRole(role, [role], grants)
      : '/forbidden';
    return <Navigate to={target} replace />;
  }

  return <>{children}</>;
};

const RootRedirect: React.FC = () => <Navigate to="/login" replace />;

function transformRouteItem(item: AppRouteItem): RouteObject {
  if (item.path === '/') {
    return {
      path: '',
      index: true,
      element: <RootRedirect />,
    };
  }

  if (item.redirect) {
    return {
      path: item.path,
      element: <Navigate to={item.redirect} replace />,
    };
  }

  const LazyComponent = item.lazyComponent;
  const content = LazyComponent ? (
    <Suspense fallback={<Loader />}>
      <Profiler id={item.path} onRender={(id, phase, duration) => console.log('[render]', id, phase, duration.toFixed(1))}>
        <LazyComponent />
      </Profiler>
    </Suspense>
  ) : null;

  return {
    path: item.path === '/' ? '' : item.path,
    element: (
      <ProtectedRoute
        path={item.path}
        requiresAuth={item.meta?.requiresAuth}
        meta={item.meta}
      >
        {content}
      </ProtectedRoute>
    ),
  };
}

const RouteErrorFallback: React.FC = () => {
  const error = useRouteError() as Error | undefined;
  return (
    <div className="min-h-screen flex items-center justify-center bg-bg-app p-6">
      <div className="max-w-md w-full bg-white rounded-xl shadow-lg border border-border-divider p-8 text-center">
        <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-red-50 flex items-center justify-center text-status-error font-bold text-xl">
          !
        </div>
        <h2 className="text-xl font-bold text-text-main mb-2">Đã có lỗi xảy ra</h2>
        <p className="text-sm text-text-muted mb-6">
          {error?.message || 'Có sự cố khi tải trang, vui lòng thử lại hoặc tải lại trình duyệt.'}
        </p>
        <div className="flex justify-center gap-3">
          <Button variant="primary" onClick={() => window.location.reload()}>
            Tải lại trang
          </Button>
          <Button variant="outline" onClick={() => (window.location.href = '/owner')}>
            Về trang chủ
          </Button>
        </div>
      </div>
    </div>
  );
};

export const appRoutes: RouteObject[] = [{
  element: <NavigationOriginProvider />,
  children: [
  {
    element: <AuthLayout />,
    errorElement: <RouteErrorFallback />,
    children: [
      {
        path: '/login',
        element: (
          <Suspense fallback={<Loader />}>
            <LoginPage />
          </Suspense>
        ),
      },
      {
        path: '/forgot',
        element: (
          <Suspense fallback={<Loader />}>
            <ForgotPasswordPage />
          </Suspense>
        ),
      },
    ],
  },
  {
    path: '/',
    element: <MainLayout />,
    errorElement: <RouteErrorFallback />,
    children: routesConfig.map(transformRouteItem),
  },
  ],
}];

export const router = createBrowserRouter(appRoutes);
