export { OwnerDashboardPage } from './screens/OwnerDashboardPage';
export { OwnerDashboardPage as OwnerDashboard } from './screens/OwnerDashboardPage';

export { ProductListPage } from './screens/ProductListPage';
export { ProductCreatePage } from './screens/ProductCreatePage';
export { ProductDetailPage } from './screens/ProductDetailPage';
export { ProductPackagingPage } from './screens/ProductPackagingPage';
export { LotsListPage } from './screens/LotsListPage';
export { SuppliersListPage } from './screens/SuppliersListPage';
export { ReplenishmentsListPage } from './screens/ReplenishmentsListPage';
export { ReplenishmentDetailPage } from './screens/ReplenishmentDetailPage';
export { SupplierReturnsPage } from './screens/SupplierReturnsPage';
export { WarehousesPage } from './screens/WarehousesPage';
export { TransfersListPage } from './screens/TransfersListPage';
export { StocktakesPage } from './screens/StocktakesPage';
export { AdjustmentsListPage } from './screens/AdjustmentsListPage';
export { AdjustmentDetailPage } from './screens/AdjustmentDetailPage';
export { ReportsPage } from './screens/ReportsPage';
export { SalesPolicyPage } from './screens/SalesPolicyPage';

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
