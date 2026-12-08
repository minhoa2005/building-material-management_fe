import { SESSION_PROFILE_KEY, validRoles } from '../lib/authSession';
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
    return localStorage.getItem(SESSION_PROFILE_KEY);
  } catch {
    return null;
  }
}

function parseUser(raw: string | null): CurrentUser | null {
  try {
    if (!raw) return null;
    const user = JSON.parse(raw) as CurrentUser | null;
    return user && validRoles.includes(user.role) ? user : null;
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

export function useSessionPermissions(): readonly string[] {
  const profile = useSyncExternalStore(subscribe, readStoredProfile, () => null);
  return useMemo(() => {
    const user = parseUser(profile);
    if (!user) return emptyPermissions;
    return user.permissions ?? emptyPermissions;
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
