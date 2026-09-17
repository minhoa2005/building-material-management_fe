import { afterEach, describe, expect, it } from 'vitest';

import { persistTheme, readStoredTheme } from './themePersistence';

describe('theme persistence', () => {
  afterEach(() => {
    localStorage.clear();
  });

  it('defaults to light when nothing is stored', () => {
    expect(readStoredTheme()).toBe('light');
  });

  it('round-trips a persisted theme', () => {
    persistTheme('dark');
    expect(readStoredTheme()).toBe('dark');
  });

  it('falls back to light for an unrecognized stored value', () => {
    localStorage.setItem('new-claim:theme', 'neon');
    expect(readStoredTheme()).toBe('light');
  });
});
