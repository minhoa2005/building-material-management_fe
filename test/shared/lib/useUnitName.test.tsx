// Plan "Đơn vị tính lấy từ danh mục", Phần 3.0 (06/12/2026): written before the implementation.
// These cases fail until fe/src/shared/lib/useUnitName.ts exports useUnitName, cartonLabel and unitSelectOptions.
import type { ReactNode } from 'react';
import { Provider } from 'react-redux';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { uomCatalogue } from '@test/msw/uoms';
import { cartonLabel, unitSelectOptions, useUnitName } from '@shared/lib/useUnitName';

const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;

beforeEach(() => { store.dispatch(baseApi.util.resetApiState()); });
afterEach(cleanup);

describe('useUnitName', () => {
  it('shows the catalogue name of a stored code, also for a unit that was switched off', async () => {
    const requests: URL[] = [];
    server.use(uomCatalogue(url => requests.push(url)));
    const { result } = renderHook(() => useUnitName(), { wrapper });
    await waitFor(() => expect(result.current('BOX')).toBe('Hộp'));
    expect(result.current('PIECE')).toBe('Viên');
    expect(result.current('OLD')).toBe('Thùng cũ');
    // Switched-off units are part of the read: old documents keep their names.
    expect(requests[0].searchParams.get('isActive')).toBeNull();
    expect(requests[0].searchParams.get('limit')).toBe('100');
  });

  it('shows the code itself when the catalogue has no such unit, and nothing for an empty code', async () => {
    server.use(uomCatalogue());
    const { result } = renderHook(() => useUnitName(), { wrapper });
    await waitFor(() => expect(result.current('BOX')).toBe('Hộp'));
    expect(result.current('CRATE')).toBe('CRATE');
    expect(result.current(undefined)).toBe('');
    expect(result.current(null)).toBe('');
  });
});

describe('cartonLabel', () => {
  const unitName = (code?: string | null) => ({ BOX: 'Hộp' } as Record<string, string>)[code ?? ''] ?? code ?? '';

  it('names the carton by the line snapshot first, then by the fallback unit the BE returns', () => {
    expect(cartonLabel({ packagingSnapshot: { packageUnit: 'BOX' }, fallbackPackageUnit: 'CRATE' }, unitName)).toBe('Hộp');
    expect(cartonLabel({ packagingSnapshot: null, fallbackPackageUnit: 'BOX' }, unitName)).toBe('Hộp');
    expect(cartonLabel({ packagingSnapshot: { packageUnit: 'CRATE' } }, unitName)).toBe('CRATE');
  });

  it('gives no carton name when the line has neither, never a typed "Thùng"', () => {
    expect(cartonLabel({}, unitName)).toBeUndefined();
    expect(cartonLabel({ packagingSnapshot: { baseUnitsPerPackage: '4' }, fallbackPackageUnit: null }, unitName)).toBeUndefined();
  });
});

describe('unitSelectOptions', () => {
  const units = [{ code: 'PIECE', name: 'Viên' }, { code: 'BOX', name: 'Hộp' }];

  it('labels each option by name and keeps the code as its value', () => {
    expect(unitSelectOptions(units, 'BOX')).toEqual([
      { value: 'PIECE', label: 'Viên' },
      { value: 'BOX', label: 'Hộp' },
    ]);
  });

  it('adds a locked option carrying a saved code that is not in the list', () => {
    expect(unitSelectOptions(units, 'Thùng')).toEqual([
      { value: 'PIECE', label: 'Viên' },
      { value: 'BOX', label: 'Hộp' },
      { value: 'Thùng', label: 'Thùng', disabled: true },
    ]);
    expect(unitSelectOptions(units, undefined)).toHaveLength(2);
  });
});
