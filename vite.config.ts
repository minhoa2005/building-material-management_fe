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
      // antd core alone is ~600 kB minified; app chunks stay well under 500 kB.
      chunkSizeWarningLimit: 700,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ },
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
