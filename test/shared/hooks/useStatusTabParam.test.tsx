import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { useStatusTabParam, type StatusTabDefinition } from '@shared/hooks/useStatusTabParam';

type SampleStatus = 'DRAFT' | 'OPEN' | 'CANCELLED';

const SAMPLE_TABS: readonly StatusTabDefinition<SampleStatus>[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'open', label: 'Chờ nhận', status: 'OPEN', aliases: ['pending'] },
  { key: 'cancelled', label: 'Đã hủy', status: 'CANCELLED' },
  { key: 'draft', label: 'Bản nháp', status: 'DRAFT' },
];

function createWrapper(initialEntry: string) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <MemoryRouter initialEntries={[initialEntry]}>{children}</MemoryRouter>;
  };
}

function useHookWithLocation(defaultKey = 'all', onChangeTab?: (key: string) => void) {
  const location = useLocation();
  const state = useStatusTabParam({ tabs: SAMPLE_TABS, defaultKey, onChangeTab });
  return { ...state, search: location.search };
}

describe('useStatusTabParam', () => {
  it('defaults to "all" when no status query param is present', () => {
    const { result } = renderHook(() => useHookWithLocation(), {
      wrapper: createWrapper('/purchase-orders'),
    });

    expect(result.current.activeKey).toBe('all');
    expect(result.current.statusParam).toBeUndefined();
    expect(result.current.tabItems).toEqual([
      { key: 'all', label: 'Tất cả' },
      { key: 'open', label: 'Chờ nhận' },
      { key: 'cancelled', label: 'Đã hủy' },
      { key: 'draft', label: 'Bản nháp' },
    ]);
  });

  it('resolves initial status case-insensitively by key, status value, or alias', () => {
    const byUpper = renderHook(() => useHookWithLocation(), {
      wrapper: createWrapper('/purchase-orders?status=DRAFT'),
    });
    expect(byUpper.result.current.activeKey).toBe('draft');
    expect(byUpper.result.current.statusParam).toBe('DRAFT');

    const byAlias = renderHook(() => useHookWithLocation(), {
      wrapper: createWrapper('/purchase-orders?status=pending'),
    });
    expect(byAlias.result.current.activeKey).toBe('open');
    expect(byAlias.result.current.statusParam).toBe('OPEN');
  });

  it('falls back to defaultKey when URL status is invalid', () => {
    const { result } = renderHook(() => useHookWithLocation('open'), {
      wrapper: createWrapper('/purchase-orders?status=NON_EXISTENT'),
    });

    expect(result.current.activeKey).toBe('open');
    expect(result.current.statusParam).toBe('OPEN');
  });

  it('updates URL status param while preserving unrelated query params and calls onChangeTab', () => {
    const onChangeTab = vi.fn();
    const { result } = renderHook(() => useHookWithLocation('all', onChangeTab), {
      wrapper: createWrapper('/receipts?kind=PURCHASE'),
    });

    act(() => {
      result.current.handleTabChange('draft');
    });
    expect(onChangeTab).toHaveBeenCalledWith('draft');
    expect(result.current.activeKey).toBe('draft');
    expect(result.current.statusParam).toBe('DRAFT');
    expect(result.current.search).toBe('?kind=PURCHASE&status=draft');

    act(() => {
      result.current.handleTabChange('all');
    });
    expect(result.current.activeKey).toBe('all');
    expect(result.current.statusParam).toBeUndefined();
    expect(result.current.search).toBe('?kind=PURCHASE');
  });

  it('keeps "all" explicit in URL when defaultKey is not "all"', () => {
    const { result } = renderHook(() => useHookWithLocation('open'), {
      wrapper: createWrapper('/replenishments'),
    });

    expect(result.current.activeKey).toBe('open');
    act(() => {
      result.current.handleTabChange('all');
    });
    expect(result.current.activeKey).toBe('all');
    expect(result.current.statusParam).toBeUndefined();
    expect(result.current.search).toBe('?status=all');
  });
});
