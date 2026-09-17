import { configureStore } from '@reduxjs/toolkit';
import { HttpResponse, http } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';

import { server } from '@test/msw/server';

import { baseApi, unwrapResult } from './apiClient';

const testApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    probeCsrf: build.query<{ ok: true }, void>({
      query: () => '/csrf-probe',
    }),
  }),
});

function makeStore() {
  return configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  });
}

describe('baseApi', () => {
  it('is configured with the shared "api" reducer path', () => {
    expect(baseApi.reducerPath).toBe('api');
  });

  it('exposes a reducer and middleware for store configuration', () => {
    expect(typeof baseApi.reducer).toBe('function');
    expect(typeof baseApi.middleware).toBe('function');
  });

  describe('prepareHeaders CSRF token', () => {
    afterEach(() => {
      document.cookie = 'csrf_token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    });

    it('sends the X-CSRF-Token header when a csrf_token cookie is present', async () => {
      document.cookie = 'csrf_token=abc123';
      let receivedHeader: string | null = null;
      server.use(
        http.get('http://localhost:8080/api/v1/csrf-probe', ({ request }) => {
          receivedHeader = request.headers.get('X-CSRF-Token');
          return HttpResponse.json({ ok: true });
        }),
      );

      const store = makeStore();
      await store.dispatch(testApi.endpoints.probeCsrf.initiate());

      expect(receivedHeader).toBe('abc123');
    });

    it('omits the X-CSRF-Token header when no csrf_token cookie is set', async () => {
      let receivedHeader: string | null = 'unset';
      server.use(
        http.get('http://localhost:8080/api/v1/csrf-probe', ({ request }) => {
          receivedHeader = request.headers.get('X-CSRF-Token');
          return HttpResponse.json({ ok: true });
        }),
      );

      const store = makeStore();
      await store.dispatch(testApi.endpoints.probeCsrf.initiate());

      expect(receivedHeader).toBeNull();
    });
  });
});

describe('unwrapResult', () => {
  const payload = { nam: [{ sl: 1250, tien: 64_200_000_000 }] };

  it('reads the payload out of the ApiGetResponse envelope', () => {
    expect(unwrapResult({ result: payload })).toEqual(payload);
    expect(unwrapResult({ result: [{ so_hs: 'A' }] })).toEqual([{ so_hs: 'A' }]);
  });

  it('passes a bare payload straight through', () => {
    expect(unwrapResult(payload)).toEqual(payload);
    expect(unwrapResult([{ so_hs: 'A' }])).toEqual([{ so_hs: 'A' }]);
  });

  it('keeps a payload whose own result key is null', () => {
    expect(unwrapResult({ result: null })).toEqual({ result: null });
  });
});
