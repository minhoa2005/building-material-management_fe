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

  // ==========================================
  // PHÂN HỆ CHỦ CỬA HÀNG (STORE OWNER - WMSD)
  // ==========================================
  {
    path: '/owner',
    lazyComponent: lazy(() =>
      import('@features/owner').then((m) => ({ default: m.OwnerDashboardPage })),
    ),
    meta: {
      title: 'Bảng Điều Hành - Chủ Cửa Hàng',
      requiresAuth: true,
      allowedRoles: ['admin', 'owner'],
      sidebar: {
        label: 'Bảng Điều Hành',
        sectionTitle: 'CHỦ CỬA HÀNG',
        key: '/owner',
        order: 1,
      },
    },
  },
  {
    path: '/products',
    lazyComponent: lazy(() =>
      import('@features/owner').then((m) => ({ default: m.ProductListPage })),
    ),
    meta: {
      title: 'Danh Sách Sản Phẩm',
      requiresAuth: true,
      allowedRoles: ['admin', 'owner', 'warehouse', 'sales', 'accountant'],
      sidebar: {
        label: 'Sản Phẩm & SKU',
        key: '/products',
        order: 2,
      },
    },
  },
  {
    path: '/products/create',
    lazyComponent: lazy(() =>
      import('@features/owner').then((m) => ({ default: m.ProductCreatePage })),
    ),
    meta: {
      title: 'Tạo Sản Phẩm Mới',
      requiresAuth: true,
      allowedRoles: ['admin', 'owner'],
    },
  },
  {
    path: '/products/:id',
    lazyComponent: lazy(() =>
      import('@features/owner').then((m) => ({ default: m.ProductDetailPage })),
    ),
    meta: {
      title: 'Chi Tiết Sản Phẩm',
      requiresAuth: true,
      allowedRoles: ['admin', 'owner', 'warehouse', 'sales', 'accountant'],
    },
  },
  {
    path: '/products/:id/packaging',
    lazyComponent: lazy(() =>
      import('@features/owner').then((m) => ({ default: m.ProductPackagingPage })),
    ),
    meta: {
      title: 'Quy Cách Đóng Gói',
      requiresAuth: true,
      allowedRoles: ['admin', 'owner'],
    },
  },
  {
    path: '/lots',
    lazyComponent: lazy(() =>
      import('@features/owner').then((m) => ({ default: m.LotsListPage })),
    ),
    meta: {
      title: 'Danh Sách Lô Hàng',
      requiresAuth: true,
      allowedRoles: ['admin', 'owner', 'warehouse', 'sales'],
      sidebar: {
        label: 'Lô Hàng Tone/Cỡ',
        key: '/lots',
        order: 3,
      },
    },
  },
  {
    path: '/replenishments',
    lazyComponent: lazy(() =>
      import('@features/owner').then((m) => ({ default: m.ReplenishmentsListPage })),
    ),
    meta: {
      title: 'Yêu Cầu Bổ Sung Hàng',
      requiresAuth: true,
      allowedRoles: ['admin', 'owner', 'accountant', 'warehouse'],
      sidebar: {
        label: 'Duyệt Bổ Sung',
        badge: 'Chờ duyệt',
        key: '/replenishments',
        order: 4,
      },
    },
  },
  {
    path: '/replenishments/:id',
    lazyComponent: lazy(() =>
      import('@features/owner').then((m) => ({ default: m.ReplenishmentDetailPage })),
    ),
    meta: {
      title: 'Chi Tiết Bổ Sung Hàng',
      requiresAuth: true,
      allowedRoles: ['admin', 'owner'],
    },
  },
  {
    path: '/supplier-returns',
    lazyComponent: lazy(() =>
      import('@features/owner').then((m) => ({ default: m.SupplierReturnsPage })),
    ),
    meta: {
      title: 'Trả Hàng NCC',
      requiresAuth: true,
      allowedRoles: ['admin', 'owner', 'accountant'],
      sidebar: {
        label: 'Duyệt Trả NCC',
        key: '/supplier-returns',
        order: 5,
      },
    },
  },
  {
    path: '/transfers',
    lazyComponent: lazy(() =>
      import('@features/owner').then((m) => ({ default: m.TransfersListPage })),
    ),
    meta: {
      title: 'Chuyển Kho & Chênh Lệch',
      requiresAuth: true,
      allowedRoles: ['admin', 'owner', 'warehouse'],
      sidebar: {
        label: 'Chuyển Kho',
        key: '/transfers',
        order: 6,
      },
    },
  },
  {
    path: '/stocktakes',
    lazyComponent: lazy(() =>
      import('@features/owner').then((m) => ({ default: m.StocktakesPage })),
    ),
    meta: {
      title: 'Đợt Kiểm Kê Kho',
      requiresAuth: true,
      allowedRoles: ['admin', 'owner', 'warehouse'],
      sidebar: {
        label: 'Kiểm Kê Kho',
        key: '/stocktakes',
        order: 7,
      },
    },
  },
  {
    path: '/adjustments',
    lazyComponent: lazy(() =>
      import('@features/owner').then((m) => ({ default: m.AdjustmentsListPage })),
    ),
    meta: {
      title: 'Điều Chỉnh Tồn Kho',
      requiresAuth: true,
      allowedRoles: ['admin', 'owner', 'warehouse'],
      sidebar: {
        label: 'Duyệt Điều Chỉnh',
        key: '/adjustments',
        order: 8,
      },
    },
  },
  {
    path: '/adjustments/:id',
    lazyComponent: lazy(() =>
      import('@features/owner').then((m) => ({ default: m.AdjustmentDetailPage })),
    ),
    meta: {
      title: 'Chi Tiết Điều Chỉnh',
      requiresAuth: true,
      allowedRoles: ['admin', 'owner'],
    },
  },
  {
    path: '/warehouses',
    lazyComponent: lazy(() =>
      import('@features/owner').then((m) => ({ default: m.WarehousesPage })),
    ),
    meta: {
      title: 'Kho & Vị Trí Lưu Trữ',
      requiresAuth: true,
      allowedRoles: ['admin', 'owner', 'warehouse'],
      sidebar: {
        label: 'Kho & Vị Trí Kệ',
        key: '/warehouses',
        order: 9,
      },
    },
  },
  {
    path: '/suppliers',
    lazyComponent: lazy(() =>
      import('@features/owner').then((m) => ({ default: m.SuppliersListPage })),
    ),
    meta: {
      title: 'Danh Sách Nhà Cung Cấp',
      requiresAuth: true,
      allowedRoles: ['admin', 'owner', 'accountant'],
      sidebar: {
        label: 'Nhà Cung Cấp',
        key: '/suppliers',
        order: 10,
      },
    },
  },
  {
    path: '/reports/stock-balance',
    lazyComponent: lazy(() =>
      import('@features/owner').then((m) => ({ default: m.ReportsPage })),
    ),
    meta: {
      title: 'Báo Cáo Nhập Xuất Tồn',
      requiresAuth: true,
      allowedRoles: ['admin', 'owner'],
      sidebar: {
        label: 'Báo Cáo Phân Tích',
        key: '/reports/stock-balance',
        order: 11,
      },
    },
  },
  {
    path: '/reports/transfer',
    lazyComponent: lazy(() =>
      import('@features/owner').then((m) => ({ default: m.ReportsPage })),
    ),
    meta: {
      title: 'Báo Cáo Chuyển Kho',
      requiresAuth: true,
      allowedRoles: ['admin', 'owner'],
    },
  },
  {
    path: '/settings/sales-policy',
    lazyComponent: lazy(() =>
      import('@features/owner').then((m) => ({ default: m.SalesPolicyPage })),
    ),
    meta: {
      title: 'Chính Sách Bán Hàng & Ngưỡng Kho',
      requiresAuth: true,
      allowedRoles: ['admin', 'owner'],
      sidebar: {
        label: 'Chính Sách Bán Hàng',
        key: '/settings/sales-policy',
        order: 12,
      },
    },
  },

  // ==========================================
  // QUẢN TRỊ TÀI KHOẢN & NGHIỆP VỤ KHÁC
  // ==========================================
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
        sectionTitle: 'HỆ THỐNG & TÀI KHOẢN',
        badge: '6 NV',
        key: '/accounts',
        order: 20,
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
        order: 21,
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
      allowedRoles: ['admin', 'sales', 'owner'],
      sidebar: {
        label: 'Đơn Hàng & Giao Nhận',
        sectionTitle: 'GIÁM SÁT NGHIỆP VỤ',
        badge: '12',
        key: '/orders',
        order: 30,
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
        order: 31,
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
        order: 32,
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
        order: 33,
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
