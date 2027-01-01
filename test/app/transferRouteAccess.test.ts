import { afterEach, describe, expect, it, vi } from 'vitest';

async function routes(visible?: 'true' | 'false') {
  vi.resetModules();
  if (visible) vi.stubEnv('VITE_WAREHOUSE_TRANSFERS_VISIBLE', visible);
  const config = await import('@app/routes.config');
  const meta = (path: string) => {
    const found = config.routesConfig.find(route => route.path === path);
    if (!found) throw new Error('route ' + path);
    return found.meta;
  };
  return { open: (path: string, role: string | undefined, permissions: string[]) => config.canAccessAppRoute(path, meta(path), role, permissions) };
}
const WAREHOUSE = ['stock_transfer:read', 'stock_transfer:receive'];

afterEach(() => { vi.unstubAllEnvs(); });

describe('chi tiết chuyển kho /transfers/:id', () => {
  it('mặc định ẩn kể cả với thủ kho có quyền (quyết định 08/12/2026)', async () => {
    const { open } = await routes();
    expect(open('/transfers/:id', 'warehouse', WAREHOUSE)).toBe(false);
    expect(open('/transfers', 'warehouse', WAREHOUSE)).toBe(false);
  });
  it('cờ tắt tường minh: vẫn ẩn', async () => {
    const { open } = await routes('false');
    expect(open('/transfers/:id', 'owner', WAREHOUSE)).toBe(false);
  });
  it('cờ bật: vẫn chặn dù có quyền cất hàng', async () => {
    const { open } = await routes('true');
    expect(open('/transfers/:id', 'warehouse', WAREHOUSE)).toBe(false);
    expect(open('/transfers/:id', 'owner', ['stock_transfer:read'])).toBe(false);
  });
  it('cờ bật: thiếu stock_transfer:read thì bị chặn ở mọi vai trò', async () => {
    const { open } = await routes('true');
    expect(open('/transfers/:id', 'warehouse', ['stock_transfer:receive'])).toBe(false);
    expect(open('/transfers/:id', 'owner', [])).toBe(false);
    expect(open('/transfers/:id', undefined, [])).toBe(false);
    expect(open('/transfers/:id', 'sales', ['stock_transfer:read'])).toBe(false);
  });
});

describe('cất hàng nội kho không phụ thuộc cờ', () => {
  for (const visible of [undefined, 'true'] as const) {
    it(`/putaways và /transfer-tasks/:id (cờ ${visible ?? 'mặc định'})`, async () => {
      const { open } = await routes(visible);
      expect(open('/putaways', 'warehouse', WAREHOUSE)).toBe(true);
      expect(open('/transfer-tasks/:id', 'warehouse', WAREHOUSE)).toBe(true);
      expect(open('/transfer-tasks/:id', 'warehouse', ['stock_transfer:read'])).toBe(false);
      expect(open('/transfer-tasks/:id', 'warehouse', ['stock_transfer:receive'])).toBe(false);
    });
  }
});
