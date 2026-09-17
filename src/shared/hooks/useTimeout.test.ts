import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import useTimeout from './useTimeout';

describe('useTimeout', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('resets and clears the timeout', () => {
    vi.useFakeTimers();
    const callback = vi.fn();
    const { result } = renderHook(() => useTimeout(callback, 1_000));

    act(() => {
      vi.advanceTimersByTime(500);
      result.current.reset();
      vi.advanceTimersByTime(999);
    });
    expect(callback).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(1));
    expect(callback).toHaveBeenCalledOnce();

    act(() => result.current.clear());
    act(() => vi.advanceTimersByTime(1_000));
    expect(callback).toHaveBeenCalledOnce();
  });
});
