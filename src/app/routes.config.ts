import { warehouseTransfersVisible, isReceiptCreateKindVisible, isSalesRouteVisible } from '@config/salesVisibility';
import { hasRoutePermissions, isKnownRole, parseInternalHref } from './routeAccess';
import { matchRoutes } from 'react-router-dom';
import { getCurrentUser } from '@shared/hooks/useCurrentRole';
import React, { lazy } from 'react';
import { receiptReadPermissions, receiptCreatePermission, canCreateReceiptKind, canReadReceiptKind } from '@features/receipts/api/receiptPermissions';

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
  requiredPermission?: string;
  anyPermissions?: readonly string[];
  anyPermissionGroups?: readonly (readonly string[])[];
  sidebar?: RouteSidebarMeta;
}

export interface AppRouteItem {
  path: string;
  lazyComponent?: React.LazyExoticComponent<React.ComponentType<object>>;
  redirect?: string;
  meta?: RouteMeta;
  children?: AppRouteItem[];
}

export function canAccessAppRoute(
  path: string,
  meta: RouteMeta | undefined,
  role: string | undefined,
  permissions: readonly string[],
) {
  if (!meta || !isSalesRouteVisible(path)) return false;
  if (meta.isPublic) return true;
  return isKnownRole(role)
    && (!meta.allowedRoles || meta.allowedRoles.includes(role))
    && hasRoutePermissions(meta, permissions);
}

export function accessibleAppHref(href: string, role: string | undefined, permissions: readonly string[]): string | undefined {
  const url = parseInternalHref(href);
  if (!url || !isKnownRole(role)) return undefined;
  const pathname = url.pathname
    .replace(/^\/customer-requests(?=\/|$)/i, '/orders');
  const route = matchRoutes(routesConfig, pathname)?.at(-1)?.route;
  if (!route || route.path === '*' || route.path === '/') return undefined;

  if (route.redirect && !accessibleAppHref(route.redirect, role, permissions)) return undefined;
  if (!route.redirect && !canAccessAppRoute(route.path, route.meta, role, permissions)) return undefined;

  const kind = url.searchParams.get('kind');
  if (kind !== null) {
    if (route.path === '/receipts/create' && !canCreateReceiptKind(kind, permissions)) return undefined;
    if ((route.path === '/receipts' || route.path === '/receipts/:id') && !canReadReceiptKind(kind, permissions)) return undefined;
  }
  if (route.path === '/goods-issues/create') {
    const reason = url.searchParams.get('reason');
    if (reason && reason !== 'OTHER'
      && (reason !== 'SUPPLIER_RETURN' || !permissions.includes('supplier_return:dispatch')
        || !permissions.includes('supplier_return:read'))) return undefined;
    if (kind === 'TRANSFER' || url.searchParams.has('salesOrderId')) return undefined;
  }
  if (route.path === '/goods-issues/:id' && !warehouseTransfersVisible
    && (kind === 'TRANSFER' || /^\/goods-issues\/PX(?:Đ|%C4%90)C-/i.test(pathname))) return undefined;
  return pathname + url.search + url.hash;
}

export const roleLandingFirstOrder: Record<string, string> = {
  admin: '/accounts',
  owner: '/owner',
  warehouse: '/warehouse',
  sales: '/orders',
  accountant: '/accountant',
};

/**
 * Trả về đường dẫn của trang đầu tiên xuất hiện trong sidebar theo đúng quyền (role) của người dùng.
 */
export function getFirstSidebarRouteForRole(
  role?: string,
  roles?: string[],
  permissions?: readonly string[],
): string {
  const primaryRole = (role ?? (roles?.length === 1 ? roles[0] : '')).trim().toLowerCase();
  if (!isKnownRole(primaryRole)) return '/login';
  const grants = permissions ?? getCurrentUser()?.permissions ?? [];
  const preferred = roleLandingFirstOrder[primaryRole];
  const routes = getAccessibleSidebarRoutes(primaryRole, grants);
  return routes.find(route => route.path === preferred)?.path ?? routes[0]?.path ?? '/profile';
}

export function getAccessibleSidebarRoutes(role: string | undefined, permissions: readonly string[]) {
  return routesConfig
    .filter(route => route.meta?.sidebar && canAccessAppRoute(route.path, route.meta, role, permissions))
    .sort((a, b) => (a.meta?.sidebar?.order ?? 0) - (b.meta?.sidebar?.order ?? 0));
}

