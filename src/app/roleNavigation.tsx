import {
  AppstoreOutlined,
  AuditOutlined,
  BarChartOutlined,
  DatabaseOutlined,
  ExportOutlined,
  ImportOutlined,
  RollbackOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import type { MenuGroup, MenuItem } from './AppSidebar';

export const navigationCaption = (role: string) => ({
  owner: 'Không gian điều hành', warehouse: 'Không gian kho vận', sales: 'Không gian làm việc',
  accountant: 'Không gian kế toán', admin: 'Quản trị hệ thống',
}[role] ?? 'KHÔNG GIAN LÀM VIỆC');

// This only organizes entries that have already passed route/session permission checks.
export function groupRoleNavigation(entries: MenuGroup[], role: string): MenuGroup[] {
  const definitions = [
    {
      key: 'receiving',
      label: role === 'accountant' ? 'Mua hàng & nhập kho' : 'Nhập hàng',
      icon: <ImportOutlined />,
      paths: ['/replenishments', '/purchase-orders', '/inspections', '/receipts', '/putaways', '/custody-receipts'],
      prefixes: [],
    },
    {
      key: 'outbound',
      label: role === 'sales' ? 'Bán hàng' : 'Xuất hàng',
      icon: <ExportOutlined />,
      paths: ['/orders', '/goods-issues'],
      prefixes: [],
    },
    {
      key: 'returns',
      label: 'Trả hàng',
      icon: <RollbackOutlined />,
      paths: ['/returns', '/supplier-returns', '/return-inspections'],
      prefixes: [],
    },
    {
      key: 'stock',
      label: 'Tồn kho',
      icon: <DatabaseOutlined />,
      paths: ['/inventory', '/inventory/movements', '/inventory/stock-alerts', '/location-moves'],
      prefixes: [],
    },
    {
      key: 'counting',
      label: 'Kiểm kê',
      icon: <AuditOutlined />,
      paths: ['/stocktake-plans', '/stocktakes'],
      prefixes: [],
    },
    {
      key: 'catalog',
      label: 'Danh mục',
      icon: <AppstoreOutlined />,
      paths: ['/products', '/lots', '/suppliers', '/warehouses', '/settings/opening-stocks'],
      prefixes: ['/settings/'],
    },
    {
      key: 'reports',
      label: 'Báo cáo',
      icon: <BarChartOutlined />,
      paths: ['/external-references'],
      prefixes: ['/reports/'],
    },
    {
      key: 'administration',
      label: 'Quản trị',
      icon: <SafetyCertificateOutlined />,
      paths: ['/accounts', '/system/settings', '/system/audit-logs', '/system/monitor'],
      prefixes: ['/accounts/', '/system/'],
    },
  ];
  const priorities: Record<string, string[]> = {
    sales: ['outbound', 'returns', 'stock', 'catalog', 'receiving', 'counting', 'reports', 'administration'],
    accountant: ['receiving', 'returns', 'outbound', 'reports', 'stock', 'catalog', 'counting', 'administration'],
    admin: ['administration', 'catalog', 'receiving', 'outbound', 'returns', 'stock', 'counting', 'reports'],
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
  const overviewLabels: Record<string, string> = { '/owner': 'Bảng điều hành', '/warehouse': 'Tổng quan kho', '/accountant': 'Tổng quan kế toán' };
  const remaining = entries.filter(entry => !assigned.has(entry.key));
  const overviews = remaining.filter(entry => entry.path && overviewLabels[entry.path]).map(entry => ({ ...entry, sectionTitle: undefined, label: overviewLabels[entry.path!] }));
  const dailyWork = remaining.find(entry => entry.path === '/delivery-calendar');
  const others = remaining.filter(entry => entry !== dailyWork && (!entry.path || !overviewLabels[entry.path]));
  if (others.length) groups.push({ key: `${role}-other`, label: 'Chức năng khác', icon: <AppstoreOutlined />,
    items: others.flatMap(entry => entry.items ?? (entry.path ? [{ key: entry.key, label: entry.label, path: entry.path, badge: entry.badge }] : [])) });
  return [
    ...overviews.slice(0, 1),
    ...(dailyWork ? [{ ...dailyWork, sectionTitle: undefined }] : []),
    ...overviews.slice(1),
    ...groups,
  ];
}
