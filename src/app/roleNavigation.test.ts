import { expect, it } from 'vitest';
import type { MenuGroup } from './AppSidebar';
import { groupRoleNavigation } from './roleNavigation';
import { canAccessAppRoute, routesConfig } from './routes.config';
const flatten = (groups: MenuGroup[]) => groups.flatMap(group => group.items?.map(item => item.path) ?? (group.path ? [group.path] : []));
const allEntries: MenuGroup[] = routesConfig.filter(route => route.meta?.sidebar).map(route => ({ key: route.path, path: route.path, label: route.meta!.sidebar!.label }));
for (const {} of ['owner', 'warehouse', 'sales', 'accountant', 'admin', 'custom_auditor']) {

}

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

it('keeps customer purchase requests with warehouse issues and filters other detached Sales entries', () => {
 const paths = ['/orders', '/goods-issues', '/issue-requests', '/outbound-deliveries', '/picking-tasks', '/failed-deliveries', '/warehouse/outbound-deliveries', '/returns'];
 expect(flatten(groupRoleNavigation(paths.map(path => ({key:path,path,label:path})), 'sales'))).toEqual(['/orders', '/goods-issues', '/returns']);
});

it('shows the return inspection queue under returns and requires the matching permission pair', () => {
  const path = '/return-inspections';
  const meta = routesConfig.find(route => route.path === path)?.meta;
  const returns = groupRoleNavigation(allEntries, 'warehouse').find(group => group.key === 'warehouse-returns');
  expect(returns?.items?.some(item => item.path === path)).toBe(true);
  expect(canAccessAppRoute(path, meta, 'warehouse', ['customer_return:read', 'customer_return:inspect'])).toBe(true);
  expect(canAccessAppRoute(path, meta, 'warehouse', ['supplier_return:read', 'supplier_return:dispatch'])).toBe(true);
  expect(canAccessAppRoute(path, meta, 'sales', ['customer_return:read', 'customer_return:create'])).toBe(false);
  expect(canAccessAppRoute(path, meta, 'custom', ['customer_return:read', 'supplier_return:dispatch'])).toBe(false);
});
