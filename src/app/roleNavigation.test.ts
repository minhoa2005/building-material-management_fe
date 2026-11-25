import { expect, it } from 'vitest';
import type { MenuGroup } from './AppSidebar';
import { groupRoleNavigation, navigationCaption } from './roleNavigation';
import { routesConfig } from './routes.config';
const flatten = (groups: MenuGroup[]) => groups.flatMap(group => group.items?.map(item => item.path) ?? (group.path ? [group.path] : []));
const allEntries: MenuGroup[] = routesConfig.filter(route => route.meta?.sidebar).map(route => ({ key: route.path, path: route.path, label: route.meta!.sidebar!.label }));
for (const role of ['owner', 'warehouse', 'sales', 'accountant', 'admin', 'custom_auditor']) {
  it(`preserves each authorized sidebar entry exactly once for ${role}`, () => {
    const groups = groupRoleNavigation(allEntries, role);
    expect(flatten(groups).sort()).toEqual(allEntries.map(entry => entry.path!).sort());
    expect(new Set(flatten(groups)).size).toBe(allEntries.length);
    expect(groups.filter(group => !group.path).every(group => !!group.items?.length)).toBe(true);
    expect(groups.every(group => !group.sectionTitle)).toBe(true);
  });
  it(`never adds hidden entries and keeps new routes grouped for ${role}`, () => {
    const allowed: MenuGroup[] = [{ key: 'accounts', path: '/accounts', label: 'Tài khoản' }, { key: 'future', path: '/future-console', label: 'Chức năng mới' }];
    const groups = groupRoleNavigation(allowed, role);
    expect(flatten(groups).sort()).toEqual(['/accounts', '/future-console']);
    expect(groups.every(group => !!group.items?.length)).toBe(true);
    expect(groupRoleNavigation([], role)).toEqual([]);
  });
}
it('prioritizes daily workflows per role without duplicating units or account subroutes', () => {
  const entries: MenuGroup[] = ['/orders', '/purchase-orders', '/accounts', '/accounts/roles', '/settings/uoms'].map(path => ({ key: path, path, label: path }));
  expect(groupRoleNavigation(entries, 'admin')[0].label).toBe('Tài khoản & phân quyền');
  expect(groupRoleNavigation(entries, 'sales')[0].label).toBe('Bán hàng & xuất kho');
  expect(groupRoleNavigation(entries, 'accountant')[0].label).toBe('Mua hàng & nhập kho');
  expect(navigationCaption('custom_auditor')).toBe('KHÔNG GIAN LÀM VIỆC');
});

it('groups and orders purchasing and inbound items by workflow', () => {
  const inboundPaths = ['/replenishments', '/purchase-orders', '/inspections', '/receipts', '/custody-receipts', '/suppliers'];
  const entries: MenuGroup[] = [...inboundPaths].reverse().map(path => ({ key: path, path, label: path }));

  const ownerGroups = groupRoleNavigation(entries, 'owner');
  const ownerReceiving = ownerGroups.find(g => g.key === 'owner-receiving');
  expect(ownerReceiving?.label).toBe('Mua & nhập hàng');
  expect(ownerReceiving?.items?.map(i => i.path)).toEqual(inboundPaths);
  expect(ownerGroups.some(g => g.key === 'owner-other')).toBe(false);

  const warehouseGroups = groupRoleNavigation(entries, 'warehouse');
  const warehouseReceiving = warehouseGroups.find(g => g.key === 'warehouse-receiving');
  expect(warehouseReceiving?.label).toBe('Mua & nhập hàng');
  expect(warehouseReceiving?.items?.map(i => i.path)).toEqual(inboundPaths);
  expect(warehouseGroups.some(g => g.key === 'warehouse-other')).toBe(false);

  const accountantGroups = groupRoleNavigation(entries, 'accountant');
  const accountantReceiving = accountantGroups.find(g => g.key === 'accountant-receiving');
  expect(accountantReceiving?.label).toBe('Mua hàng & nhập kho');
  expect(accountantReceiving?.items?.map(i => i.path)).toEqual(inboundPaths);
  expect(accountantGroups.some(g => g.key === 'accountant-other')).toBe(false);
});

it('ensures all sidebar routes are classified into proper categories with nothing in other functions', () => {
  for (const role of ['owner', 'warehouse', 'accountant', 'admin']) {
    const groups = groupRoleNavigation(allEntries, role);
    const otherGroup = groups.find(g => g.key === `${role}-other`);
    expect(otherGroup).toBeUndefined();
  }
});


it('hides the mock issue-request screen but lists delivery workflows (scope FE-06, 25/11/2026)', () => {
 const paths = ['/orders', '/goods-issues', '/issue-requests', '/outbound-deliveries', '/picking-tasks', '/failed-deliveries', '/warehouse/outbound-deliveries'];
 expect(flatten(groupRoleNavigation(paths.map(path => ({key:path,path,label:path})), 'sales'))).toEqual(['/orders', '/outbound-deliveries', '/goods-issues', '/picking-tasks', '/failed-deliveries']);
});
