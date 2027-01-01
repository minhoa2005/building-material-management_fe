import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

type Role = 'owner' | 'sales' | 'warehouse' | 'accountant' | 'admin';
type Routes = typeof import('@app/routes.config');

const businessRoles: Role[] = ['owner', 'sales', 'warehouse', 'accountant'];
const allRoles: Role[] = [...businessRoles, 'admin'];
const inventoryRoles: Role[] = ['owner', 'warehouse'];
const purchasingRoles: Role[] = ['owner', 'warehouse', 'accountant'];
const customerRequestRoles: Role[] = ['owner', 'sales', 'accountant'];

// Use the BE source catalogue so the test exercises the grants issued by a real login.
const require = createRequire(resolve('package.json'));
const { ROLE_PERMISSIONS } = require(resolve('../be/src/config/permissions.js'));
const permissions = Object.fromEntries(allRoles.map(role => [role, ROLE_PERMISSIONS[role.toUpperCase()]])) as Record<Role, string[]>;

interface MenuExpectation {
  path: string;
  visibleTo: Role[];
}

// Target matrix in PLAN_phan_quyen_menu_WMSD_2027-01-01.md.
const menu: MenuExpectation[] = [
  { path: '/owner', visibleTo: ['owner'] },
  { path: '/warehouse', visibleTo: ['warehouse']},
  { path: '/accountant', visibleTo: ['owner', 'accountant'] },
  { path: '/products', visibleTo: businessRoles },
  { path: '/lots', visibleTo: inventoryRoles },
  { path: '/warehouses', visibleTo: inventoryRoles },
  { path: '/inventory', visibleTo: businessRoles },
  { path: '/inventory/movements', visibleTo: purchasingRoles },
  { path: '/inventory/stock-alerts', visibleTo: inventoryRoles },
  { path: '/settings/opening-stocks', visibleTo: ['owner'] },
  { path: '/settings/uoms', visibleTo: [] },
  { path: '/replenishments', visibleTo: customerRequestRoles },
  { path: '/suppliers', visibleTo: ['owner', 'accountant'] },
  { path: '/purchase-orders', visibleTo: purchasingRoles },
  { path: '/inspections', visibleTo: purchasingRoles },
  { path: '/receipts', visibleTo: businessRoles },
  { path: '/custody-receipts', visibleTo: purchasingRoles },
  { path: '/supplier-returns', visibleTo: purchasingRoles },
  { path: '/returns', visibleTo: businessRoles },
  { path: '/return-inspections', visibleTo: ['warehouse'] },
  { path: '/defective-goods', visibleTo: [] },
  { path: '/location-moves', visibleTo: inventoryRoles },
  { path: '/putaways', visibleTo: ['warehouse'] },
  { path: '/transfers', visibleTo: [] },
  { path: '/stocktake-plans', visibleTo: inventoryRoles },
  { path: '/stocktakes', visibleTo: inventoryRoles },
  { path: '/delivery-calendar', visibleTo: businessRoles },
  { path: '/orders', visibleTo: customerRequestRoles},
  { path: '/goods-issues', visibleTo: businessRoles },
  { path: '/sales-delivery', visibleTo: [] },
  { path: '/delivery-schedules', visibleTo: []},
  { path: '/delivery-orders', visibleTo: []},
  { path: '/reports/stock-balance', visibleTo: purchasingRoles},
  { path: '/reports/transfer', visibleTo: []},
  { path: '/reports/inventory-by-lot-location', visibleTo: []},
  { path: '/reports/stocktake-adjustment', visibleTo: []},
  { path: '/reports/purchase-receipt', visibleTo: []},
  { path: '/external-references', visibleTo: ['accountant'] },
  { path: '/accounts', visibleTo: ['admin'] },
  { path: '/system/audit-logs', visibleTo: ['owner', 'admin'] },
  { path: '/system/monitor', visibleTo: ['admin'] },
  { path: '/system/settings', visibleTo: ['owner', 'admin'] },
];

let routes: Routes;

beforeAll(async () => {
  vi.stubEnv('VITE_WAREHOUSE_TRANSFERS_VISIBLE', 'false');
  routes = await import('@app/routes.config');
});

afterEach(() => {
  // The main module has already evaluated its flag. Any test importing a
  // second variant must reset the module cache before setting its own flag.
  vi.unstubAllEnvs();
});

function canOpen(config: Routes, path: string, role: Role, grants = permissions[role]) {
  const route = config.routesConfig.find(item => item.path === path);
  return Boolean(route && config.canAccessAppRoute(path, route.meta, role, grants));
}

describe('ma trận menu và quyền mở tuyến', () => {
  it('có kỳ vọng cho mọi mục menu được khai báo', () => {
    const coveredPaths = new Set(menu.map(({ path }) => path));
    const uncovered = routes.routesConfig
      .filter(route => route.meta?.sidebar && !coveredPaths.has(route.path))
      .map(route => route.path);
    expect(uncovered).toEqual([]);
  });

  for (const { path, visibleTo } of menu) {
    for (const role of allRoles) {
      const expected = visibleTo.includes(role);
      it(`${role} ${expected ? 'được vào' : 'bị chặn ở'} ${path}`, () => {
        const route = routes.routesConfig.find(item => item.path === path);
        const allowed = canOpen(routes, path, role);
        expect(allowed).toBe(expected);
        expect(Boolean(route?.meta?.sidebar) && allowed).toBe(expected);
      });
    }
  }
});

