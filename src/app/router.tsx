import React, { Profiler, Suspense, lazy } from 'react';
import {
  createBrowserRouter,
  Navigate,
  useRouteError,
  type RouteObject,
} from 'react-router-dom';
import { Button, Loader } from '@shared/ui';
import { getAccessToken } from '@shared/lib/authToken';
import { AuthLayout } from './AuthLayout';
import { MainLayout } from './MainLayout';
import { routesConfig, type AppRouteItem } from './routes.config';

const LoginPage = lazy(() =>
  import('@features/auth').then((m) => ({ default: m.LoginPage })),
);

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiresAuth?: boolean;
  allowedRoles?: string[];
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requiresAuth,
  allowedRoles,
}) => {
  const isAuth = Boolean(getAccessToken());

  if (requiresAuth && !isAuth) {
    return <Navigate to="/login" replace />;
  }

  let userRoles: string[] = ['admin'];
  try {
    const saved = localStorage.getItem('tile_erp_user');
    if (saved) {
      const parsed = JSON.parse(saved) as { role?: string; roles?: string[] };
      userRoles = parsed.roles && parsed.roles.length > 0 ? parsed.roles : [parsed.role || 'admin'];
    }
  } catch {
    // Ignore
  }

  if (
    allowedRoles &&
    allowedRoles.length > 0 &&
    !allowedRoles.some((r) => userRoles.includes(r.toLowerCase()))
  ) {
    return <Navigate to="/forbidden" replace />;
  }

  return <>{children}</>;
};

function transformRouteItem(item: AppRouteItem): RouteObject {
  if (item.redirect) {
    return {
      path: item.path === '/' ? '' : item.path,
      index: item.path === '/',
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
        requiresAuth={item.meta?.requiresAuth}
        allowedRoles={item.meta?.allowedRoles}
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

export const router = createBrowserRouter([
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
    ],
  },
  {
    path: '/',
    element: <MainLayout />,
    errorElement: <RouteErrorFallback />,
    children: routesConfig.map(transformRouteItem),
  },
]);
