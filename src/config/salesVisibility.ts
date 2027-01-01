// This backend build only supports movements within one warehouse.
export const warehouseTransfersVisible = false;

const retiredPaths = [
  '/sales', '/sales-orders', '/outbound-deliveries', '/picking-tasks', '/issue-requests',
  '/transfers', '/settings/uoms', '/defective-goods',
  '/sales-delivery', '/delivery-schedules', '/delivery-orders',
  '/reports/transfer', '/reports/inventory-by-lot-location', '/reports/stocktake-adjustment', '/reports/purchase-receipt',
  '/warehouse/sales-orders', '/warehouse/outbound-deliveries', '/failed-deliveries',
];

function matchesPath(href: string, root: string) {
  const path = href.split(/[?#]/, 1)[0].toLowerCase();
  return path === root || path.startsWith(root + '/');
}

export function isSalesRouteVisible(href: string) {
  return !retiredPaths.some(root => matchesPath(href, root));
}

// 26/11/2026: sales goods issues and the receipts tied to sales (goods brought back as undelivered) are shown again.
const salesDocumentKinds = new Set<unknown>([
  'SALES_ORDER', 'ISSUE_REQUEST', 'OUTBOUND_DELIVERY',
]);
/** Receipt kinds whose old create flow (from a failed-delivery record) stays retired; their receipts are still readable. */
export function isReceiptCreateKindVisible(kind: unknown) {
  return isDocumentKindVisible(kind) && kind !== 'FAILED_DELIVERY' && (kind !== 'TRANSFER' || warehouseTransfersVisible);
}

export function isDocumentKindVisible(kind: unknown) {
  return !salesDocumentKinds.has(kind);
}

// 26/11/2026: sales goods issues raised from a customer purchase request (DIRECT) are shown again.
export function isGoodsIssueKindVisible(kind: unknown, _fulfillmentMode?: unknown) {
  return kind === 'OTHER' || kind === 'SALE' || kind === 'SUPPLIER_RETURN' || kind === 'SUPPLIER_CUSTODY_RELEASE' || (kind === 'TRANSFER' && warehouseTransfersVisible);
}

// Shortcut responses omit the document kind for mixed receipt and issue routes.
export function isOperationalShortcutVisible(href: string) {
  if (!isSalesRouteVisible(href)) return false;
  const documentId = href.split(/[/?#]/)[2] ?? '';
  if (documentId && matchesPath(href, '/goods-issues')) return /^(PXK|PXB|PXNCC|PXGH)-/i.test(documentId);
  if (documentId && matchesPath(href, '/receipts')) return /^(PNM|PNK|PNKT|PNGHTB)-/i.test(documentId);
  return true;
}
