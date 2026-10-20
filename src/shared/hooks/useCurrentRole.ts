import { useSyncExternalStore } from 'react';

export type UserRole = 'owner' | 'warehouse' | 'sales' | 'accountant' | 'admin' | '';
const ROLES = ['owner', 'warehouse', 'sales', 'accountant', 'admin'];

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
    return user && ROLES.includes(user.role) ? user : null;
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
