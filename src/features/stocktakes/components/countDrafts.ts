import { useCallback, useSyncExternalStore } from 'react';

/**
 * Per-line draft values of the count table. Each box and each difference cell subscribes to its own line, so typing
 * re-renders only that row instead of the whole table.
 */
export type DraftStore = {
  get: (id: string) => string | undefined;
  /** `undefined` forgets the value. */
  set: (id: string, value: string | undefined) => void;
  subscribe: (id: string, listener: () => void) => () => void;
};

export function createDraftStore(): DraftStore {
  const values = new Map<string, string>();
  const listeners = new Map<string, Set<() => void>>();
  return {
    get: id => values.get(id),
    set: (id, value) => {
      if (value === undefined) values.delete(id); else values.set(id, value);
      listeners.get(id)?.forEach(listener => listener());
    },
    subscribe: (id, listener) => {
      const set = listeners.get(id) ?? new Set();
      set.add(listener);
      listeners.set(id, set);
      return () => { set.delete(listener); };
    },
  };
}

export function useDraft(store: DraftStore, id: string): string | undefined {
  // Stable callbacks: inline ones would make React unsubscribe and resubscribe on every render.
  const subscribe = useCallback((listener: () => void) => store.subscribe(id, listener), [store, id]);
  const getSnapshot = useCallback(() => store.get(id), [store, id]);
  return useSyncExternalStore(subscribe, getSnapshot);
}
