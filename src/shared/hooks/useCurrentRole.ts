import { useSyncExternalStore } from 'react';

export type UserRole = string;

export interface CurrentUser {
  id?: string;
  name?: string;
  role: UserRole;
  roles?: string[];
  email?: string;
  roleTitle?: string;
  warehouseId?: string;
  permissions?: string[];
}

export function getCurrentUser(): CurrentUser | null {
  try {
    const raw = localStorage.getItem('tile_erp_user');
    if (!raw) return null;
    const user = JSON.parse(raw) as CurrentUser | null;
    return user && typeof user.role === 'string' && /^[a-z][a-z0-9_:-]{0,59}$/.test(user.role) && (['owner', 'warehouse', 'sales', 'accountant', 'admin'].includes(user.role) || Array.isArray(user.permissions) && user.permissions.length > 0 && user.permissions.every(p => typeof p === 'string')) ? user : null;
  } catch {
    return null;
  }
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

/**
 * Checks if the current authenticated user has a specific permission.
 * Admins implicitly have all permissions.
 */
export function hasPermission(permissionKey: string): boolean {
  const user = getCurrentUser();
  if (!user) return false;
  if (user.role === 'admin' || (user.roles || []).includes('admin')) {
    return true;
  }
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
