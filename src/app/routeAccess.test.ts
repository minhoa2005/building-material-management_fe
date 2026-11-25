import { afterEach, describe, expect, it } from 'vitest';
import { canOpenRoute, routePermission } from './routeAccess';
import { canAccessAppRoute, routesConfig } from './routes.config';
afterEach(() => localStorage.clear());
it('restricts opening stock to Owner even when other roles have stale grants', () => {
  for (const path of ['/settings/opening-stocks', '/settings/opening-stocks/:id']) {
    const meta = routesConfig.find(route => route.path === path)?.meta;
    expect(canAccessAppRoute(path, meta, 'owner', ['opening_stock:read'])).toBe(true);
    for (const role of ['warehouse', 'sales', 'accountant', 'admin', 'custom']) expect(canAccessAppRoute(path, meta, role, ['opening_stock:read'])).toBe(false);
  }
});
describe('connected route permissions', () => {
    it('uses Goods Issue grants independently from outbound delivery grants', () => {
        expect(routePermission('/goods-issues')).toBe('goods_issue:read');
        expect(routePermission('/goods-issues/create')).toBe('goods_issue:create');
        expect(canOpenRoute('/goods-issues/id', undefined, 'custom', ['goods_issue:read'])).toBe(true);
        expect(canOpenRoute('/goods-issues/id', undefined, 'warehouse', ['outbound_delivery:read'])).toBe(false);
    });
    it('accepts custom roles with server grants and denies missing grants', () => { localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'custom_picker', permissions: ['picking_task:read'] })); expect(canOpenRoute('/picking-tasks/id', ['warehouse'], 'custom_picker')).toBe(true); expect(canOpenRoute('/orders', ['sales'], 'custom_picker')).toBe(false); });
    it('does not grant a warehouse role access without its current permissions', () => { localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', permissions: [] })); expect(canOpenRoute('/picking-tasks', ['warehouse'], 'warehouse')).toBe(false); });
    it('distinguishes order create, outbound aliases, reporting and stocktake reads', () => { expect(routePermission('/orders/create')).toBe('sales_order:create'); expect(routePermission('/warehouse/outbound-deliveries/id')).toBe('outbound_delivery:read'); expect(routePermission('/reports/stock-balance')).toBe('report:read'); expect(routePermission('/stocktakes/id')).toBe('stocktake:read'); });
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
it('opens issue creation for transfer dispatch grants without granting unrelated issue actions', () => {
  const path='/goods-issues/create',meta=routesConfig.find(route=>route.path===path)?.meta;
  expect(canAccessAppRoute(path,meta,'custom',['stock_transfer:dispatch'])).toBe(true);
  expect(canAccessAppRoute(path,meta,'warehouse',['stock_transfer:read'])).toBe(false);
  expect(canAccessAppRoute(path,meta,'warehouse',[])).toBe(false);
});
it('requires transfer read and destination receiving grants to open the putaway workspace',()=>{
  for(const path of ['/transfer-tasks/:id','/receipts/:id/putaway']){
    const meta=routesConfig.find(route=>route.path===path)?.meta;
    expect(canAccessAppRoute(path,meta,'custom',['stock_transfer:read','stock_transfer:receive'])).toBe(true);
    expect(canAccessAppRoute(path,meta,'warehouse',['stock_transfer:read','stock_transfer:dispatch'])).toBe(false);
  }
});
