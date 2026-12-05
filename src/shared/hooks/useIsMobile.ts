import { useSyncExternalStore } from 'react';

/**
 * Returns true when viewport width is at or below `maxWidth` (default 767px, matching Tailwind `md`).
 * Subscribes to `window.matchMedia`, so jsdom tests with the default `matches: false` mock keep desktop
 * tables while mobile browsers and mobile-mocked tests render touch-friendly card layouts without
 * duplicating interactive controls in the DOM.
 */
export function useIsMobile(maxWidth = 767): boolean {
  const query = `(max-width: ${maxWidth}px)`;
  return useSyncExternalStore(
    (onStoreChange) => {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        return () => undefined;
      }
      const mql = window.matchMedia(query);
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', onStoreChange);
        return () => mql.removeEventListener('change', onStoreChange);
      }
      return () => undefined;
    },
    () =>
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia(query).matches
        : false,
    () => false,
  );
}