export const routesConfig: AppRouteItem[] = [
  { path: '/settings/opening-stocks', lazyComponent: lazy(() => import('@features/opening-stock/OpeningStockPage').then(m => ({ default: m.OpeningStockPage }))), meta: { title: 'Tồn đầu kỳ', requiresAuth: true, allowedRoles: ['owner'], requiredPermission: 'opening_stock:read', sidebar: { label: 'Tồn đầu kỳ', key: '/settings/opening-stocks', order: 13.5 } } },
  { path: '/settings/opening-stocks/new', lazyComponent: lazy(() => import('@features/opening-stock/OpeningStockPage').then(m => ({ default: m.OpeningStockPage }))), meta: { title: 'Nhập tồn đầu kỳ', requiresAuth: true, allowedRoles: ['owner'], requiredPermission: 'opening_stock:create' } },
  { path: '/settings/opening-stocks/:id', lazyComponent: lazy(() => import('@features/opening-stock/OpeningStockPage').then(m => ({ default: m.OpeningStockPage }))), meta: { title: 'Phiếu tồn đầu kỳ', requiresAuth: true, allowedRoles: ['owner'], requiredPermission: 'opening_stock:read' } },
  {
    path: '/',
    redirect: '/login',
  },

  // ==========================================
  // PHÂN HỆ NGHIỆP VỤ Tân Thương (DOMAIN FEATURES)
  // ==========================================
  {
    path: '/owner',
    lazyComponent: lazy(() =>
      import('@features/dashboard/list/OwnerDashboardPage').then((m) => ({ default: m.OwnerDashboardPage })),
    ),
    meta: {
      title: 'Bảng điều hành',
      requiresAuth: true,
      allowedRoles: ['owner'],
      requiredPermission: 'dashboard:read',
      sidebar: {
        label: 'Tổng quan điều hành',
        sectionTitle: 'CHỦ CỬA HÀNG',
        key: '/owner',
        order: 1,
      },
    },
  },
  {
    path: '/products',
    lazyComponent: lazy(() =>
      import('@features/products/list/ProductListPage').then((m) => ({ default: m.ProductListPage })),
    ),
    meta: {
      title: 'Danh sách sản phẩm',
      requiresAuth: true, requiredPermission: 'product:read',
      allowedRoles: ['owner', 'warehouse', 'sales', 'accountant'],
      sidebar: {
        label: 'Sản phẩm',
        key: '/products',
        order: 2,
      },
    },
  },
  {
    path: '/products/create',
    lazyComponent: lazy(() =>
      import('@features/products/step/ProductCreatePage').then((m) => ({ default: m.ProductCreatePage })),
    ),
    meta: {
      title: 'Thêm sản phẩm',
      requiresAuth: true, requiredPermission: 'product:create',
      allowedRoles: ['owner'],
    },
  },
  {
    path: '/products/import',
    lazyComponent: lazy(() =>
      import('@features/products/import/ProductImportPage').then((m) => ({ default: m.ProductImportPage })),
    ),
    meta: {
      title: 'Nhập danh mục sản phẩm & lô',
      requiresAuth: true,
      allowedRoles: ['owner'],
      requiredPermission: 'product:create',
    },
  },
  {
    path: '/products/:id',
    lazyComponent: lazy(() =>
      import('@features/products/detail/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage })),
    ),
    meta: {
      title: 'Chi tiết sản phẩm',
      requiresAuth: true, requiredPermission: 'product:read',
      allowedRoles: ['owner', 'warehouse', 'sales', 'accountant'],
    },
  },
  {
    path: '/products/:id/packaging',
    lazyComponent: lazy(() =>
      import('@features/products/detail/ProductPackagingPage').then((m) => ({ default: m.ProductPackagingPage })),
    ),
    meta: {
      title: 'Quy cách đóng gói',
      requiresAuth: true, requiredPermission: 'product:update',
      allowedRoles: ['owner'],
    },
  },
  {
    path: '/lots',
    lazyComponent: lazy(() =>
      import('@features/lots/list/LotsListPage').then((m) => ({ default: m.LotsListPage })),
    ),
    meta: {
      title: 'Danh sách lô hàng',
      requiresAuth: true,
      requiredPermission: 'product_lot:read',
      allowedRoles: ['owner', 'warehouse'],
      sidebar: {
        label: 'Lô hàng',
        key: '/lots',
        order: 3,
      },
    },
  },
  {
    path: '/replenishments',
    lazyComponent: lazy(() =>
      import('@features/replenishments/list/ReplenishmentsListPage').then((m) => ({ default: m.ReplenishmentsListPage })),
    ),
    meta: {
      title: 'Đề nghị nhập hàng',
      requiresAuth: true,
      requiredPermission: 'replenishment_request:read',
      sidebar: {
        label: 'Đề nghị nhập hàng',
        key: '/replenishments',
        order: 4,
      },
    },
  },
  {
    path: '/replenishments/:id',
    lazyComponent: lazy(() =>
      import('@features/replenishments/detail/ReplenishmentDetailPage').then((m) => ({ default: m.ReplenishmentDetailPage })),
    ),
    meta: {
      title: 'Chi tiết đề nghị nhập',
      requiresAuth: true,
      requiredPermission: 'replenishment_request:read',
    },
  },
  {
    path: '/supplier-returns',
    lazyComponent: lazy(() =>
      import('@features/return-workflows/pages').then((m) => ({ default: m.SupplierReturnsListPage })),
    ),
    meta: {
      title: 'Trả hàng NCC',
      requiresAuth: true,
      requiredPermission: 'supplier_return:read',
      sidebar: {
        label: 'Trả nhà cung cấp',
        key: '/supplier-returns',
        order: 5,
      },
    },
  },
  {
    path: '/transfers',
    lazyComponent: lazy(() =>
      import('@features/transfers/live/TransferFlowPage').then((m) => ({ default: m.TransferFlowPage })),
    ),
    meta: {
      title: 'Chuyển kho & chênh lệch',
      requiresAuth: true, requiredPermission: 'stock_transfer:read',
      allowedRoles: ['owner', 'warehouse'],
      sidebar: {
        label: 'Chuyển kho',
        key: '/transfers',
        order: 6,
      },
    },
  },
  {
    path: '/stocktake-plans',
    lazyComponent: lazy(() =>
      import('@features/stocktakes/plans').then((m) => ({ default: m.StocktakePlansPage })),
    ),
    meta: {
      title: 'Kế hoạch kiểm kê',
      requiresAuth: true, requiredPermission: 'stocktake:read',
      allowedRoles: ['owner', 'warehouse'],
      sidebar: {
        label: 'Kế hoạch kiểm kê',
        key: '/stocktake-plans',
        order: 6.8,
      },
    },
  },
  {
    path: '/stocktakes',
    lazyComponent: lazy(() =>
      import('@features/stocktakes/live').then((m) => ({ default: m.LiveStocktakesPage })),
    ),
    meta: {
      title: 'Phiếu kiểm kho',
      requiresAuth: true, requiredPermission: 'stocktake:read',
      allowedRoles: ['owner', 'warehouse'],
      sidebar: {
        label: 'Phiếu kiểm kho',
        key: '/stocktakes',
        order: 7,
      },
    },
  },
  {
    path: '/adjustments',
    lazyComponent: lazy(() =>
      import('@features/adjustments/live').then((m) => ({ default: m.LiveAdjustmentsPage })),
    ),
    meta: {
      title: 'Lịch sử phương án',
      requiresAuth: true,
      requiredPermission: 'stock_adjustment:read',
      // Legacy read-only data (resolution plans before 22/11/2026): reachable by URL, not listed in the menu.
    },
  },
  {
    path: '/adjustments/:id',
    lazyComponent: lazy(() =>
      import('@features/adjustments/live').then((m) => ({ default: m.LiveAdjustmentDetailPage })),
    ),
    meta: {
      title: 'Chi tiết phương án',
      requiresAuth: true,
      requiredPermission: 'stock_adjustment:read',
    },
  },
  {
    path: '/warehouses',
    lazyComponent: lazy(() =>
      import('@features/warehouse-stock/pages').then((m) => ({ default: m.NativeWarehousesPage })),
    ),
    meta: {
      title: 'Kho & vị trí lưu trữ',
      requiresAuth: true, requiredPermission: 'warehouse_location:read',
      allowedRoles: ['owner', 'warehouse'],
      sidebar: {
        label: 'Kho & vị trí kệ',
        key: '/warehouses',
        order: 9,
      },
    },
  },
  {
    path: '/suppliers',
    lazyComponent: lazy(() =>
      import('@features/suppliers/list/SuppliersListPage').then((m) => ({ default: m.SuppliersListPage })),
    ),
    meta: {
      title: 'Danh sách nhà cung cấp',
      requiresAuth: true,
      requiredPermission: 'supplier:read',
      allowedRoles: ['owner', 'accountant'],
      sidebar: {
        label: 'Nhà cung cấp',
        key: '/suppliers',
        order: 10,
      },
    },
  },
  {
    path: '/reports/stock-balance',
    lazyComponent: lazy(() =>
      import('@features/operational-reports/live').then((m) => ({ default: m.OperationalReportsPage })),
    ),
    meta: {
      title: 'Báo cáo nhập xuất tồn',
      requiresAuth: true, allowedRoles: ['owner', 'warehouse', 'accountant'],
      requiredPermission: 'report:read',
      sidebar: {
        label: 'Báo cáo nhập xuất tồn',
        key: '/reports/stock-balance',
        order: 11,
      },
    },
  },
  {
    path: '/reports/transfer',
    lazyComponent: lazy(() =>
      import('@features/operational-reports/live').then((m) => ({ default: m.OperationalReportsPage })),
    ),
    meta: {
      title: 'Báo cáo chuyển kho',
      requiresAuth: true,
      allowedRoles: ['owner', 'warehouse'],
      requiredPermission: 'report:read',
      sidebar: {
        label: 'Báo cáo chuyển kho',
        key: '/reports/transfer',
        order: 24.5,
      },
    },
  },
  // The editable sales policy page was removed on 25/11/2026 (scope LI-10). Its low-stock list moved here.
  {
    path: '/inventory/stock-alerts',
    lazyComponent: lazy(() =>
      import('@features/dashboard/list/StockAlertsPage').then((m) => ({ default: m.StockAlertsPage })),
    ),
    meta: {
      title: 'Cảnh báo tồn thấp',
      requiresAuth: true,
      requiredPermission: 'inventory:read',
      allowedRoles: ['owner', 'warehouse'],
      sidebar: {
        label: 'Cảnh báo tồn thấp',
        key: '/inventory/stock-alerts',
        order: 14.5,
      },
    },
  },
  {
    path: '/settings/uoms',
    lazyComponent: lazy(() =>
      import('@features/uoms/list/UomsListPage').then((m) => ({ default: m.UomsListPage })),
    ),
    meta: {
      title: 'Đơn vị tính',
      requiresAuth: true,
      requiredPermission: 'uom:read',
      allowedRoles: ['owner', 'accountant', 'warehouse', 'sales'],
      sidebar: {
        label: 'Đơn vị tính',
        sectionTitle: 'CÀI ĐẶT & DANH MỤC',
        key: '/settings/uoms',
        order: 13,
      },
    },
  },

  // ==========================================
  // MÀN CÒN THIẾU THEO docs/actors (SKELETON — xem .agents/workflows/screen-*.md)
  // ==========================================
  {
    path: '/inventory',
    lazyComponent: lazy(() =>
      import('@features/warehouse-stock/pages').then((m) => ({ default: m.NativeInventoryPage })),
    ),
    meta: {
      title: 'Tồn kho theo lô / vị trí',
      requiresAuth: true, requiredPermission: 'inventory:read',
      allowedRoles: ['owner', 'warehouse', 'accountant', 'sales'],
      sidebar: {
        label: 'Tồn kho',
        key: '/inventory',
        order: 13,
      },
    },
  },
  {
    path: '/inventory/movements',
    lazyComponent: lazy(() =>
      import('@features/warehouse-stock/pages').then((m) => ({ default: m.NativeMovementsPage })),
    ),
    meta: {
      title: 'Lịch sử biến động tồn',
      requiresAuth: true, requiredPermission: 'stock_movement:read',
      sidebar: {
        label: 'Biến động tồn',
        key: '/inventory/movements',
        order: 14,
      },
    },
  },
  {
    path: '/inventory/movements/:id',
    lazyComponent: lazy(() =>
      import('@features/warehouse-stock/pages').then((m) => ({ default: m.NativeMovementPage })),
    ),
    meta: {
      title: 'Chi tiết biến động',
      requiresAuth: true,
      requiredPermission: 'stock_movement:read',
    },
  },
  {
    path: '/inspections',
    lazyComponent: lazy(() =>
      import('@features/inspections/list/InspectionsListPage').then((m) => ({
        default: m.InspectionsListPage,
      })),
    ),
    meta: {
      title: 'Phiếu kiểm nhận nhập hàng',
      requiresAuth: true,
      requiredPermission: 'goods_receipt_inspection:read',
      sidebar: {
        label: 'Phiếu kiểm nhận nhập hàng',
        key: '/inspections',
        order: 15.5,
      },
    },
  },
  {
    path: '/inspections/create',
    lazyComponent: lazy(() =>
      import('@features/inspections/detail/InspectionFormPage').then((m) => ({
        default: m.InspectionFormPage,
      })),
    ),
    meta: {
      title: 'Tạo phiếu nhập kho',
      requiresAuth: true, allowedRoles: ['warehouse'],
      requiredPermission: 'goods_receipt_inspection:create',
    },
  },
  {
    path: '/inspections/:id',
    lazyComponent: lazy(() =>
      import('@features/inspections/detail/InspectionFormPage').then((m) => ({
        default: m.InspectionFormPage,
      })),
    ),
    meta: {
      title: 'Chi tiết phiếu nhập kho',
      requiresAuth: true,
      requiredPermission: 'goods_receipt_inspection:read',
    },
  },
  {
    path: '/receipts',
    lazyComponent: lazy(() =>
      import('@features/receipts/list/ReceiptsListPage').then((m) => ({ default: m.ReceiptsListPage })),
    ),
    meta: {
      title: 'Phiếu nhập kho',
      requiresAuth: true,
      anyPermissions: receiptReadPermissions,
      sidebar: {
        label: 'Phiếu nhập',
        key: '/receipts',
        order: 16,
      },
    },
  },
  {
    path: '/receipts/create',
    lazyComponent: lazy(() =>
      import('@features/receipts/create/ReceiptCreatePage').then((m) => ({
        default: m.ReceiptCreatePage,
      })),
    ),
    meta: {
      title: 'Tạo phiếu nhập kho',
      requiresAuth: true,
      anyPermissions: Object.entries(receiptCreatePermission).filter(([kind]) => isReceiptCreateKindVisible(kind)).map(([, permission]) => permission),
    },
  },
  {
    path: '/receipts/:id',
    lazyComponent: lazy(() =>
      import('@features/receipts/detail/ReceiptDetailPage').then((m) => ({ default: m.ReceiptDetailPage })),
    ),
    meta: {
      title: 'Chi tiết phiếu nhập',
      requiresAuth: true,
      anyPermissions: receiptReadPermissions,
    },
  },
  {
    path: '/custody-receipts',
    lazyComponent: lazy(() =>
      import('@features/custody/list/CustodyListPage').then((m) => ({
        default: m.CustodyListPage,
      })),
    ),
    meta: {
      title: 'Hàng tạm giữ',
      requiresAuth: true,
      requiredPermission: 'goods_receipt_inspection:read',
      allowedRoles: ['owner', 'warehouse', 'accountant'],
      sidebar: {
        label: 'Hàng tạm giữ',
        key: '/custody-receipts',
        order: 16.8,
      },
    },
  },
  {
    path: '/custody-receipts/:id',
    lazyComponent: lazy(() =>
      import('@features/custody/detail/CustodyDetailPage').then((m) => ({
        default: m.CustodyDetailPage,
      })),
    ),
    meta: {
      title: 'Chi tiết hàng tạm giữ',
      requiresAuth: true,
      requiredPermission: 'goods_receipt_inspection:read',
      allowedRoles: ['owner', 'warehouse', 'accountant'],
    },
  },
  {
    path: '/lots/create',
    lazyComponent: lazy(() =>
      import('@features/lots/step/LotCreatePage').then((m) => ({ default: m.LotCreatePage })),
    ),
    meta: {
      title: 'Tạo lô hàng',
      requiresAuth: true,
      requiredPermission: 'product_lot:create',
      allowedRoles: ['owner', 'warehouse'],
    },
  },
  {
    path: '/lots/:id',
    lazyComponent: lazy(() =>
      import('@features/lots/detail/LotDetailPage').then((m) => ({ default: m.LotDetailPage })),
    ),
    meta: {
      title: 'Chi tiết lô hàng',
      requiresAuth: true,
      requiredPermission: 'product_lot:read',
      allowedRoles: ['owner', 'warehouse'],
    },
  },
  {
    path: '/lots/:id/trace',
    lazyComponent: lazy(() =>
      import('@features/return-workflows/pages').then((m) => ({ default: m.WorkflowTracePage })),
    ),
    meta: {
      title: 'Truy xuất nguồn gốc lô',
      requiresAuth: true,
      requiredPermission: 'stock_movement:read',
    },
  },
  {
    path: '/defective-goods',
    lazyComponent: lazy(() =>
      import('@features/return-workflows/pages').then((m) => ({ default: m.DefectsListPage })),
    ),
    meta: {
      title: 'Hàng lỗi',
      requiresAuth: true,
      requiredPermission: 'defect:read',
      sidebar: {
        label: 'Hàng lỗi',
        key: '/defective-goods',
        order: 17,
      },
    },
  },
  {
    path: '/defective-goods/:id',
    lazyComponent: lazy(() =>
      import('@features/return-workflows/pages').then((m) => ({ default: m.DefectsDetailPage })),
    ),
    meta: {
      title: 'Chi tiết hàng lỗi',
      requiresAuth: true,
      requiredPermission: 'defect:read',
    },
  },
  {
    path: '/warehouses/create', lazyComponent: lazy(() => import('@features/warehouse-stock/pages').then(m => ({default:m.NativeWarehouseEditor}))), meta:{title:'Thêm kho cửa hàng',requiresAuth:true,requiredPermission:'warehouse_location:create'},
  },
  { path: '/warehouses/:id/edit', lazyComponent: lazy(() => import('@features/warehouse-stock/pages').then(m => ({default:m.NativeWarehouseEditor}))), meta:{title:'Cập nhật kho cửa hàng',requiresAuth:true,requiredPermission:'warehouse_location:update'} },
  { path: '/warehouses/:id', lazyComponent: lazy(() => import('@features/warehouse-stock/pages').then(m => ({default:m.NativeWarehouseDetailPage}))), meta:{title:'Chi tiết kho',requiresAuth:true,requiredPermission:'warehouse_location:read'} },
  { path: '/warehouses/:id/design', lazyComponent: lazy(() => import('@features/warehouse-3d/Warehouse3DPage')), meta:{title:'Thiết kế Kho 3D',requiresAuth:true,requiredPermission:'warehouse_location:read'} },
  {
    path: '/warehouses/locations/create', lazyComponent: lazy(() => import('@features/warehouse-stock/pages').then(m => ({default:m.NativeLocationEditor}))), meta:{title:'Thêm vị trí lưu trữ',requiresAuth:true,requiredPermission:'warehouse_location:create'},
  },
  { path: '/warehouses/locations/:id/edit', lazyComponent: lazy(() => import('@features/warehouse-stock/pages').then(m => ({default:m.NativeLocationEditor}))), meta:{title:'Cập nhật vị trí',requiresAuth:true,requiredPermission:'warehouse_location:update'} },
  { path: '/inventory/:id', lazyComponent: lazy(() => import('@features/warehouse-stock/pages').then(m => ({default:m.NativeBalancePage}))), meta:{title:'Chi tiết số dư tồn',requiresAuth:true,requiredPermission:'inventory:read'} },
  {
    path: '/warehouses/locations/:id',
    lazyComponent: lazy(() =>
      import('@features/warehouse-stock/pages').then((m) => ({ default: m.NativeLocationPage })),
    ),
    meta: {
      title: 'Chi tiết vị trí',
      requiresAuth: true, requiredPermission: 'warehouse_location:read',
      allowedRoles: ['owner', 'warehouse'],
    },
  },
  {
    path: '/location-moves',
    lazyComponent: lazy(() =>
      import('@features/location-moves/live/pages').then((m) => ({ default: m.LiveLocationMovesListPage })),
    ),
    meta: {
      title: 'Chuyển vị trí trong kho',
      requiresAuth: true, requiredPermission: 'stock_relocation:read',
      allowedRoles: ['owner', 'warehouse'],
      sidebar: {
        label: 'Chuyển vị trí',
        key: '/location-moves',
        order: 18,
      },
    },
  },
  {
    path: '/location-moves/create',
    lazyComponent: lazy(() => import('@features/location-moves/live/pages').then(m => ({ default: m.LiveLocationMoveEditorPage }))),
    meta: { title: 'Tạo đơn chuyển vị trí', requiresAuth: true, requiredPermission: 'stock_relocation:create' },
  },
  {
    path: '/location-moves/:id/edit',
    lazyComponent: lazy(() => import('@features/location-moves/live/pages').then(m => ({ default: m.LiveLocationMoveEditorPage }))),
    meta: { title: 'Cập nhật đơn chuyển vị trí', requiresAuth: true, requiredPermission: 'stock_relocation:create' },
  },
  {
    path: '/transfers/create',
    lazyComponent: lazy(() => import('@features/transfers/live/TransferCreatePage').then(m => ({ default: m.TransferCreatePage }))),
    meta: { title: 'Tạo đơn chuyển kho', requiresAuth: true, requiredPermission: 'stock_transfer:create' },
  },
  {
    path: '/location-moves/:id',
    lazyComponent: lazy(() =>
      import('@features/location-moves/live/pages').then((m) => ({ default: m.LiveLocationMoveDetailPage })),
    ),
    meta: {
      title: 'Chi tiết phiếu chuyển vị trí',
      requiresAuth: true, requiredPermission: 'stock_relocation:read',
      allowedRoles: ['owner', 'warehouse'],
    },
  },
  {
    path: '/transfers/:id/edit', lazyComponent: lazy(() => import('@features/transfers/live/TransferCreatePage').then(m=>({default:m.TransferCreatePage}))),meta:{title:'Cập nhật yêu cầu điều chuyển',requiresAuth:true,anyPermissions:['stock_transfer:update','stock_transfer:approve']},
  },
  {
    path: '/putaways',
    lazyComponent: lazy(() => import('@features/transfers/live/PutawayListPage')),
    meta: { title: 'Yêu cầu cất hàng', requiresAuth: true, allowedRoles: ['warehouse'], requiredPermission: 'stock_transfer:read',
      anyPermissions: ['stock_transfer:receive'], sidebar: { label: 'Cất hàng', key: '/putaways', order: 18 } },
  },
  {path:'/transfer-tasks/:id',lazyComponent:lazy(()=>import('@features/transfers/live/TransferPutawayPage').then(m=>({default:m.TransferPutawayPage}))),meta:{title:'Chi tiết yêu cầu cất hàng',requiresAuth:true, allowedRoles: ['warehouse'],requiredPermission:'stock_transfer:read',anyPermissions:['stock_transfer:receive']}},
  {path:'/receipts/:id/putaway',lazyComponent:lazy(()=>import('@features/transfers/live/TransferPutawayPage').then(m=>({default:m.TransferPutawayStartPage}))),meta:{title:'Mở TO cất hàng điều chuyển',requiresAuth:true, allowedRoles: ['warehouse'],requiredPermission:'stock_transfer:read',anyPermissions:['stock_transfer:receive']}},
  {
    path: '/transfers/:id',
    lazyComponent: lazy(() =>
      import('@features/transfers/live/TransferFlowPage').then((m) => ({ default: m.TransferFlowPage })),
    ),
    meta: {
      title: 'Chi tiết chuyển kho',
      requiresAuth: true, requiredPermission: 'stock_transfer:read',
      allowedRoles: ['owner', 'warehouse'],
    },
  },
  {
    path: '/stocktake-plans/create',
    lazyComponent: lazy(() =>
      import('@features/stocktakes/plans').then((m) => ({ default: m.StocktakePlanCreatePage })),
    ),
    meta: {
      title: 'Lập kế hoạch kiểm kê',
      requiresAuth: true,
      requiredPermission: 'stocktake:create',
    },
  },
  {
    path: '/stocktake-plans/:id',
    lazyComponent: lazy(() =>
      import('@features/stocktakes/plans').then((m) => ({ default: m.StocktakePlanPage })),
    ),
    meta: {
      title: 'Chi tiết kế hoạch kiểm kê',
      requiresAuth: true, requiredPermission: 'stocktake:read',
      allowedRoles: ['owner', 'warehouse'],
    },
  },
  {
    path: '/stocktakes/create',
    lazyComponent: lazy(() =>
      import('@features/stocktakes/live').then((m) => ({ default: m.LiveStocktakeCreatePage })),
    ),
    meta: {
      title: 'Tạo phiếu kiểm kho',
      requiresAuth: true,
      requiredPermission: 'stocktake:create',
    },
  },
  {
    path: '/stocktakes/:id',
    lazyComponent: lazy(() =>
      import('@features/stocktakes/live').then((m) => ({ default: m.LiveStocktakePage })),
    ),
    meta: {
      title: 'Chi tiết phiếu kiểm kho',
      requiresAuth: true, requiredPermission: 'stocktake:read',
      allowedRoles: ['owner', 'warehouse'],
    },
  },
  {
    path: '/reports/inventory-by-lot-location',
    lazyComponent: lazy(() =>
      import('@features/operational-reports/live').then((m) => ({ default: m.OperationalReportsPage })),
    ),
    meta: {
      title: 'Báo cáo tồn theo lô & vị trí',
      requiresAuth: true,
      allowedRoles: ['owner', 'warehouse'],
      requiredPermission: 'report:read',
      sidebar: {
        label: 'Báo cáo tồn theo lô & vị trí',
        key: '/reports/inventory-by-lot-location',
        order: 24,
      },
    },
  },
  {
    path: '/reports/stocktake-adjustment',
    lazyComponent: lazy(() =>
      import('@features/operational-reports/live').then((m) => ({ default: m.OperationalReportsPage })),
    ),
    meta: {
      title: 'Báo cáo kiểm kê & điều chỉnh',
      requiresAuth: true,
      allowedRoles: ['owner', 'warehouse'],
      requiredPermission: 'report:read',
      sidebar: {
        label: 'Báo cáo kiểm kê & điều chỉnh',
        key: '/reports/stocktake-adjustment',
        order: 25,
      },
    },
  },
  {
    path: '/purchase-orders',
    lazyComponent: lazy(() =>
      import('@features/purchase-orders/list/PurchaseOrdersListPage').then((m) => ({ default: m.PurchaseOrdersListPage })),
    ),
    meta: {
      title: 'Đơn mua hàng',
      requiresAuth: true,
      requiredPermission: 'purchase_order:read',
      sidebar: {
        label: 'Đơn mua hàng',
        key: '/purchase-orders',
        order: 15,
      },
    },
  },
  {
    path: '/purchase-orders/create',
    lazyComponent: lazy(() =>
      import('@features/purchase-orders/create/DirectPurchaseOrderPage').then((m) => ({
        default: m.DirectPurchaseOrderPage,
      })),
    ),
    meta: {
      title: 'Tạo đơn mua hàng không tham chiếu',
      requiresAuth: true,
      requiredPermission: 'purchase_order:direct',
    },
  },
  {
    path: '/purchase-orders/:id/edit',
    lazyComponent: lazy(() =>
      import('@features/purchase-orders/create/DirectPurchaseOrderPage').then((m) => ({
        default: m.DirectPurchaseOrderPage,
      })),
    ),
    meta: {
      title: 'Cập nhật đơn mua hàng',
      requiresAuth: true,
      requiredPermission: 'purchase_order:direct',
    },
  },
  {
    path: '/purchase-orders/:id',
    lazyComponent: lazy(() =>
      import('@features/purchase-orders/detail/PurchaseOrderDetailPage').then((m) => ({ default: m.PurchaseOrderDetailPage })),
    ),
    meta: {
      title: 'Chi tiết đơn mua',
      requiresAuth: true,
      requiredPermission: 'purchase_order:read',
    },
  },
  {
    path: '/suppliers/create',
    lazyComponent: lazy(() =>
      import('@features/suppliers/step/SupplierCreatePage').then((m) => ({ default: m.SupplierCreatePage })),
    ),
    meta: {
      title: 'Thêm nhà cung cấp',
      requiresAuth: true,
      requiredPermission: 'supplier:create',
      allowedRoles: ['owner', 'accountant'],
    },
  },
  {
    path: '/suppliers/:id',
    lazyComponent: lazy(() =>
      import('@features/suppliers/detail/SupplierDetailPage').then((m) => ({ default: m.SupplierDetailPage })),
    ),
    meta: {
      title: 'Chi tiết nhà cung cấp',
      requiresAuth: true,
      requiredPermission: 'supplier:read',
      allowedRoles: ['owner', 'accountant'],
    },
  },
  {
    path: '/replenishments/create',
    lazyComponent: lazy(() =>
      import('@features/replenishments/step/ReplenishmentCreatePage').then((m) => ({ default: m.ReplenishmentCreatePage })),
    ),
    meta: {
      title: 'Tạo đề nghị nhập',
      requiresAuth: true,
      requiredPermission: 'replenishment_request:create',
    },
  },
  {
    path: '/replenishments/:id/edit',
    lazyComponent: lazy(() =>
      import('@features/replenishments/step/ReplenishmentCreatePage').then((m) => ({ default: m.ReplenishmentCreatePage })),
    ),
    meta: {
      title: 'Cập nhật đề nghị nhập',
      requiresAuth: true,
      requiredPermission: 'replenishment_request:update',
    },
  },
  {
    path: '/returns',
    lazyComponent: lazy(() => import('@features/return-workflows/customer-pages').then(m => ({ default: m.ReturnsListPage }))),
    meta: {
      title: 'Hàng khách trả',
      requiresAuth: true,
      requiredPermission: 'customer_return:read',
      sidebar: { label: 'Hàng khách trả', key: '/returns', order: 22 },
    },
  },
  {
    path: '/return-inspections',
    lazyComponent: lazy(() => import('@features/return-workflows/list/ReturnInspectionsPage').then(m => ({ default: m.ReturnInspectionsPage }))),
    meta: {
      title: 'Phiếu kiểm hàng trả',
      requiresAuth: true, allowedRoles: ['warehouse'],
      anyPermissionGroups: [['customer_return:read', 'customer_return:inspect'], ['supplier_return:read', 'supplier_return:dispatch']],
      sidebar: { label: 'Phiếu kiểm hàng trả', key: '/return-inspections', order: 23 },
    },
  },
  {
    path: '/returns/create',
    lazyComponent: lazy(() => import('@features/return-workflows/customer-pages').then(m => ({ default: m.ReturnsCreatePage }))),
    meta: { title: 'Tạo yêu cầu khách trả hàng', requiresAuth: true, requiredPermission: 'customer_return:create' },
  },
  {
    path: '/returns/:id/edit',
    lazyComponent: lazy(() => import('@features/return-workflows/customer-pages').then(m => ({ default: m.ReturnsEditPage }))),
    meta: { title: 'Cập nhật đề nghị khách trả', requiresAuth: true, requiredPermission: 'customer_return:create' },
  },
  {
    path: '/returns/:id',
    lazyComponent: lazy(() => import('@features/return-workflows/customer-pages').then(m => ({ default: m.ReturnsDetailPage }))),
    meta: { title: 'Chi tiết hàng khách trả', requiresAuth: true, requiredPermission: 'customer_return:read' },
  },
  {
    path: '/supplier-returns/create',
    lazyComponent: lazy(() =>
      import('@features/return-workflows/pages').then((m) => ({ default: m.SupplierReturnsCreatePage })),
    ),
    meta: {
      title: 'Tạo yêu cầu trả hàng NCC',
      requiresAuth: true,
      requiredPermission: 'supplier_return:create',
    },
  },
  {
    path: '/supplier-returns/:id/edit',
    lazyComponent: lazy(() => import('@features/return-workflows/pages').then(m => ({ default: m.SupplierReturnsEditPage }))),
    meta: { title: 'Cập nhật đề nghị trả NCC', requiresAuth: true, requiredPermission: 'supplier_return:create' },
  },
  {
    path: '/supplier-returns/:id',
    lazyComponent: lazy(() =>
      import('@features/return-workflows/pages').then((m) => ({ default: m.SupplierReturnsDetailPage })),
    ),
    meta: {
      title: 'Chi tiết trả hàng NCC',
      requiresAuth: true,
      requiredPermission: 'supplier_return:read',
    },
  },
  {
    path: '/reports/purchase-receipt',
    lazyComponent: lazy(() =>
      import('@features/operational-reports/live').then((m) => ({ default: m.OperationalReportsPage })),
    ),
    meta: {
      title: 'Báo cáo mua hàng & nhập hàng',
      requiresAuth: true,
      allowedRoles: ['owner', 'accountant'],
      requiredPermission: 'report:read',
      sidebar: {
        label: 'Báo cáo mua hàng & nhập hàng',
        key: '/reports/purchase-receipt',
        order: 26,
      },
    },
  },
  {
    path: '/notifications',
    lazyComponent: lazy(() =>
      import('@features/notifications/NotificationBell').then(m => ({ default: m.NotificationsPage })),
    ),
    meta: { title: 'Thông báo', requiresAuth: true, requiredPermission: 'notification:read' },
  },
  {
    // Kept outside /accounts/* so it does not inherit the admin-only `user:read` route permission.
    path: '/profile',
    lazyComponent: lazy(() =>
      import('@features/profile').then((m) => ({ default: m.ProfilePage })),
    ),
    meta: {
      title: 'Thông tin tài khoản',
      requiresAuth: true,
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
      title: 'Quản lý tài khoản',
      requiresAuth: true, requiredPermission: 'user:read',
      allowedRoles: ['admin'],
      sidebar: {
        label: 'Quản lý tài khoản',
        sectionTitle: 'HỆ THỐNG & TÀI KHOẢN',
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
      title: 'Tạo tài khoản nhân viên',
      requiresAuth: true, requiredPermission: 'user:create',
      allowedRoles: ['admin'],
    },
  },
  {
    path: '/accounts/:id',
    lazyComponent: lazy(() =>
      import('@features/accounts').then((m) => ({ default: m.AccountDetailPage })),
    ),
    meta: {
      title: 'Chi tiết tài khoản',
      requiresAuth: true, requiredPermission: 'user:read',
      allowedRoles: ['admin'],
    },
  },
  { path: '/accounts/roles', redirect: '/accounts', meta: { title: 'Quản lý tài khoản', requiresAuth: true } },
  // System administration (23/11/2026). Access follows the permission, not only the role.
  {
    path: '/system/audit-logs',
    lazyComponent: lazy(() => import('@features/system-admin').then((m) => ({ default: m.AuditLogPage }))),
    meta: {
      title: 'Nhật ký hệ thống',
      requiresAuth: true,
      requiredPermission: 'audit_log:read',
      sidebar: { label: 'Nhật ký hệ thống', sectionTitle: 'HỆ THỐNG & TÀI KHOẢN', key: '/system/audit-logs', order: 22 },
    },
  },
  {
    path: '/system/monitor',
    lazyComponent: lazy(() => import('@features/system-admin').then((m) => ({ default: m.SystemMonitorPage }))),
    meta: {
      title: 'Giám sát máy chủ',
      requiresAuth: true,
      requiredPermission: 'system_monitor:read',
      sidebar: { label: 'Giám sát máy chủ', key: '/system/monitor', order: 24 },
    },
  },
  // Numbers the administrator configures instead of fixed values (25/11/2026); the owner may read them.
  {
    path: '/system/settings',
    lazyComponent: lazy(() => import('@features/system-admin').then((m) => ({ default: m.SystemSettingsPage }))),
    meta: {
      title: 'Cấu hình hệ thống',
      requiresAuth: true,
      requiredPermission: 'system_setting:read',
      sidebar: { label: 'Cấu hình hệ thống', key: '/system/settings', order: 24.5 },
    },
  },
  {
    path: '/accountant',
    lazyComponent: lazy(() =>
      import('@features/roles').then((m) => ({ default: m.AccountantPage })),
    ),
    meta: {
      title: 'Tổng quan kế toán',
      requiresAuth: true,
      allowedRoles: ['owner', 'accountant'],
      sidebar: {
        label: 'Tổng quan kế toán',
        key: '/accountant',
        order: 1,
      },
    },
  },
  {
    path: '/warehouse',
    lazyComponent: lazy(() =>
      import('@features/warehouse-stock/pages').then((m) => ({ default: m.NativeWarehouseOverview })),
    ),
    meta: {
      title: 'Tổng quan kho',
      requiresAuth: true, allowedRoles: ['warehouse'], requiredPermission: 'inventory:read',
      sidebar: {
        label: 'Tổng quan kho',
        sectionTitle: 'PHÂN HỆ KHO VẬN',
        key: '/warehouse',
        order: 32,
      },
    },
  },
  {
    path: '/delivery-calendar',
    lazyComponent: lazy(() => import('@features/delivery-calendar').then(m => ({ default: m.DeliveryCalendarPage }))),
    meta: {
      title: 'Công việc trong ngày',
      requiresAuth: true,
      anyPermissions: ['customer_request:read', 'goods_issue:read', 'purchase_order:read', 'customer_return:read', 'supplier_return:read'],
      sidebar: { label: 'Công việc trong ngày', key: '/delivery-calendar', order: 34 },
    },
  },
  {
    path: '/orders',
    lazyComponent: lazy(() => import('@features/customer-requests').then((m) => ({ default: m.CustomerRequestListPage }))),
    meta: {
      title: 'Yêu cầu mua hàng của khách',
      requiresAuth: true, requiredPermission: 'customer_request:read',
      sidebar: { label: 'Yêu cầu khách', sectionTitle: 'GIÁM SÁT NGHIỆP VỤ', key: '/orders', order: 30 },
    },
  },
  {
    path: '/orders/create',
    lazyComponent: lazy(() => import('@features/customer-requests').then((m) => ({ default: m.CustomerRequestCreatePage }))),
    meta: { title: 'Tạo yêu cầu mua hàng của khách', requiresAuth: true, allowedRoles: ['sales'], requiredPermission: 'customer_request:create' },
  },
  {
    path: '/orders/:id',
    lazyComponent: lazy(() => import('@features/customer-requests').then((m) => ({ default: m.CustomerRequestDetailPage }))),
    meta: { title: 'Chi tiết yêu cầu mua hàng của khách', requiresAuth: true, requiredPermission: 'customer_request:read' },
  },
  {
    path: '/goods-issues/create',
    lazyComponent: lazy(() => import('@features/goods-issues').then(m => ({ default: m.GoodsIssueCreatePage }))),
    meta: { title: 'Tạo phiếu xuất kho', requiresAuth: true, allowedRoles: ['warehouse'], requiredPermission: 'goods_issue:create' },
  },
  {
    path: '/goods-issues/:id',
    lazyComponent: lazy(() => import('@features/goods-issues').then(m => ({ default: m.GoodsIssueDetailPage }))),
    meta: { title: 'Chi tiết phiếu xuất kho', requiresAuth: true, requiredPermission: 'goods_issue:read' },
  },
  {
    path: '/goods-issues',
    lazyComponent: lazy(() => import('@features/goods-issues').then(m => ({ default: m.GoodsIssueListPage }))),
    meta: { title: 'Phiếu xuất kho', requiresAuth: true, requiredPermission: 'goods_issue:read', sidebar: { label: 'Phiếu xuất kho', key: '/goods-issues', order: 33 } },
  },
  {
    path: '/defective-goods/create',
    lazyComponent: lazy(() => import('@features/return-workflows/pages').then((m) => ({ default: m.DefectsCreatePage }))),
    meta: { title: 'Kiểm tra và cách ly hàng lỗi', requiresAuth: true, requiredPermission: 'defect:create' },
  },
  {
    path: '/external-references',
    lazyComponent: lazy(() => import('@features/return-workflows/pages').then((m) => ({ default: m.ExternalReferencesPage }))),
    meta: { title: 'Tham chiếu chứng từ ngoài', requiresAuth: true, requiredPermission: 'external_reference:read', sidebar: { label: 'Tham chiếu chứng từ ngoài', key: '/external-references', order: 24 } },
  },
  {
    path: '/sales-delivery/create',
    lazyComponent: lazy(() => import('@features/sales-delivery').then(m => ({ default: m.SalesDeliveryCreatePage }))),
    meta: { title: 'Tạo đơn bán kèm lịch giao', requiresAuth: true, requiredPermission: 'sales_order:create' },
  },
  {
    path: '/sales-delivery/:id',
    lazyComponent: lazy(() => import('@features/sales-delivery').then(m => ({ default: m.SalesDeliveryDetailPage }))),
    meta: { title: 'Chi tiết đơn bán', requiresAuth: true, requiredPermission: 'sales_order:read' },
  },
  {
    path: '/sales-delivery',
    lazyComponent: lazy(() => import('@features/sales-delivery').then(m => ({ default: m.SalesDeliveryListPage }))),
    meta: { title: 'Đơn bán và lịch giao', requiresAuth: true, requiredPermission: 'sales_order:read', sidebar: { label: 'Đơn bán và lịch giao', key: '/sales-delivery', order: 30 } },
  },
  {
    path: '/delivery-schedules',
    lazyComponent: lazy(() => import('@features/sales-delivery').then(m => ({ default: m.DeliverySchedulesPage }))),
    meta: { title: 'Lịch giao hàng', requiresAuth: true, requiredPermission: 'delivery_schedule:read', sidebar: { label: 'Lịch giao hàng', key: '/delivery-schedules', order: 31 } },
  },
  {
    path: '/delivery-orders/:id',
    lazyComponent: lazy(() => import('@features/sales-delivery').then(m => ({ default: m.DeliveryOrderDetailPage }))),
    meta: { title: 'Chi tiết lệnh giao hàng', requiresAuth: true, requiredPermission: 'delivery_order:read' },
  },
  {
    path: '/delivery-orders',
    lazyComponent: lazy(() => import('@features/sales-delivery').then(m => ({ default: m.DeliveryOrdersPage }))),
    meta: { title: 'Lệnh giao hàng (DO)', requiresAuth: true, requiredPermission: 'delivery_order:read', sidebar: { label: 'Lệnh giao hàng (DO)', key: '/delivery-orders', order: 32 } },
  },
  {
    path: '/forbidden',
    lazyComponent: lazy(() => import('./pages/ForbiddenPage')),
    meta: {
      title: 'Không có quyền truy cập',
      isPublic: true,
    },
  },
  {
    path: '*',
    lazyComponent: lazy(() => import('./pages/NotFoundPage')),
    meta: {
      title: 'Không tìm thấy trang',
      isPublic: true,
    },
  },
];
