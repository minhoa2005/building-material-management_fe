import React, { Suspense, lazy } from 'react';
import {
  createBrowserRouter,
  Navigate,
  type RouteObject,
} from 'react-router-dom';
import { Loader } from '@shared/components/Loader';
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

  let userRole = 'admin';
  try {
    const saved = localStorage.getItem('tile_erp_user');
    if (saved) {
      userRole = (JSON.parse(saved) as { role?: string }).role || userRole;
    }
  } catch {
    // Ignore
  }

  if (
    allowedRoles &&
    allowedRoles.length > 0 &&
    !allowedRoles.includes(userRole)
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
      <LazyComponent />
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

export const router = createBrowserRouter([
  {
    element: <AuthLayout />,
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
    children: routesConfig.map(transformRouteItem),
  },
]);
