import { theme as antdTheme, type ThemeConfig } from 'antd';

import type { ThemeMode } from '@app/uiSlice';

import { COLORS } from './colors';

const tokens: ThemeConfig['token'] = {
  colorPrimary: COLORS.brand.primary,
  borderRadius: 6,
  fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  controlHeight: 40,
  controlHeightSM: 32,
  controlHeightLG: 48,
  fontSize: 13.5,
};

export function getAntdTheme(mode: ThemeMode): ThemeConfig {
  return {
    token: tokens,
    components: {
      Button: {
        controlHeight: 40,
        controlHeightSM: 32,
        controlHeightLG: 48,
        fontSize: 13.5,
        fontSizeSM: 12.5,
        fontSizeLG: 15,
        paddingInline: 16,
        paddingInlineSM: 12,
        paddingInlineLG: 20,
      },
      Table: {
        headerBg: '#fafafa',
        headerColor: '#1f2329',
        headerSplitColor: '#f0f0f0',
        headerBorderRadius: 0,
        rowHoverBg: '#f2fbf9',
        borderColor: '#f0f0f0',
      },
    },
    algorithm: mode === 'dark' ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
  };
}

export const appTheme: ThemeConfig = getAntdTheme('light');

