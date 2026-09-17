import React, { lazy } from 'react';

export interface RouteSidebarMeta {
  label: string;
  key: string;
  icon?: string;
  order?: number;
}

export interface RouteMeta {
  title: string;
  isPublic?: boolean;
  requiresAuth?: boolean;
  allowedRoles?: string[];
  sidebar?: RouteSidebarMeta;
}

export interface AppRouteItem {
  path: string;
  lazyComponent?: React.LazyExoticComponent<React.ComponentType<object>>;
  redirect?: string;
  meta?: RouteMeta;
  children?: AppRouteItem[];
}

export const routesConfig: AppRouteItem[] = [
  {
    path: '/',
    redirect: '/orders',
  },
  {
    path: '/orders',
    lazyComponent: lazy(() =>
      import('@features/orders').then((m) => ({ default: m.OrderPage })),
    ),
    meta: {
      title: 'Orders',
      requiresAuth: true,
      allowedRoles: ['admin', 'manager', 'operator'],
      sidebar: {
        label: 'Orders',
        key: '/orders',
        order: 1,
      },
    },
  },
  {
    path: '/forbidden',
    lazyComponent: lazy(() => import('./pages/ForbiddenPage')),
    meta: {
      title: '403 - Forbidden',
      isPublic: true,
    },
  },
  {
    path: '*',
    lazyComponent: lazy(() => import('./pages/NotFoundPage')),
    meta: {
      title: '404 - Not Found',
      isPublic: true,
    },
  },
];
