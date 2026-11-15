import { useCallback, useEffect, useRef, useState } from 'react';

export type CallbackFn = (...args: never[]) => unknown;

/**
 * Generic debounce utility function.
 * Delays invoking `fn` until after `delay` milliseconds (default 300ms)
 * have elapsed since the last time the debounced function was invoked.
 */
export function debounce<T extends CallbackFn>(
  fn: T,
  delay = 300,
): ((...args: Parameters<T>) => void) & { cancel: () => void } {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  const debounced = (...args: Parameters<T>) => {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
    }
    timeoutId = setTimeout(() => {
      fn(...args);
    }, delay);
  };

  debounced.cancel = () => {
    if (timeoutId !== undefined) {
      clearTimeout(timeoutId);
      timeoutId = undefined;
    }
  };

  return debounced;
}

/**
 * React Hook to debounce either a value (e.g. `useDebounce(text, 300)`)
 * or a callback function (e.g. `useDebounce(fn, 300)`).
 */
export function useDebounce<T extends CallbackFn>(
  value: T,
  delay?: number,
): (...args: Parameters<T>) => void;
export function useDebounce<T>(value: T, delay?: number): T;
export function useDebounce<T>(value: T, delay = 300): T | ((...args: never[]) => void) {
  const isFunction = typeof value === 'function';
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  const callbackRef = useRef(value);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    callbackRef.current = value;
  }, [value]);

  useEffect(() => {
    if (isFunction) return;
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(timer);
    };
  }, [value, delay, isFunction]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== undefined) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const debouncedCallback = useCallback(
    (...args: never[]) => {
      if (timeoutRef.current !== undefined) {
        clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = setTimeout(() => {
        if (typeof callbackRef.current === 'function') {
          (callbackRef.current as (...cbArgs: never[]) => unknown)(...args);
        }
      }, delay);
    },
    [delay],
  );

  return isFunction ? debouncedCallback : debouncedValue;
}
