import { getCurrentUser } from '@shared/hooks/useCurrentRole';
/** Permission checks apply to connected screens; role-only demo screens keep their declared access. */
export function routePermission(path: string): string | undefined {
    if ((path.includes('role-permissions') || path === '/accounts/roles'))
        return 'access_control:read';
    if (path === '/inventory/movements' || path.startsWith('/inventory/movements/')) return 'stock_movement:read';
    if (path === '/inventory' || path.startsWith('/inventory/')) return 'inventory:read';
    const parts = path.split('/').filter(Boolean), area = parts[0], create = path.endsWith('/create');
    const permissions: Record<string, string> = { warehouses: 'warehouse_location', products: 'product', lots: 'product_lot', suppliers: 'supplier', replenishments: 'replenishment_request', 'purchase-orders': 'purchase_order', receipts: 'goods_receipt_inspection', 'location-moves': 'stock_relocation', transfers: 'stock_transfer', accounts: 'user', roles: 'access_control' };
    if (area === 'orders' || area === 'sales-orders')
        return 'sales_order:' + (create ? 'create' : 'read');
    if (area === 'picking-tasks')
        return 'picking_task:read';
    if (area === 'goods-issues') return 'goods_issue:' + (create ? 'create' : 'read');
    if (area === 'outbound-deliveries')
        return 'outbound_delivery:read';
    if (area === 'reports')
        return 'report:read';
    if (area === 'stocktakes' || area === 'stocktake-plans')
        return 'stocktake:read';
    if (area === 'warehouse' && parts[1] === 'outbound-deliveries')
        return 'outbound_delivery:read';
    if (area === 'warehouse' && parts[1] === 'sales-orders')
        return 'sales_order:read';
    const prefix = permissions[area];
    return prefix ? prefix + ':' + (create ? 'create' : 'read') : undefined;
}
export function canOpenRoute(path: string, allowedRoles?: string[], role?: string, permissions: readonly string[] = getCurrentUser()?.permissions ?? []): boolean {
    const permission = routePermission(path);
    if (permission)
        return permissions.includes(permission);
    return !allowedRoles?.length || !!role && allowedRoles.includes(role);
}
