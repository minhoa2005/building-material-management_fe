import type { ChangeEvent, Dispatch, SetStateAction } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';

export type CallbackFn = (...args: unknown[]) => void;

/**
 * Generic debounce utility function.
 * Delays invoking `fn` until after `wait` milliseconds have elapsed
 * since the last time the debounced function was invoked.
 */
export function debounce<T extends CallbackFn>(
  fn: T,
  wait = 500,
): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout> | undefined;

  return function (this: unknown, ...args: Parameters<T>) {
    if (timeout !== undefined) {
      clearTimeout(timeout);
    }
    timeout = setTimeout(() => {
      fn.apply(this, args);
    }, wait);
  };
}

/**
 * React Hook to debounce either a value (e.g. useDebounce(text, 500))
 * or a callback function (e.g. useDebounce(fn, 500)).
 */
export function useDebounce<T extends CallbackFn>(
  callback: T,
  delay?: number,
): (...args: Parameters<T>) => void;
export function useDebounce<T>(value: T, delayMs: number): T;
export function useDebounce(fnOrValue: unknown, delay = 500): unknown {
  const isFunction = typeof fnOrValue === 'function';

  const [debouncedValue, setDebouncedValue] = useState(isFunction ? undefined : fnOrValue);
  const callbackRef = useRef(isFunction ? (fnOrValue as CallbackFn) : undefined);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isFunction) {
      callbackRef.current = fnOrValue as CallbackFn;
    }
  }, [fnOrValue, isFunction]);

  useEffect(() => {
    if (isFunction) return;
    const timer = setTimeout(() => setDebouncedValue(fnOrValue), delay);
    return () => clearTimeout(timer);
  }, [fnOrValue, delay, isFunction]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const debouncedCallback = useCallback(
    (...args: unknown[]) => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }

      debounceRef.current = setTimeout(() => {
        callbackRef.current?.(...args);
      }, delay);
    },
    [delay],
  );

  return isFunction ? debouncedCallback : debouncedValue;
}

export type SearchInputValue =
  ChangeEvent<HTMLInputElement | HTMLTextAreaElement> | string | undefined;

export interface UseSearchResult extends Array<unknown> {
  0: string;
  1: Dispatch<SetStateAction<string>>;
  2: (e?: SearchInputValue) => void;
  3: string;
  value: string;
  debouncedValue: string;
  setValue: Dispatch<SetStateAction<string>>;
  handleInputValue: (e?: SearchInputValue) => void;
  debouncedFun: (e?: SearchInputValue) => void;
}

/**
 * All-in-one React Hook for search inputs with debouncing.
 * - Keeps immediate value responsive for 60fps typing.
 * - Provides debounced search value for filtering trees or querying APIs.
 * - Supports both controlled and uncontrolled inputs, string values, or ChangeEvents.
 */
export function useSearch(defaultValue = '', debounceDelay = 500): UseSearchResult {
  const [value, setValue] = useState<string>(defaultValue);
  const [debouncedValue, setDebouncedValue] = useState<string>(defaultValue);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const handleInputValue = useCallback(
    (e?: SearchInputValue) => {
      let val = '';
      if (typeof e === 'string') {
        val = e;
      } else if (e && typeof e === 'object' && 'target' in e && e.target) {
        val = e.target.value;
      }

      setValue(val);

      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }

      debounceRef.current = setTimeout(() => {
        setDebouncedValue(val);
      }, debounceDelay);
    },
    [debounceDelay],
  );

  const handleSetValue = useCallback((valOrUpdater: SetStateAction<string>) => {
    setValue((prev) => {
      const nextVal = typeof valOrUpdater === 'function' ? valOrUpdater(prev) : valOrUpdater;
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      setDebouncedValue(nextVal);
      return nextVal;
    });
  }, []);

  const result = [
    value,
    handleSetValue,
    handleInputValue,
    debouncedValue,
  ] as unknown as UseSearchResult;
  result.value = value;
  result.debouncedValue = debouncedValue;
  result.setValue = handleSetValue;
  result.handleInputValue = handleInputValue;
  result.debouncedFun = handleInputValue;

  return result;
}

export default useSearch;
