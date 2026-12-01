import { expect, it } from 'vitest';

it('removes Sales routes and shortcuts while preserving warehouse routes after Sales is detached', async () => {
  const { routesConfig, canAccessAppRoute, getFirstSidebarRouteForRole } = await import('@app/routes.config');
  const { isGoodsIssueKindVisible, isOperationalShortcutVisible, isDocumentKindVisible, isReceiptCreateKindVisible } = await import('@config/salesVisibility');
  const routePaths = routesConfig.map(route => route.path);
  for (const path of ['/sales', '/outbound-deliveries', '/picking-tasks', '/issue-requests', '/failed-deliveries', '/warehouse/sales-orders/:id', '/warehouse/outbound-deliveries/:id']) {
    expect(routePaths).not.toContain(path);
  }
  // 26/11/2026: customer purchase requests (/orders) are attached again.
  expect(routePaths).toEqual(expect.arrayContaining(['/orders', '/orders/create', '/orders/:id']));
  expect(canAccessAppRoute('/orders/123', undefined, 'sales', ['sales_order:read'])).toBe(true);
  expect(canAccessAppRoute('/orders/123', undefined, 'sales', [])).toBe(false);
  expect(getFirstSidebarRouteForRole('sales', ['sales'], ['inventory:read'])).toBe('/inventory');
  expect(getFirstSidebarRouteForRole('sales', ['sales'], ['sales_order:read'])).toBe('/orders');
  expect(routePaths).toEqual(expect.arrayContaining(['/transfers', '/goods-issues/create', '/receipts/create', '/supplier-returns', '/returns', '/returns/create', '/returns/:id']));
  const request = routesConfig.find(route => route.path === '/returns/create');
  expect(canAccessAppRoute('/returns/create', request?.meta, 'sales', ['customer_return:create'])).toBe(true);
  expect(canAccessAppRoute('/returns/create', request?.meta, 'warehouse', ['customer_return:inspect'])).toBe(false);
  const receipt = routesConfig.find(route => route.path === '/receipts/:id');
  expect(canAccessAppRoute('/receipts/PNKT-K1-261125-000001', receipt?.meta, 'warehouse', ['customer_return:read'])).toBe(true);
  const receipts = routesConfig.find(route => route.path === '/receipts/create');
  expect(canAccessAppRoute('/receipts/create', receipts?.meta, 'warehouse', ['customer_return:post'])).toBe(true);
  expect(canAccessAppRoute('/receipts/create', receipts?.meta, 'warehouse', ['stock_transfer:receive'])).toBe(true);
  expect(isGoodsIssueKindVisible('SALE')).toBe(true);
  expect(isGoodsIssueKindVisible('SALE', 'DIRECT')).toBe(true);
  expect(isGoodsIssueKindVisible('OTHER')).toBe(true);
  expect(isDocumentKindVisible('FAILED_DELIVERY')).toBe(true);
  expect(isReceiptCreateKindVisible('FAILED_DELIVERY')).toBe(false);
  expect(isReceiptCreateKindVisible('CUSTOMER_RETURN')).toBe(true);
  expect(isDocumentKindVisible('PURCHASE')).toBe(true);
  expect(isDocumentKindVisible('CUSTOMER_RETURN')).toBe(true);
  expect(isDocumentKindVisible('HISTORICAL_DELIVERY')).toBe(true);
  expect(isDocumentKindVisible('SALES_ORDER')).toBe(false);
  expect(isOperationalShortcutVisible('/orders/123?tab=items')).toBe(true);
  expect(isOperationalShortcutVisible('/goods-issues/PXB-K1-261125-000001')).toBe(true);
  expect(isOperationalShortcutVisible('/goods-issues/PXK-K1-261125-000001')).toBe(true);
  expect(isOperationalShortcutVisible('/receipts/PNGHTB-K1-261125-000001')).toBe(true);
  expect(isOperationalShortcutVisible('/receipts/PNM-K1-261125-000001')).toBe(true);
  expect(isOperationalShortcutVisible('/receipts/PNKT-K1-261125-000001')).toBe(true);
  expect(isOperationalShortcutVisible('/returns/return-1')).toBe(true);
});
