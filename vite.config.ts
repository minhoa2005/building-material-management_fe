import { defineConfig } from 'vitest/config';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// https://vite.dev/config/
export default defineConfig({
  plugins: [tailwindcss(), react()],
  resolve: {
    alias: {
      '@app': path.resolve(import.meta.dirname, 'src/app'),
      '@features': path.resolve(import.meta.dirname, 'src/features'),
      '@shared': path.resolve(import.meta.dirname, 'src/shared'),
      '@config': path.resolve(import.meta.dirname, 'src/config'),
      '@test': path.resolve(import.meta.dirname, 'src/test'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './test/setup.ts',
    testTimeout: 15000,
    css: false,
    env: {
      VITE_API_URL: 'http://localhost:8080/api/v1',
    },
  },
});
