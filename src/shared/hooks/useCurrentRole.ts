import { useMemo, useSyncExternalStore } from 'react';

export type UserRole = string;

export interface CurrentUser {
  id?: string;
  name?: string;
  role: UserRole;
  roles?: string[];
  email?: string;
  roleTitle?: string;
  /** Only used by unported demo screens; live APIs use warehouseIds. */
  warehouseId?: string;
  warehouseIds?: string[];
  permissions?: string[];
}

function readStoredProfile(): string | null {
  try {
    return localStorage.getItem('tile_erp_user');
  } catch {
    return null;
  }
}

function parseUser(raw: string | null): CurrentUser | null {
  try {
    if (!raw) return null;
    const user = JSON.parse(raw) as CurrentUser | null;
    return user && typeof user.role === 'string' && /^[a-z][a-z0-9_:-]{0,59}$/.test(user.role) && (['owner', 'warehouse', 'sales', 'accountant', 'admin'].includes(user.role) || Array.isArray(user.permissions) && user.permissions.length > 0 && user.permissions.every(p => typeof p === 'string')) ? user : null;
  } catch {
    return null;
  }
}

export function getCurrentUser(): CurrentUser | null {
  return parseUser(readStoredProfile());
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  return () => window.removeEventListener('storage', onChange);
}

function getRole(): UserRole {
  return getCurrentUser()?.role ?? '';
}

export function useCurrentRole(): UserRole {
  return useSyncExternalStore(subscribe, getRole, () => '');
}

const emptyPermissions: readonly string[] = [];

const ROLE_DEFAULT_PERMISSIONS: Record<string, string[]> = {
  owner: [
    'replenishment_request:read', 'replenishment_request:approve', 'purchase_order:read',
    'goods_receipt_inspection:read', 'putaway_task:read', 'product:read', 'product:create',
    'product:update', 'product_lot:read', 'product_lot:create', 'product_lot:update',
    'supplier:read', 'supplier:activate', 'customer:read', 'warehouse_location:read',
    'warehouse_location:create', 'warehouse_location:update', 'inventory:read',
    'stock_relocation:read', 'stock_transfer:read', 'stock_transfer:approve',
    'stock_transfer:approve_variance', 'sales_order:read', 'issue_request:read',
    'outbound_delivery:read', 'picking_task:read', 'goods_issue:read', 'fulfilment_option:read',
    'delivery_confirmation:read', 'payment_confirmation:read', 'defect:read', 'defect:approve',
    'customer_return:read', 'customer_return:approve_exception', 'supplier_return:read',
    'stocktake:read', 'stocktake:create', 'stocktake:export', 'stock_adjustment:read',
    'stock_adjustment:approve', 'stock_adjustment:post', 'report:read', 'stock_movement:read',
  ],
  accountant: [
    'replenishment_request:read', 'purchase_order:read', 'purchase_order:create',
    'purchase_order:update', 'goods_receipt_inspection:read', 'putaway_task:read',
    'product:read', 'supplier:read', 'supplier:create', 'supplier:update', 'customer:read',
    'inventory:read', 'stock_transfer:read', 'sales_order:read', 'issue_request:read',
    'outbound_delivery:read', 'picking_task:read', 'goods_issue:read',
    'delivery_confirmation:read', 'payment_confirmation:read', 'customer_return:read',
    'supplier_return:read', 'supplier_return:record_agreement', 'supplier_return:close',
    'report:read', 'stock_movement:read', 'external_reference:read', 'external_reference:create',
    'purchase_custody:decide',
  ],
  warehouse: [
    'replenishment_request:read', 'replenishment_request:create', 'replenishment_request:update',
    'purchase_order:read', 'goods_receipt_inspection:read', 'goods_receipt_inspection:create',
    'goods_receipt_inspection:update', 'goods_receipt_inspection:post', 'putaway_task:read',
    'putaway_task:create', 'putaway_task:confirm', 'product:read', 'product_lot:read',
    'product_lot:create', 'customer:read', 'warehouse_location:read', 'inventory:read',
    'stock_relocation:read', 'stock_relocation:create', 'stock_relocation:confirm',
    'stock_transfer:read', 'stock_transfer:create', 'stock_transfer:update',
    'stock_transfer:dispatch', 'stock_transfer:receive', 'sales_order:read', 'issue_request:read',
    'outbound_delivery:read', 'picking_task:read', 'picking_task:create',
    'picking_task:confirm', 'goods_issue:read', 'goods_issue:create', 'goods_issue:post',
    'fulfilment_option:read', 'fulfilment_option:select', 'delivery_confirmation:read',
    'delivery_confirmation:confirm', 'payment_confirmation:read', 'defect:read', 'defect:create',
    'defect:execute', 'customer_return:read', 'customer_return:inspect', 'customer_return:post',
    'supplier_return:read', 'supplier_return:create', 'supplier_return:update',
    'supplier_return:dispatch', 'stocktake:read', 'stocktake:update', 'stocktake:reconcile',
    'stocktake:export', 'stock_adjustment:read', 'stock_adjustment:create',
    'stock_adjustment:update', 'report:read', 'stock_movement:read', 'purchase_custody:execute',
  ],
  sales: [
    'replenishment_request:read', 'replenishment_request:create', 'replenishment_request:update',
    'product:read', 'customer:read', 'customer:create', 'customer:update', 'inventory:read',
    'stock_transfer:read', 'sales_order:read', 'sales_order:create', 'sales_order:update',
    'issue_request:read', 'issue_request:create', 'issue_request:update',
    'outbound_delivery:read', 'outbound_delivery:create', 'outbound_delivery:update',
    'picking_task:read', 'goods_issue:read', 'fulfilment_option:read',
    'fulfilment_option:select', 'delivery_confirmation:read', 'payment_confirmation:read',
    'payment_confirmation:confirm', 'customer_return:read', 'customer_return:create',
    'customer_return:accept',
  ],
  admin: [
    'user:read', 'user:create', 'user:update', 'access_control:read',
    'access_control:create', 'access_control:update',
  ],
};

export function useSessionPermissions(): readonly string[] {
  const profile = useSyncExternalStore(subscribe, readStoredProfile, () => null);
  return useMemo(() => {
    const user = parseUser(profile);
    if (!user) return emptyPermissions;
    return user.permissions !== undefined ? user.permissions : (ROLE_DEFAULT_PERMISSIONS[user.role] ?? emptyPermissions);
  }, [profile]);
}

/**
 * Checks if the current authenticated user has a specific permission.
 */
export function hasPermission(permissionKey: string): boolean {
  const user = getCurrentUser();
  if (!user) return false;

  const perms = user.permissions || [];
  // Supports matching both "module.action" and "module:action"
  const normalizedKey = permissionKey.replace('.', ':');
  return perms.some((p) => p === permissionKey || p.replace('.', ':') === normalizedKey);
}

export function useHasPermission(permissionKey: string): boolean {
  return useSyncExternalStore(
    subscribe,
    () => hasPermission(permissionKey),
    () => false
  );
}
