import { act, renderHook } from '@testing-library/react';
import type { ChangeEvent } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { debounce, useDebounce, useSearch } from './useSearch';

describe('useSearch', () => {
  it('initializes with default value', () => {
    const { result } = renderHook(() => useSearch('initial', 300));

    expect(result.current.value).toBe('initial');
    expect(result.current.debouncedValue).toBe('initial');
    expect(result.current[0]).toBe('initial');
    expect(result.current[3]).toBe('initial');
  });

  it('updates immediate value instantly and debounces the search value', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useSearch('', 300));

    act(() => {
      result.current.handleInputValue('typing...');
    });

    // Immediate value should update right away
    expect(result.current.value).toBe('typing...');
    expect(result.current[0]).toBe('typing...');

    // Debounced value should still be old value before delay
    expect(result.current.debouncedValue).toBe('');
    expect(result.current[3]).toBe('');

    // Advance timers
    act(() => {
      vi.advanceTimersByTime(300);
    });

    // Now debounced value is updated
    expect(result.current.debouncedValue).toBe('typing...');
    expect(result.current[3]).toBe('typing...');

    vi.useRealTimers();
  });

  it('handles ChangeEvent object correctly', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useSearch('', 200));

    act(() => {
      result.current.debouncedFun({
        target: { value: 'event-value' },
      } as unknown as ChangeEvent<HTMLInputElement>);
    });

    expect(result.current.value).toBe('event-value');

    act(() => {
      vi.advanceTimersByTime(200);
    });

    expect(result.current.debouncedValue).toBe('event-value');

    vi.useRealTimers();
  });

  it('resets timer on rapid input', () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useSearch('', 300));

    act(() => {
      result.current.handleInputValue('a');
    });
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(result.current.debouncedValue).toBe('');

    act(() => {
      result.current.handleInputValue('ab');
    });
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(result.current.debouncedValue).toBe('');

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(result.current.debouncedValue).toBe('ab');

    vi.useRealTimers();
  });

  it('handleSetValue updates both immediate and debounced values immediately', () => {
    const { result } = renderHook(() => useSearch('old', 300));

    act(() => {
      result.current.setValue('cleared');
    });

    expect(result.current.value).toBe('cleared');
    expect(result.current.debouncedValue).toBe('cleared');
  });
});

describe('debounce utility function', () => {
  it('delays execution', () => {
    vi.useFakeTimers();
    const mockFn = vi.fn();
    const debounced = debounce(mockFn, 250);

    debounced('arg1');
    expect(mockFn).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(250);
    });

    expect(mockFn).toHaveBeenCalledWith('arg1');
    vi.useRealTimers();
  });
});

describe('useDebounce hook', () => {
  it('debounces a callback function', () => {
    vi.useFakeTimers();
    const callback = vi.fn();
    const { result } = renderHook(() => useDebounce(callback, 200));

    act(() => {
      result.current('call1');
    });
    expect(callback).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(callback).toHaveBeenCalledWith('call1');

    vi.useRealTimers();
  });

  it('debounces a value correctly', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ value }) => useDebounce(value, 300), {
      initialProps: { value: 'a' },
    });

    expect(result.current).toBe('a');

    rerender({ value: 'ab' });
    expect(result.current).toBe('a');

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(result.current).toBe('ab');

    vi.useRealTimers();
  });
});
