import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/**
 * Navigates back to the previous history entry when one exists, or falls back
 * to `fallbackPath` when the page was opened directly without prior history.
 */
export function useNavigateBack(fallbackPath: string): () => void {
  const navigate = useNavigate();
  const location = useLocation();

  return useCallback(() => {
    const historyState =
      typeof window !== 'undefined' ? (window.history.state as { idx?: unknown; key?: unknown } | null) : null;
    const hasBrowserHistory =
      historyState !== null &&
      typeof historyState.idx === 'number' &&
      historyState.key === location.key;

    // BrowserRouter tracks depth in history.state.idx (survives reloads and replace on index 0);
    // MemoryRouter tests don't sync window.history.state.key, so fall back to location.key check.
    const canGoBack = hasBrowserHistory ? (historyState.idx as number) > 0 : location.key !== 'default';

    if (canGoBack) {
      navigate(-1);
      return;
    }

    navigate(fallbackPath);
  }, [fallbackPath, location.key, navigate]);
}
