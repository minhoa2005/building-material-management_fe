import { describe, expect, it } from 'vitest';
import { canAccessAppRoute, routesConfig } from '@app/routes.config';

// Route guards follow the owner-confirmed report-group mapping (UC-113):
// OWNER all groups, ACCOUNTANT purchases/receipts, WAREHOUSE stock, transfer, stocktake and adjustment groups.
const reportRoutes = routesConfig.filter(route => route.path.startsWith('/reports/') && route.lazyComponent);
const allow = (path: string, role: string) => {
  const route = routesConfig.find(r => r.path === path)!;
  return canAccessAppRoute(path, route.meta, role, ['report:read']);
};

describe('operational report routes', () => {
  it('declares the report routes under test', () => {
    expect(reportRoutes.map(r => r.path)).toEqual(expect.arrayContaining([
      '/reports/stock-balance',
      '/reports/transfer',
      '/reports/inventory-by-lot-location',
      '/reports/stocktake-adjustment',
      '/reports/purchase-receipt',
    ]));
  });

  it.each([
    '/reports/stock-balance',
    '/reports/transfer',
    '/reports/inventory-by-lot-location',
    '/reports/stocktake-adjustment',
  ])('lets Owner and Warehouse Staff open %s but not the Accountant', path => {
    expect(allow(path, 'owner')).toBe(true);
    expect(allow(path, 'warehouse')).toBe(true);
    expect(allow(path, 'accountant')).toBe(false);
    expect(allow(path, 'sales')).toBe(false);
  });

  it('lets Owner and Accountant open the purchase and receipt report but not Warehouse Staff', () => {
    expect(allow('/reports/purchase-receipt', 'owner')).toBe(true);
    expect(allow('/reports/purchase-receipt', 'accountant')).toBe(true);
    expect(allow('/reports/purchase-receipt', 'warehouse')).toBe(false);
    expect(allow('/reports/purchase-receipt', 'sales')).toBe(false);
  });
});
