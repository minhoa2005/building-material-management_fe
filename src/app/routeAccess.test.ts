import { afterEach, expect, it } from 'vitest';
import { canAccessAppRoute, routesConfig } from './routes.config';
afterEach(() => localStorage.clear());
it('restricts opening stock to Owner even when other roles have stale grants', () => {
  for (const path of ['/settings/opening-stocks', '/settings/opening-stocks/:id']) {
    const meta = routesConfig.find(route => route.path === path)?.meta;
    expect(canAccessAppRoute(path, meta, 'owner', ['opening_stock:read'])).toBe(true);
    for (const role of ['warehouse', 'sales', 'accountant', 'admin', 'custom']) expect(canAccessAppRoute(path, meta, role, ['opening_stock:read'])).toBe(false);
  }
});

it('uses the receipt kind grants declared on the route', () => {
  const path = '/receipts/create';
  const meta = routesConfig.find((route) => route.path === path)?.meta;
  expect(meta?.anyPermissions).toBeDefined();
  for (const permission of ['stock_transfer:receive', 'goods_receipt_other:create', 'customer_return:post']) {
    expect(canAccessAppRoute(path, meta, 'warehouse', [permission])).toBe(true);
  }
  expect(canAccessAppRoute(path, meta, 'warehouse', ['failed_delivery:post'])).toBe(false);
  expect(canAccessAppRoute(path, meta, 'warehouse', ['goods_receipt_inspection:read'])).toBe(false);
});
