import { useCallback } from 'react';
import { useAuthenticatedUser } from '@shared/hooks/useCurrentRole';
import { accessibleAppHref } from './routes.config';

export function useAccessibleHref() {
  const session = useAuthenticatedUser();
  return useCallback((href: string) => accessibleAppHref(href, session?.role, session?.permissions ?? []), [session]);
}
