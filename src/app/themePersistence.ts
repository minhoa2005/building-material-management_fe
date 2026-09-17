export type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'new-claim:theme';

export function readStoredTheme(): ThemeMode {
  return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light';
}

export function persistTheme(theme: ThemeMode): void {
  localStorage.setItem(STORAGE_KEY, theme);
}
