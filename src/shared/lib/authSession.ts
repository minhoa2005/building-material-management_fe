import { clearAccessToken } from './authToken';

export const SESSION_PROFILE_KEY = 'tile_erp_user_static_v2';

let sessionGeneration = 0;
export function getSessionGeneration(): number {
  return sessionGeneration;
}

export type SessionRole = string;
export const validRoles: string[] = ['admin', 'owner', 'sales', 'warehouse', 'accountant'];
export interface SessionProfile { id: string; username: string; fullName: string; role?: string; primaryRole?: string; roles?: string[]; permissions?: string[]; warehouseIds?: string[]; email?: string }
export function normalizeRole(profile: Pick<SessionProfile, 'role' | 'primaryRole' | 'roles' | 'permissions'>): SessionRole | null {
  const raw = profile.role ?? profile.primaryRole ?? (profile.roles?.length === 1 ? profile.roles[0] : undefined);
  const role = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  return validRoles.includes(role) ? role : null;
}
export function saveSessionProfile(profile: SessionProfile): SessionRole {
  if (!profile) throw new Error('Thông tin phiên đăng nhập không hợp lệ.');
  const role = normalizeRole(profile);
  if (!role || !profile.id || !profile.username || !profile.fullName) throw new Error('Thông tin phiên đăng nhập không hợp lệ.');
  localStorage.setItem(SESSION_PROFILE_KEY, JSON.stringify({ id: profile.id, name: profile.fullName, email: profile.email || profile.username, role, roles: [role], roleTitle: role, permissions: profile.permissions || [], warehouseIds: profile.warehouseIds || [] }));
  window.dispatchEvent(new StorageEvent('storage', { key: SESSION_PROFILE_KEY }));
  return role;
}
export function getSessionRole(): SessionRole | null {
  try {
    const raw = localStorage.getItem(SESSION_PROFILE_KEY);
    if (!raw) return null;
    const user = JSON.parse(raw);
    return user && typeof user.role === 'string' ? normalizeRole({ role: user.role, permissions: user.permissions }) : null;
  } catch { return null; }
}
export function clearSession(): void {
  sessionGeneration += 1;
  clearAccessToken();
  try { localStorage.removeItem(SESSION_PROFILE_KEY); } catch { /* Storage unavailable. */ }
  window.dispatchEvent(new StorageEvent('storage', { key: SESSION_PROFILE_KEY }));
}
