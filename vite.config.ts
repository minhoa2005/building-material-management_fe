import { configDefaults, defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const fileEnv = loadEnv(mode, process.cwd(), 'VITE_');
  const proxyTarget = process.env.VITE_API_PROXY_TARGET || fileEnv.VITE_API_PROXY_TARGET || 'http://127.0.0.1:3000';

  return {
    server: {
      port: 3334,
      strictPort: true,
      // Docker sets this so bind-mounted source reloads on macOS.
      watch: process.env.CHOKIDAR_USEPOLLING === 'true' ? { usePolling: true } : undefined,
      proxy: {
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/v1/, '/api'),
        },
      },
    },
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
    build: {
      // The only chunk above 700 kB is the prebuilt `exceljs.min` bundle (~930 kB). It cannot be split further and is
      // loaded on demand through dynamic `import('exceljs')` when a user exports/imports Excel, never on initial load.
      // The limit stays just above it so any other chunk that grows past 1000 kB still warns.
      chunkSizeWarningLimit: 1000,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ },
              // three.js is only reachable through the lazy Warehouse3DPage route; keep it out of the page chunk so
              // it is cached independently and the route code stays small.
              { name: 'three', test: /node_modules[\\/]three[\\/]/ },
              { name: 'antd-icons', test: /node_modules[\\/]@ant-design[\\/]icons/ },
              { name: 'rc-component', test: /node_modules[\\/]@rc-component[\\/]/ },
              { name: 'antd', test: /node_modules[\\/](antd|@ant-design)[\\/]/ },
            ],
          },
        },
      },
    },
    test: {
      exclude: [...configDefaults.exclude, '**/.claude/**', '**/.pi/**'],
      globals: true,
      environment: 'jsdom',
      setupFiles: './test/setup.ts',
      testTimeout: 15000,
      css: false,
      coverage: {
        provider: 'v8',
        reporter: ['lcov', 'text'],
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/**/*.test.{ts,tsx}', 'src/**/*.spec.{ts,tsx}', 'src/**/*.d.ts'],
      },
      env: {
        VITE_API_URL: 'http://localhost:8080/api/v1',
      },
    },
  };
});
