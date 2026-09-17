import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { readStoredTheme, type ThemeMode } from './themePersistence';

export type { ThemeMode };

export interface UiState {
  theme: ThemeMode;
}

const initialState: UiState = {
  theme: readStoredTheme(),
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    themeChanged: (state, action: PayloadAction<ThemeMode>) => {
      state.theme = action.payload;
    },
    themeToggled: (state) => {
      state.theme = state.theme === 'light' ? 'dark' : 'light';
    },
  },
});

export const { themeChanged, themeToggled } = uiSlice.actions;
export const uiReducer = uiSlice.reducer;
