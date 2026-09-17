import { afterEach, describe, expect, it, vi } from 'vitest';

describe('env', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('exposes the configured VITE_API_URL as apiUrl', async () => {
    const { env } = await import('./env');
    expect(env.apiUrl).toBe('http://localhost:8080/api/v1');
  });

  it('throws a clear error when VITE_API_URL is not set', async () => {
    vi.resetModules();
    vi.stubEnv('VITE_API_URL', '');
    await expect(import('./env')).rejects.toThrow('VITE_API_URL is not set');
  });
});
