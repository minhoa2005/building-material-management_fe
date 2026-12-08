import { theme as antdTheme, type ThemeConfig } from 'antd';

import type { ThemeMode } from '@app/uiSlice';

import { COLORS } from './colors';

const tokens: ThemeConfig['token'] = {
  colorPrimary: COLORS.brand.primary,
  borderRadius: 8,
  borderRadiusXS: 4,
  borderRadiusSM: 8,
  borderRadiusLG: 16,
  fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  controlHeight: 40,
  controlHeightSM: 32,
  controlHeightLG: 48,
  fontSize: 14,
};

export function getAntdTheme(mode: ThemeMode): ThemeConfig {
  return {
    token: tokens,
    components: {
      Modal: { borderRadiusLG: 20 },
      Card: { borderRadiusLG: 16 },
      Button: {
        borderRadius: 8,
        borderRadiusSM: 8,
        borderRadiusLG: 12,
        controlHeight: 40,
        controlHeightSM: 32,
        controlHeightLG: 48,
        fontSize: 14,
        fontSizeSM: 12.5,
        fontSizeLG: 15,
        paddingInline: 16,
        paddingInlineSM: 12,
        paddingInlineLG: 20,
      },
      Table: {
        headerBg: '#f8f9fc',
        headerColor: '#1f2329',
        headerSplitColor: '#e6e8f0',
        headerBorderRadius: 0,
        rowHoverBg: '#f6f5fe',
        borderColor: '#e6e8f0',
      },
      DatePicker: {
        colorPrimary: COLORS.brand.primary,
        cellActiveWithRangeBg: COLORS.brand.primaryLight,
        cellHoverBg: COLORS.brand.ramp[50],
        cellHoverWithRangeBg: COLORS.brand.ramp[100],
        cellRangeBorderColor: COLORS.brand.ramp[300],
        hoverBorderColor: COLORS.input.borderHover,
        activeBorderColor: COLORS.input.borderFocus,
        activeShadow: `0 0 0 2px ${COLORS.brand.shadow}`,
        controlHeight: 40,
        controlHeightSM: 32,
        controlHeightLG: 48,
        borderRadius: 8,
        borderRadiusSM: 8,
        borderRadiusLG: 12,
      },
    },
    algorithm: mode === 'dark' ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
  };
}

export const appTheme: ThemeConfig = getAntdTheme('light');

