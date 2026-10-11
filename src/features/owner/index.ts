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

// Skeleton screens (see .agents/workflows/screen-*.md)
export { InventoryPage } from './screens/inventory/list/InventoryPage';
export { InventoryMovementsPage } from './screens/inventory/list/InventoryMovementsPage';
export { InventoryMovementDetailPage } from './screens/inventory/detail/InventoryMovementDetailPage';
export { ReceiptsListPage } from './screens/receipts/list/ReceiptsListPage';
export { ReceiptDetailPage } from './screens/receipts/detail/ReceiptDetailPage';
export { LotCreatePage } from './screens/lots/step/LotCreatePage';
export {
  LotForm,
  CreateLotModal,
  type LotFormProps,
  type LotFormInitialValues,
  type CreateLotModalProps,
} from './screens/lots/step/components';
export { LotDetailPage } from './screens/lots/detail/LotDetailPage';
export { LotTracePage } from './screens/lots/detail/LotTracePage';
export { DefectiveGoodsListPage } from './screens/defective-goods/list/DefectiveGoodsListPage';
export { DefectiveGoodDetailPage } from './screens/defective-goods/detail/DefectiveGoodDetailPage';
export { LocationDetailPage } from './screens/warehouses/detail/LocationDetailPage';
export { LocationMovesListPage } from './screens/location-moves/list/LocationMovesListPage';
export { LocationMoveDetailPage } from './screens/location-moves/detail/LocationMoveDetailPage';
export { TransferDetailPage } from './screens/transfers/detail/TransferDetailPage';
export { StocktakeDetailPage } from './screens/stocktakes/detail/StocktakeDetailPage';
export { InventoryByLotLocationReportPage } from './screens/reports/list/InventoryByLotLocationReportPage';
export { StocktakeAdjustmentReportPage } from './screens/reports/list/StocktakeAdjustmentReportPage';
export { IssueRequestPickingPage } from './screens/issue-requests/step/IssueRequestPickingPage';
export { PurchaseOrdersListPage } from './screens/purchase-orders/list/PurchaseOrdersListPage';
export { PurchaseOrderDetailPage } from './screens/purchase-orders/detail/PurchaseOrderDetailPage';
export { SupplierCreatePage } from './screens/suppliers/step/SupplierCreatePage';
export { SupplierDetailPage } from './screens/suppliers/detail/SupplierDetailPage';
export { ReplenishmentCreatePage } from './screens/replenishments/step/ReplenishmentCreatePage';
export { SupplierReturnCreatePage } from './screens/supplier-returns/step/SupplierReturnCreatePage';
export { SupplierReturnDetailPage } from './screens/supplier-returns/detail/SupplierReturnDetailPage';
export { PurchaseReceiptReportPage } from './screens/reports/list/PurchaseReceiptReportPage';
export { IssueRequestsListPage } from './screens/issue-requests/list/IssueRequestsListPage';
export { IssueRequestCreatePage } from './screens/issue-requests/step/IssueRequestCreatePage';
export { IssueRequestDetailPage } from './screens/issue-requests/detail/IssueRequestDetailPage';
export { CustomerReturnsListPage } from './screens/customer-returns/list/CustomerReturnsListPage';
export { CustomerReturnCreatePage } from './screens/customer-returns/step/CustomerReturnCreatePage';
export { CustomerReturnDetailPage } from './screens/customer-returns/detail/CustomerReturnDetailPage';

export { ownerStore } from './ownerStore';
export { issueRequestStore } from './issueRequestStore';
export { customerReturnStore } from './customerReturnStore';
export { defectiveGoodStore } from './defectiveGoodStore';
export { movementStore } from './movementStore';
export { inventoryStore } from './inventoryStore';
export { locationMoveStore } from './locationMoveStore';
export { goodsReceiptStore } from './goodsReceiptStore';
export { purchaseOrderStore } from './purchaseOrderStore';
export { receiptDraftStore } from './receiptDraftStore';
export * from './ownerTypes';
export * from './issueRequestTypes';
export * from './customerReturnTypes';
export * from './movementTypes';
export * from './inventoryTypes';
export * from './locationMoveTypes';
export * from './goodsReceiptTypes';
export type {
  DefectSeverity,
  DefectSourceType,
  DefectResolution,
  DefectiveGoodStatus,
  DefectiveEvidencePhoto,
  DefectiveGoodHistoryEntry,
  DefectiveGood,
} from './defectiveGoodTypes';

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
