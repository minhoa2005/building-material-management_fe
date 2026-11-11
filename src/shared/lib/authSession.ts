import { clearAccessToken } from './authToken';

let sessionGeneration = 0;
export function getSessionGeneration(): number {
  return sessionGeneration;
}

export type SessionRole = string;
const validRoles: string[] = ['admin', 'owner', 'sales', 'warehouse', 'accountant'];
export interface SessionProfile { id: string; username: string; fullName: string; role?: string; primaryRole?: string; roles?: string[]; permissions?: string[]; warehouseIds?: string[]; email?: string }
export function normalizeRole(profile: Pick<SessionProfile, 'role' | 'primaryRole' | 'roles' | 'permissions'>): SessionRole | null {
  const raw = profile.role ?? profile.primaryRole ?? (profile.roles?.length === 1 ? profile.roles[0] : undefined);
  const role = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return /^[a-z][a-z0-9_:-]{0,59}$/.test(role) && (validRoles.includes(role) || Array.isArray(profile.permissions) && profile.permissions.length > 0 && profile.permissions.every(p => typeof p === 'string')) ? role : null;
}
export function saveSessionProfile(profile: SessionProfile): SessionRole {
  if (!profile) throw new Error('Thông tin phiên đăng nhập không hợp lệ.');
  const role = normalizeRole(profile);
  if (!role || !profile.id || !profile.username || !profile.fullName) throw new Error('Thông tin phiên đăng nhập không hợp lệ.');
  localStorage.setItem('tile_erp_user', JSON.stringify({ id: profile.id, name: profile.fullName, email: profile.email || profile.username, role, roles: [role], roleTitle: role, permissions: profile.permissions || [], warehouseIds: profile.warehouseIds || [] }));
  window.dispatchEvent(new StorageEvent('storage', { key: 'tile_erp_user' }));
  return role;
}
export function getSessionRole(): SessionRole | null {
  try {
    const raw = localStorage.getItem('tile_erp_user');
    if (!raw) return null;
    const user = JSON.parse(raw);
    return user && typeof user.role === 'string' ? normalizeRole({ role: user.role, permissions: user.permissions }) : null;
  } catch { return null; }
}
export function clearSession(): void {
  sessionGeneration += 1;
  clearAccessToken();
  try { localStorage.removeItem('tile_erp_user'); } catch { /* Storage unavailable. */ }
  window.dispatchEvent(new StorageEvent('storage', { key: 'tile_erp_user' }));
}
