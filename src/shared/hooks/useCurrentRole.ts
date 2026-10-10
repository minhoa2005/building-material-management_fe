import { useSyncExternalStore } from 'react';

export type UserRole = 'owner' | 'warehouse' | 'sales' | 'accountant' | 'admin' | '';
const ROLES = ['owner', 'warehouse', 'sales', 'accountant', 'admin'];

export interface CurrentUser {
  name?: string;
  role: UserRole;
  email?: string;
  roleTitle?: string;
  warehouseId?: string;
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
