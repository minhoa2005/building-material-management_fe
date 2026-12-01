import { describe, expect, it } from 'vitest';
import { canAccessAppRoute, routesConfig } from '@app/routes.config';

describe('adjustment routes', () => {
  it.each(['/adjustments', '/adjustments/:id'])('guards %s with stock_adjustment:read', path => {
    const route = routesConfig.find(r => r.path === path)!;
    expect(route.meta?.requiredPermission).toBe('stock_adjustment:read');
    expect(canAccessAppRoute(path, route.meta, 'owner', ['stock_adjustment:read'])).toBe(true);
    expect(canAccessAppRoute(path, route.meta, 'owner', ['stocktake:read'])).toBe(false);
  });

  it('is reachable by URL only, without a sidebar entry', () => {
    expect(routesConfig.find(r => r.path === '/adjustments')?.meta?.sidebar).toBeUndefined();
  });
});
