import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { getCurrentUser, hasPermission, useCurrentRole } from './useCurrentRole';

describe('useCurrentRole', () => {
  beforeEach(() => localStorage.clear());

  it('checks individual grants without a special Admin bypass', () => {
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'admin', permissions: ['access_control:read'] }));
    expect(hasPermission('access_control:read')).toBe(true);
    expect(hasPermission('product_lot:read')).toBe(false);
  });

  it.each(['null', '{}', 'broken', '{"role":"unknown"}'])('grants no role for invalid session %s', (value) => {
    localStorage.setItem('tile_erp_user', value);
    expect(getCurrentUser()).toBeNull();
    expect(renderHook(useCurrentRole).result.current).toBe('');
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
