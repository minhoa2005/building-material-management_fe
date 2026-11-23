import { AuditOutlined, BarChartOutlined, CloudServerOutlined, DatabaseOutlined, ExportOutlined, ImportOutlined, SafetyCertificateOutlined, SettingOutlined, SwapOutlined, WarningOutlined, AppstoreOutlined } from '@ant-design/icons';
import type { MenuGroup, MenuItem } from './AppSidebar';

export const navigationCaption = (role: string) => ({
  owner: 'KHÔNG GIAN ĐIỀU HÀNH', warehouse: 'KHÔNG GIAN KHO VẬN', sales: 'KHÔNG GIAN BÁN HÀNG',
  accountant: 'KHÔNG GIAN KẾ TOÁN', admin: 'QUẢN TRỊ HỆ THỐNG',
}[role] ?? 'KHÔNG GIAN LÀM VIỆC');

// This only organizes entries that have already passed route/session permission checks.
export function groupRoleNavigation(entries: MenuGroup[], role: string): MenuGroup[] {
  entries = entries.filter(entry => !['/issue-requests', '/outbound-deliveries', '/warehouse/outbound-deliveries', '/picking-tasks', '/failed-deliveries'].includes(entry.path || ''));
  const definitions = [
    { key: 'stock', label: 'Kho & hàng hóa', icon: <DatabaseOutlined />, paths: ['/inventory', '/inventory/movements', '/products', '/lots', '/warehouses', ...(role === 'warehouse' ? ['/settings/uoms'] : [])], prefixes: [] },
    { key: 'receiving', label: role === 'accountant' ? 'Mua hàng & nhập kho' : 'Mua & nhập hàng', icon: <ImportOutlined />, paths: ['/replenishments', '/purchase-orders', '/inspections', '/receipts', '/custody-receipts', '/suppliers'], prefixes: [] },
    { key: 'outbound', label: role === 'sales' ? 'Bán hàng' : 'Xuất kho', icon: <ExportOutlined />, paths: ['/issue-requests', '/orders', '/outbound-deliveries', '/goods-issues', '/warehouse/outbound-deliveries', '/picking-tasks'], prefixes: [] },
    { key: 'movement', label: 'Di chuyển hàng', icon: <SwapOutlined />, paths: ['/location-moves', '/transfers'], prefixes: [] },
    { key: 'counting', label: 'Kiểm kê & điều chỉnh', icon: <AuditOutlined />, paths: ['/stocktake-plans', '/stocktakes', '/adjustments'], prefixes: [] },
    { key: 'returns', label: role === 'accountant' ? 'Trả hàng & đối chiếu' : 'Hàng lỗi & trả hàng', icon: <WarningOutlined />, paths: ['/defective-goods', '/returns', '/failed-deliveries', '/supplier-returns'], prefixes: [] },
    { key: 'reports', label: role === 'accountant' ? 'Báo cáo & chứng từ' : 'Báo cáo & tra cứu', icon: <BarChartOutlined />, paths: ['/external-references'], prefixes: ['/reports/'] },
    { key: 'administration', label: 'Tài khoản & phân quyền', icon: <SafetyCertificateOutlined />, paths: ['/accounts', '/roles'], prefixes: ['/accounts/', '/roles/'] },
    { key: 'settings', label: 'Cài đặt & danh mục', icon: <SettingOutlined />, paths: [], prefixes: ['/settings/'] },
    // Audit log, API catalogue and server monitoring (23/11/2026).
    { key: 'system', label: 'Quản trị hệ thống', icon: <CloudServerOutlined />, paths: ['/system/audit-logs', '/system/api-endpoints', '/system/monitor'], prefixes: ['/system/'] },
  ];
  const priorities: Record<string, string[]> = {
    owner: ['stock', 'receiving', 'outbound', 'movement', 'counting', 'returns', 'reports', 'settings', 'system', 'administration'],
    warehouse: ['stock', 'receiving', 'outbound', 'movement', 'counting', 'returns', 'reports', 'settings', 'system', 'administration'],
    sales: ['outbound', 'stock', 'receiving', 'returns', 'reports', 'movement', 'counting', 'settings', 'system', 'administration'],
    accountant: ['receiving', 'returns', 'reports', 'stock', 'outbound', 'movement', 'counting', 'settings', 'system', 'administration'],
    admin: ['administration', 'system', 'settings', 'stock', 'receiving', 'outbound', 'movement', 'counting', 'returns', 'reports'],
  };
  const order = priorities[role];
  if (order) definitions.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  const assigned = new Set<string>();
  const groups: MenuGroup[] = definitions.flatMap(definition => {
    const items = entries.filter(entry => !assigned.has(entry.key) && entry.path && (definition.paths.includes(entry.path) || definition.prefixes.some(prefix => entry.path!.startsWith(prefix))));
    items.forEach(item => assigned.add(item.key));
    const sortedItems = [...items].sort((a, b) => {
      const idxA = definition.paths.indexOf(a.path!);
      const idxB = definition.paths.indexOf(b.path!);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return 0;
    });
    return sortedItems.length ? [{ key: `${role}-${definition.key}`, label: definition.label, icon: definition.icon,
      items: sortedItems.map(item => ({ key: item.key, label: item.label, path: item.path!, badge: item.badge } satisfies MenuItem)) }] : [];
  });
  const overviewLabels: Record<string, string> = { '/owner': 'Tổng quan điều hành', '/warehouse': 'Tổng quan kho', '/sales': 'Tổng quan bán hàng' };
  const remaining = entries.filter(entry => !assigned.has(entry.key));
  const overviews = remaining.filter(entry => entry.path && overviewLabels[entry.path]).map(entry => ({ ...entry, sectionTitle: undefined, label: overviewLabels[entry.path!] }));
  const others = remaining.filter(entry => !entry.path || !overviewLabels[entry.path]);
  if (others.length) groups.push({ key: `${role}-other`, label: 'Chức năng khác', icon: <AppstoreOutlined />,
    items: others.flatMap(entry => entry.items ?? (entry.path ? [{ key: entry.key, label: entry.label, path: entry.path, badge: entry.badge }] : [])) });
  return [...overviews, ...groups];
}
