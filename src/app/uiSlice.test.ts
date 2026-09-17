import { describe, expect, it } from 'vitest';

import { themeChanged, themeToggled, uiReducer, type UiState } from './uiSlice';

describe('uiSlice', () => {
  const baseState: UiState = { theme: 'light' };

  it('sets the theme explicitly on themeChanged', () => {
    const next = uiReducer(baseState, themeChanged('dark'));
    expect(next.theme).toBe('dark');
  });

  it('flips light to dark and back on themeToggled', () => {
    const dark = uiReducer(baseState, themeToggled());
    expect(dark.theme).toBe('dark');
    const light = uiReducer(dark, themeToggled());
    expect(light.theme).toBe('light');
  });
});
