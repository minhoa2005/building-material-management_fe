import type { ThemeConfig } from 'antd';
import { theme as antdTheme } from 'antd';
import { colors } from './colors';

export const appTheme: ThemeConfig = {
  algorithm: antdTheme.defaultAlgorithm,
  token: {
    colorPrimary: colors.primary,
    colorSuccess: colors.success,
    colorWarning: colors.warning,
    colorError: colors.error,
    colorInfo: colors.info,
    colorTextBase: colors.text.primary,
    colorBgBase: colors.bg.base,
    colorBgLayout: colors.bg.layout,
    colorBorder: colors.border.base,
    borderRadius: 6,
    fontFamily:
      "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  },
  components: {
    Layout: {
      headerBg: colors.bg.container,
      siderBg: '#001529',
    },
    Table: {
      headerBg: '#fafafa',
    },
  },
};
