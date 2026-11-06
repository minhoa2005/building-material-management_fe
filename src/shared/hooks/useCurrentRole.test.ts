import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { getCurrentUser, useCurrentRole } from './useCurrentRole';

describe('useCurrentRole', () => {
  beforeEach(() => localStorage.clear());

  it.each(['null', '{}', 'broken', '{"role":"unknown"}'])('grants no role for invalid session %s', (value) => {
    localStorage.setItem('tile_erp_user', value);
    expect(getCurrentUser()).toBeNull();
    expect(renderHook(useCurrentRole).result.current).toBe('');
  });

  it('accepts a custom role with explicit server permissions', () => {
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'quality_assistant', permissions: ['defect:read'] }));
    expect(getCurrentUser()?.role).toBe('quality_assistant');
    expect(renderHook(useCurrentRole).result.current).toBe('quality_assistant');
  });

  it('updates the role and removes access when another tab signs out', () => {
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'accountant' }));
    const { result } = renderHook(useCurrentRole);
    expect(result.current).toBe('accountant');
    act(() => {
      localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'owner' }));
      window.dispatchEvent(new StorageEvent('storage', { key: 'tile_erp_user' }));
    });
    expect(result.current).toBe('owner');
    act(() => {
      localStorage.removeItem('tile_erp_user');
      window.dispatchEvent(new StorageEvent('storage', { key: 'tile_erp_user' }));
    });
    expect(result.current).toBe('');
  });
});
