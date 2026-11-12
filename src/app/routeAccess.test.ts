import { afterEach, describe, expect, it } from 'vitest';
import { canOpenRoute, routePermission } from './routeAccess';
import { canAccessAppRoute, routesConfig } from './routes.config';
afterEach(() => localStorage.clear());
describe('connected route permissions', () => {
    it('accepts custom roles with server grants and denies missing grants', () => { localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'custom_picker', permissions: ['picking_task:read'] })); expect(canOpenRoute('/picking-tasks/id', ['warehouse'], 'custom_picker')).toBe(true); expect(canOpenRoute('/orders', ['sales'], 'custom_picker')).toBe(false); });
    it('does not grant a warehouse role access without its current permissions', () => { localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', permissions: [] })); expect(canOpenRoute('/picking-tasks', ['warehouse'], 'warehouse')).toBe(false); });
    it('distinguishes order create, outbound aliases, reporting and stocktake reads', () => { expect(routePermission('/orders/create')).toBe('sales_order:create'); expect(routePermission('/warehouse/outbound-deliveries/id')).toBe('outbound_delivery:read'); expect(routePermission('/reports/stock-balance')).toBe('report:read'); expect(routePermission('/stocktakes/id')).toBe('stocktake:read'); });
});

it('uses the receipt kind grants declared on the route', () => {
  const path = '/receipts/create';
  const meta = routesConfig.find((route) => route.path === path)?.meta;
  expect(meta?.anyPermissions).toBeDefined();
  for (const permission of ['stock_transfer:receive', 'customer_return:post', 'failed_delivery:post']) {
    expect(canAccessAppRoute(path, meta, 'warehouse', [permission])).toBe(true);
  }
  expect(canAccessAppRoute(path, meta, 'warehouse', ['goods_receipt_inspection:read'])).toBe(false);
});
