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
  expect(groupRoleNavigation(entries, 'sales')[0].label).toBe('Bán hàng & giao nhận');
  expect(groupRoleNavigation(entries, 'accountant')[0].label).toBe('Mua hàng & nhập kho');
  expect(navigationCaption('custom_auditor')).toBe('KHÔNG GIAN LÀM VIỆC');
});
