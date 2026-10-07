import React, { lazy } from 'react';

export interface RouteSidebarMeta {
  label: string;
  key: string;
  sectionTitle?: string;
  badge?: string | number;
  badgeColor?: string;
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
        label: 'Tổng Quan Hệ Thống',
        sectionTitle: 'QUẢN TRỊ VIÊN (WMSD ADMIN)',
        key: '/owner',
        order: 1,
      },
    },
  },
  {
    path: '/accounts',
    lazyComponent: lazy(() =>
      import('@features/accounts').then((m) => ({ default: m.AccountListPage })),
    ),
    meta: {
      title: 'Quản Lý Tài Khoản',
      requiresAuth: true,
      allowedRoles: ['admin'],
      sidebar: {
        label: 'Quản Lý Tài Khoản',
        badge: '6 NV',
        key: '/accounts',
        order: 2,
      },
    },
  },
  {
    path: '/accounts/create',
    lazyComponent: lazy(() =>
      import('@features/accounts').then((m) => ({ default: m.CreateAccountPage })),
    ),
    meta: {
      title: 'Tạo Tài Khoản Nhân Viên',
      requiresAuth: true,
      allowedRoles: ['admin'],
    },
  },
  {
    path: '/accounts/:id',
    lazyComponent: lazy(() =>
      import('@features/accounts').then((m) => ({ default: m.AccountDetailPage })),
    ),
    meta: {
      title: 'Chi Tiết Tài Khoản',
      requiresAuth: true,
      allowedRoles: ['admin'],
    },
  },
  {
    path: '/accounts/roles',

    lazyComponent: lazy(() =>
      import('@features/accounts').then((m) => ({ default: m.RolePermissionsPage })),
    ),
    meta: {
      title: 'Phân Quyền & Vai Trò',
      requiresAuth: true,
      allowedRoles: ['admin'],
      sidebar: {
        label: 'Phân Quyền & Vai Trò',
        key: '/accounts/roles',
        order: 3,
      },
    },
  },
  {
    path: '/orders',
    lazyComponent: lazy(() =>
      import('@features/orders').then((m) => ({ default: m.OrderPage })),
    ),
    meta: {
      title: 'Đơn Hàng & Giao Nhận',
      requiresAuth: true,
      allowedRoles: ['admin', 'sales', 'manager'],
      sidebar: {
        label: 'Đơn Hàng & Giao Nhận',
        sectionTitle: 'GIÁM SÁT NGHIỆP VỤ',
        badge: '12',
        key: '/orders',
        order: 4,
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
      allowedRoles: ['sales'],
      sidebar: {
        label: 'Kinh Doanh & Bán Hàng',
        sectionTitle: 'PHÂN HỆ BÁN HÀNG',
        key: '/sales',
        order: 5,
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
      allowedRoles: ['warehouse'],
      sidebar: {
        label: 'Kho Vận & Lô Gạch',
        sectionTitle: 'PHÂN HỆ KHO VẬN',
        badge: '3 kho',
        key: '/warehouse',
        order: 6,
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
      allowedRoles: ['accountant'],
      sidebar: {
        label: 'Kế Toán & Công Nợ',
        sectionTitle: 'PHÂN HỆ KẾ TOÁN',
        key: '/accountant',
        order: 7,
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
