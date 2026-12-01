import { afterEach, expect, it } from 'vitest';
import { canAccessAppRoute, routesConfig } from '@app/routes.config';
afterEach(() => localStorage.clear());
it('restricts opening stock to Owner even when other roles have stale grants', () => {
  for (const [path, perm] of [
    ['/settings/opening-stocks', 'opening_stock:read'],
    ['/settings/opening-stocks/new', 'opening_stock:create'],
    ['/settings/opening-stocks/:id', 'opening_stock:read'],
  ] as const) {
    const meta = routesConfig.find(route => route.path === path)?.meta;
    expect(canAccessAppRoute(path, meta, 'owner', [perm])).toBe(true);
    for (const role of ['warehouse', 'sales', 'accountant', 'admin', 'custom']) expect(canAccessAppRoute(path, meta, role, [perm])).toBe(false);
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
