import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useDoubleScroll } from './useDoubleScroll';

describe('useDoubleScroll', () => {
  it('provides refs and updates overflow detection', () => {
    const { result } = renderHook(() => useDoubleScroll());

    expect(result.current.topScrollRef).toBeDefined();
    expect(result.current.tableContainerRef).toBeDefined();
    expect(result.current.contentWidth).toBe(0);
    expect(result.current.hasOverflow).toBe(false);

    // Mock container elements
    const tableDiv = document.createElement('div');
    Object.defineProperty(tableDiv, 'scrollWidth', { value: 1200, configurable: true });
    Object.defineProperty(tableDiv, 'clientWidth', { value: 800, configurable: true });
    (result.current.tableContainerRef as any).current = tableDiv;

    act(() => {
      result.current.updateMeasurements();
    });

    expect(result.current.contentWidth).toBe(1200);
    expect(result.current.hasOverflow).toBe(true);
  });
});
