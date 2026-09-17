import { theme as antdTheme } from 'antd';
import { describe, expect, it } from 'vitest';

import { COLORS } from './colors';
import { getAntdTheme } from './theme';

describe('getAntdTheme', () => {
  it('uses the default algorithm for light mode', () => {
    expect(getAntdTheme('light').algorithm).toBe(antdTheme.defaultAlgorithm);
  });

  it('uses the dark algorithm for dark mode', () => {
    expect(getAntdTheme('dark').algorithm).toBe(antdTheme.darkAlgorithm);
  });

  it('uses the a2 brand teal as the primary color', () => {
    expect(getAntdTheme('light').token?.colorPrimary).toBe(COLORS.brand.primary);
  });
});
