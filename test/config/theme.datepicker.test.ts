import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { COLORS } from '@config/colors';
import { appTheme, getAntdTheme } from '@config/theme';

describe('DatePicker theme tokens & CSS typography contract (Nhóm 0)', () => {
  it('defines components.DatePicker tokens from COLORS in getAntdTheme("light") and appTheme', () => {
    const lightTheme = getAntdTheme('light');
    const dpTokens = lightTheme.components?.DatePicker;

    expect(dpTokens).toBeDefined();
    expect(dpTokens).toMatchObject({
      colorPrimary: COLORS.brand.primary,
      cellActiveWithRangeBg: COLORS.brand.primaryLight,
      cellHoverBg: COLORS.brand.ramp[50],
      controlHeight: 40,
      controlHeightSM: 32,
      borderRadius: 8,
    });

    expect(appTheme.components?.DatePicker).toEqual(dpTokens);
  });

  it('applies tabular-nums to Ant Design DatePicker inputs and calendar cells in src/index.css', () => {
    const cssPath = resolve(process.cwd(), 'src/index.css');
    const css = readFileSync(cssPath, 'utf8');

    expect(css).toMatch(/\.ant-picker-input\s*>\s*input[\s\S]*?tabular-nums/);
    expect(css).toMatch(/\.ant-picker-cell-inner[\s\S]*?tabular-nums/);
  });
});
