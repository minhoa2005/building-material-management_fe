import { validRoles } from '@shared/lib/authSession';
import type { RouteMeta } from './routes.config';

export function isKnownRole(role: string | undefined): role is string {
  return Boolean(role && validRoles.includes(role));
}

export function hasRoutePermissions(meta: RouteMeta, permissions: readonly string[]) {
  return (!meta.requiredPermission || permissions.includes(meta.requiredPermission))
    && (!meta.anyPermissions || meta.anyPermissions.some(permission => permissions.includes(permission)))
    && (!meta.anyPermissionGroups || meta.anyPermissionGroups.some(group => group.every(permission => permissions.includes(permission))));
}

export function parseInternalHref(href: string) {
  if (typeof href !== 'string' || !href.startsWith('/') || /^\/[/\\]/.test(href) || /[\\\r\n\t]/.test(href)) return undefined;
  const origin = 'https://wmsd.internal';
  const url = new URL(href, origin);
  return url.origin === origin ? url : undefined;
}
