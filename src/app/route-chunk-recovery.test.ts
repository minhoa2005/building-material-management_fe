import { afterEach, expect, it } from 'vitest';
import { claimRouteChunkReload } from './route-chunk-recovery';

afterEach(() => window.history.replaceState(null, ''));

it.each([
  new TypeError('Failed to fetch dynamically imported module: https://example.test/assets/ProductListPage-old.js'),
  new TypeError('error loading dynamically imported module: https://example.test/assets/auth-old.js'),
  new TypeError('Importing a module script failed.'),
  new Error('Unable to preload CSS for /assets/index-old.css'),
])('allows one reload per history entry and preserves router state for %s', error => {
  const routerState = { idx: 2, key: 'products', usr: { from: 'search' } };
  window.history.replaceState(routerState, '');

  expect(claimRouteChunkReload(error)).toBe(true);
  expect(window.history.state).toMatchObject(routerState);
  expect(claimRouteChunkReload(error)).toBe(false);

  window.history.pushState({ idx: 3, key: 'warehouses' }, '');
  expect(claimRouteChunkReload(error)).toBe(true);
});

it('leaves other exceptions to the existing route fallback', () => {
  expect(claimRouteChunkReload(new TypeError('Failed to fetch'))).toBe(false);
  expect(claimRouteChunkReload(new Error('Không lưu được sản phẩm'))).toBe(false);
  expect(window.history.state).toBeNull();
});
