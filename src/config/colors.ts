export const colors = {
  primary: '#1677ff',
  primaryHover: '#4096ff',
  primaryActive: '#0958d9',
  success: '#52c41a',
  warning: '#faad14',
  error: '#ff4d4f',
  info: '#1677ff',
  text: {
    primary: 'rgba(0, 0, 0, 0.88)',
    secondary: 'rgba(0, 0, 0, 0.65)',
    disabled: 'rgba(0, 0, 0, 0.25)',
  },
  bg: {
    base: '#ffffff',
    layout: '#f5f5f5',
    container: '#ffffff',
    spotlight: 'rgba(0, 0, 0, 0.85)',
  },
  border: {
    base: '#d9d9d9',
    secondary: '#f0f0f0',
  },
} as const;

export type AppColors = typeof colors;
