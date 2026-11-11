import type { MenuGroup } from './AppSidebar';
import { groupRoleNavigation } from './roleNavigation';

export function groupWarehouseNavigation(entries: MenuGroup[]): MenuGroup[] {
  return groupRoleNavigation(entries, 'warehouse');
}
