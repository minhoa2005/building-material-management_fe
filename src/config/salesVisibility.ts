/**
 * 08/12/2026: the user asked to hide the warehouse transfer (BF04 request) screens for now ("Tạm ẩn chức năng Chuyển kho").
 * 09/12/2026: the switch is configuration, still off by default; VITE_WAREHOUSE_TRANSFERS_VISIBLE=true shows them again.
 * Showing them does not grant access: /transfers routes still need stock_transfer:read (routeAccess.ts),
 * and the API checks permission and warehouse scope. Putaway (/putaways, /transfer-tasks/:id) is not affected.
 */
export const warehouseTransfersVisible = import.meta.env.VITE_WAREHOUSE_TRANSFERS_VISIBLE === 'true';

const salesPaths = [
  '/sales', '/sales-orders', '/outbound-deliveries', '/picking-tasks', '/issue-requests',
  '/warehouse/sales-orders', '/warehouse/outbound-deliveries', '/failed-deliveries',
];

function matchesPath(href: string, root: string) {
  const path = href.split(/[?#]/, 1)[0].toLowerCase();
  return path === root || path.startsWith(root + '/');
}

export function isSalesRouteVisible(href: string) {
  return (warehouseTransfersVisible || !matchesPath(href, '/transfers')) && !salesPaths.some(root => matchesPath(href, root));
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
  return kind === 'OTHER' || kind === 'SALE' || kind === 'SUPPLIER_RETURN' || kind === 'SUPPLIER_CUSTODY_RELEASE' || kind === 'TRANSFER';
}

// Shortcut responses omit the document kind for mixed receipt and issue routes.
export function isOperationalShortcutVisible(href: string) {
  if (!isSalesRouteVisible(href)) return false;
  const documentId = href.split(/[/?#]/)[2] ?? '';
  if (matchesPath(href, '/goods-issues')) return /^(PXK|PXB|PXNCC|PXGH)-/i.test(documentId);
  if (matchesPath(href, '/receipts')) return /^(PNM|PNK|PNKT|PNGHTB|PN%C4%90C|PNĐC)-/i.test(documentId);
  return true;
}
