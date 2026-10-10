export { OwnerDashboardPage } from './screens/dashboard/list/OwnerDashboardPage';
export { OwnerDashboardPage as OwnerDashboard } from './screens/dashboard/list/OwnerDashboardPage';

export { ProductListPage } from './screens/products/list/ProductListPage';
export { ProductCreatePage } from './screens/products/step/ProductCreatePage';
export { ProductDetailPage } from './screens/products/detail/ProductDetailPage';
export { ProductPackagingPage } from './screens/products/detail/ProductPackagingPage';
export { LotsListPage } from './screens/lots/list/LotsListPage';
export { SuppliersListPage } from './screens/suppliers/list/SuppliersListPage';
export { ReplenishmentsListPage } from './screens/replenishments/list/ReplenishmentsListPage';
export { ReplenishmentDetailPage } from './screens/replenishments/detail/ReplenishmentDetailPage';
export { SupplierReturnsPage } from './screens/supplier-returns/list/SupplierReturnsPage';
export { WarehousesPage } from './screens/warehouses/list/WarehousesPage';
export { TransfersListPage } from './screens/transfers/list/TransfersListPage';
export { StocktakesPage } from './screens/stocktakes/list/StocktakesPage';
export { AdjustmentsListPage } from './screens/adjustments/list/AdjustmentsListPage';
export { AdjustmentDetailPage } from './screens/adjustments/detail/AdjustmentDetailPage';
export { ReportsPage } from './screens/reports/list/ReportsPage';
export { SalesPolicyPage } from './screens/dashboard/list/SalesPolicyPage';

export { ownerStore } from './ownerStore';
export * from './ownerTypes';

// Backward compatibility with legacy components and mockData
export {
  CreateBatchModal,
  ProductBatchTable,
  SalesOrdersTable,
  SupplierOrdersTable,
  InventoryReportTable,
  LoginAuditTable,
} from './components';
export { MOCK_TILE_PRODUCTS, MOCK_OWNER_KPI } from './mockData';
export type {
  TileProduct,
  SalesOrderDelivery,
  SupplierOrder,
  StoreOwnerKpi,
} from './types';