describe('đích sau đăng nhập', () => {
  it.each([
    ['owner', '/owner'],
    ['warehouse', '/warehouse'],
    ['accountant', '/accountant'],
    ['admin', '/accounts'],
  ] as const)('đưa %s tới %s khi có đủ quyền', (role, path) => {
    const landing = routes.getFirstSidebarRouteForRole(role, [role], permissions[role]);
    expect(landing).toBe(path);
    expect(canOpen(routes, landing, role)).toBe(true);
  });

  it('đưa bán hàng vào Yêu cầu khách sau khi nối lại chức năng', () => {
    expect(routes.getFirstSidebarRouteForRole('sales', ['sales'], permissions.sales)).toBe('/orders');
  });

  it('giữ Phiếu xuất kho là đích dự phòng nếu đây là quyền đọc duy nhất', () => {
    expect(routes.getFirstSidebarRouteForRole('sales', ['sales'], ['goods_issue:read'])).toBe('/goods-issues');
  });

  it('không chọn vai trò quản trị khi phiên thiếu hoặc sai vai trò', () => {
    expect(routes.getFirstSidebarRouteForRole(undefined, [], [])).toBe('/login');
    expect(routes.getFirstSidebarRouteForRole('bad-role', ['admin'], ['user:read'])).toBe('/login');
  });

  it('về Hồ sơ khi phiên quản trị không có quyền menu', () => {
    expect(routes.getFirstSidebarRouteForRole('admin', ['admin'], [])).toBe('/profile');
  });

  it('chọn mục được phép khi đích ưu tiên của quản trị thiếu quyền', () => {
    expect(routes.getFirstSidebarRouteForRole('admin', ['admin'], ['system_setting:read'])).toBe('/system/settings');
  });
});

describe('quyền chi tiết và nhóm quyền', () => {
  it('Tổng quan kho yêu cầu quyền xem tồn của Nhân viên kho', () => {
    expect(canOpen(routes, '/warehouse', 'warehouse', [])).toBe(false);
  });

  it('Kế toán dùng quyền biến động tồn để xem chi tiết', () => {
    expect(canOpen(routes, '/inventory/movements/:id', 'accountant')).toBe(true);
    expect(canOpen(routes, '/inventory/movements/:id', 'accountant', ['inventory:read'])).toBe(false);
  });

  it('Nhân viên kho có quyền tạo vào được form kiểm nhận', () => {
    expect(canOpen(routes, '/inspections/create', 'warehouse')).toBe(true);
  });

  for (const role of ['owner', 'accountant'] as const) {
    it(`chặn ${role} khỏi form tạo kiểm nhận khi chỉ có quyền đọc`, () => {
      expect(canOpen(routes, '/inspections/create', role)).toBe(false);
    });
  }

  it.each([
    [['customer_return:read', 'customer_return:inspect'], true],
    [['supplier_return:read', 'supplier_return:dispatch'], true],
    [['customer_return:read', 'supplier_return:dispatch'], false],
    [['customer_return:read', 'supplier_return:read'], false],
  ] satisfies [string[], boolean][])('kiểm hàng trả với nhóm quyền %j', (grants, allowed) => {
    expect(canOpen(routes, '/return-inspections', 'warehouse', grants)).toBe(allowed);
  });

  it.each(['/putaways', '/transfer-tasks/:id', '/receipts/:id/putaway'])(
    '%s cần cả quyền xem và xác nhận cất hàng',
    path => {
      expect(canOpen(routes, path, 'warehouse')).toBe(true);
      expect(canOpen(routes, path, 'warehouse', ['stock_transfer:read'])).toBe(false);
      expect(canOpen(routes, path, 'warehouse', ['stock_transfer:receive'])).toBe(false);
    },
  );

  it('cờ FE không mở Chuyển kho trên cặp BE một kho', async () => {
    vi.resetModules();
    vi.stubEnv('VITE_WAREHOUSE_TRANSFERS_VISIBLE', 'true');
    const enabled = await import('@app/routes.config');
    expect(canOpen(enabled, '/putaways', 'warehouse')).toBe(true);
    expect(canOpen(enabled, '/transfers/:id', 'warehouse')).toBe(false);
  });
});

describe('kiểm tra đích của lối tắt', () => {
  it('khớp tuyến tạo trước tuyến chi tiết và bảo toàn query, hash', () => {
    expect(routes.accessibleAppHref('/orders/create', 'owner', permissions.owner)).toBeUndefined();
    expect(routes.accessibleAppHref('/customer-requests/CRQ-01?source=search#detail', 'owner', permissions.owner))
      .toBe('/orders/CRQ-01?source=search#detail');
  });

  it('kiểm tra trang đích của alias và từ chối đích ngoài ứng dụng', () => {
    expect(routes.accessibleAppHref('/accounts/roles', 'owner', permissions.owner)).toBeUndefined();
    expect(routes.accessibleAppHref('/accounts/roles', 'admin', permissions.admin)).toBe('/accounts/roles');
    expect(routes.accessibleAppHref('//other-host/orders', 'owner', permissions.owner)).toBeUndefined();
  });

  it('chỉ mở lịch khi phiên có quyền đọc ít nhất một loại chứng từ', () => {
    expect(routes.accessibleAppHref('/delivery-calendar?day=2027-02-10', 'warehouse', ['goods_issue:read']))
      .toBe('/delivery-calendar?day=2027-02-10');
    expect(routes.accessibleAppHref('/delivery-calendar', 'warehouse', ['inventory:read'])).toBeUndefined();
  });

  it('kiểm tra quyền của loại phiếu nhập được chọn', () => {
    const grants = ['goods_receipt_other:create'];
    expect(routes.accessibleAppHref('/receipts/create?kind=CUSTOMER_RETURN', 'warehouse', grants)).toBeUndefined();
    expect(routes.accessibleAppHref('/receipts/create?kind=OTHER', 'warehouse', grants)).toBe('/receipts/create?kind=OTHER');
  });
});
