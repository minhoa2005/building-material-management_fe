const salesPaths = [
  '/sales', '/sales-orders', '/outbound-deliveries', '/picking-tasks', '/issue-requests',
  '/warehouse/sales-orders', '/warehouse/outbound-deliveries', '/failed-deliveries',
];

function matchesPath(href: string, root: string) {
  const path = href.split(/[?#]/, 1)[0].toLowerCase();
  return path === root || path.startsWith(root + '/');
}

export function isSalesRouteVisible(href: string) {
  return !salesPaths.some(root => matchesPath(href, root));
}

const salesDocumentKinds = new Set<unknown>([
  'SALES_ORDER', 'ISSUE_REQUEST', 'OUTBOUND_DELIVERY', 'GI_SALE',
  'FAILED_DELIVERY', 'HISTORICAL_DELIVERY',
]);

export function isDocumentKindVisible(kind: unknown) {
  return !salesDocumentKinds.has(kind);
}

// 26/11/2026: sales goods issues raised from a customer purchase request (DIRECT) are shown again.
export function isGoodsIssueKindVisible(kind: unknown, _fulfillmentMode?: unknown) {
  return kind === 'OTHER' || kind === 'SALE';
}

// Shortcut responses omit the document kind for mixed receipt and issue routes.
export function isOperationalShortcutVisible(href: string) {
  if (!isSalesRouteVisible(href)) return false;
  const documentId = href.split(/[/?#]/)[2] ?? '';
  if (matchesPath(href, '/goods-issues')) return /^PXK-/i.test(documentId);
  if (matchesPath(href, '/receipts')) return /^(PNM|PNK|PNKT|PN%C4%90C|PNĐC)-/i.test(documentId);
  return true;
}
