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
    redirect: '/login',
  },
  {
    path: '/owner',
    lazyComponent: lazy(() =>
      import('@features/owner').then((m) => ({ default: m.OwnerDashboard })),
    ),
    meta: {
      title: 'Bảng Điều Hành - Chủ Cửa Hàng',
      requiresAuth: true,
      allowedRoles: ['admin', 'manager'],
      sidebar: {
        label: 'Tổng Quan Chủ Cửa Hàng',
        key: '/owner',
        order: 1,
      },
    },
  },
  {
    path: '/orders',
    lazyComponent: lazy(() =>
      import('@features/orders').then((m) => ({ default: m.OrderPage })),
    ),
    meta: {
      title: 'Orders',
      requiresAuth: true,
      allowedRoles: ['admin', 'manager', 'operator', 'sales'],
      sidebar: {
        label: 'Đơn Hàng & Giao Nhận',
        key: '/orders',
        order: 2,
      },
    },
  },
  {
    path: '/sales',
    lazyComponent: lazy(() =>
      import('@features/roles').then((m) => ({ default: m.SalesPage })),
    ),
    meta: {
      title: 'Kinh Doanh - Bán Hàng',
      requiresAuth: true,
      allowedRoles: ['admin', 'sales'],
      sidebar: {
        label: 'Kinh Doanh & Bán Hàng',
        key: '/sales',
        order: 3,
      },
    },
  },
  {
    path: '/warehouse',
    lazyComponent: lazy(() =>
      import('@features/roles').then((m) => ({ default: m.WarehousePage })),
    ),
    meta: {
      title: 'Kho Vận & Điều Phối',
      requiresAuth: true,
      allowedRoles: ['admin', 'warehouse'],
      sidebar: {
        label: 'Kho Vận & Lô Gạch',
        key: '/warehouse',
        order: 4,
      },
    },
  },
  {
    path: '/accountant',
    lazyComponent: lazy(() =>
      import('@features/roles').then((m) => ({ default: m.AccountantPage })),
    ),
    meta: {
      title: 'Kế Toán & Công Nợ',
      requiresAuth: true,
      allowedRoles: ['admin', 'accountant'],
      sidebar: {
        label: 'Kế Toán & Công Nợ',
        key: '/accountant',
        order: 5,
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
