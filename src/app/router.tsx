import React, { Suspense } from 'react';
import {
  createBrowserRouter,
  Navigate,
  type RouteObject,
} from 'react-router-dom';
import { Spin } from 'antd';
import { MainLayout } from './MainLayout';
import { routesConfig, type AppRouteItem } from './routes.config';

// Mock user context for role-based access demo
const CURRENT_USER = {
  isAuthenticated: true,
  role: 'admin',
};

function wrapWithProtection(
  element: React.ReactNode,
  requiresAuth?: boolean,
  allowedRoles?: string[],
): React.ReactNode {
  if (requiresAuth && !CURRENT_USER.isAuthenticated) {
    return <Navigate to="/forbidden" replace />;
  }

  if (
    allowedRoles &&
    allowedRoles.length > 0 &&
    !allowedRoles.includes(CURRENT_USER.role)
  ) {
    return <Navigate to="/forbidden" replace />;
  }

  return element;
}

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
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Spin size="large" />
        </div>
      }
    >
      <LazyComponent />
    </Suspense>
  ) : null;

  return {
    path: item.path === '/' ? '' : item.path,
    element: wrapWithProtection(
      content,
      item.meta?.requiresAuth,
      item.meta?.allowedRoles,
    ),
  };
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <MainLayout />,
    children: routesConfig.map(transformRouteItem),
  },
]);
