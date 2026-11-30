import { configureStore } from '@reduxjs/toolkit';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { server } from '@test/msw/server';
import { authApi } from '@features/auth/authApi';
import { baseApi } from '@shared/lib/apiClient';
import { clearSession, saveSessionProfile } from '@shared/lib/authSession';
import { getAccessToken, setAccessToken } from '@shared/lib/authToken';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => { resolve = done; });
  return { promise, resolve };
}

const profile = { id: 'owner-id', username: 'owner', fullName: 'Owner', role: 'owner', permissions: [] };
const makeStore = () => configureStore({
  reducer: { [baseApi.reducerPath]: baseApi.reducer },
  middleware: (defaults) => defaults().concat(baseApi.middleware),
});

afterEach(() => { clearSession(); localStorage.clear(); });

describe('session lifetime during reauthentication', () => {
  it('does not use the refresh cookie when there is no local session', async () => {
    let refreshes = 0;
    server.use(
      http.get('*/auth/me', () => HttpResponse.json({}, { status: 401 })),
      http.post('*/auth/refresh', () => {
        refreshes += 1;
        return HttpResponse.json({ data: { accessToken: 'restored', user: profile } });
      }),
    );
    const store = makeStore();
    try {
      const result = await store.dispatch(authApi.endpoints.getMe.initiate());
      expect(result.error).toMatchObject({ status: 401 });
      expect(refreshes).toBe(0);
      expect(getAccessToken()).toBeNull();
    } finally { store.dispatch(baseApi.util.resetApiState()); }
  });

  it.each([
    { newLogin: false, refreshStatus: 200 },
    { newLogin: true, refreshStatus: 200 },
    { newLogin: true, refreshStatus: 401 },
  ])('ignores an old refresh after logout (new login: $newLogin, status: $refreshStatus)', async ({ newLogin, refreshStatus }) => {
    const refreshing = deferred();
    const finishRefresh = deferred();
    setAccessToken('expired');
    saveSessionProfile(profile);
    server.use(
      http.get('*/auth/me', () => HttpResponse.json({}, { status: 401 })),
      http.post('*/auth/refresh', async () => {
        refreshing.resolve();
        await finishRefresh.promise;
        if (refreshStatus === 401) return HttpResponse.json({}, { status: 401 });
        return HttpResponse.json({ data: { accessToken: 'old-refreshed', user: profile } });
      }),
    );
    const store = makeStore();
    const request = store.dispatch(authApi.endpoints.getMe.initiate());
    try {
      await refreshing.promise;
      clearSession();
      if (newLogin) {
        saveSessionProfile({ ...profile, id: 'sales-id', role: 'sales' });
        setAccessToken('new-session');
      }
      finishRefresh.resolve();
      await request;
      expect(getAccessToken()).toBe(newLogin ? 'new-session' : null);
      const storedProfile = JSON.parse(localStorage.getItem('tile_erp_user') || 'null');
      if (newLogin) expect(storedProfile).toMatchObject({ id: 'sales-id', role: 'sales' });
      else expect(storedProfile).toBeNull();
    } finally {
      finishRefresh.resolve();
      store.dispatch(baseApi.util.resetApiState());
    }
  });

  it('does not start refresh for a 401 arriving after logout', async () => {
    const requested = deferred();
    const finishRequest = deferred();
    let refreshes = 0;
    setAccessToken('expired');
    server.use(
      http.get('*/auth/me', async () => {
        requested.resolve();
        await finishRequest.promise;
        return HttpResponse.json({}, { status: 401 });
      }),
      http.post('*/auth/refresh', () => {
        refreshes += 1;
        return HttpResponse.json({}, { status: 401 });
      }),
    );
    const store = makeStore();
    const request = store.dispatch(authApi.endpoints.getMe.initiate());
    try {
      await requested.promise;
      clearSession();
      finishRequest.resolve();
      await request;
      expect(refreshes).toBe(0);
    } finally {
      finishRequest.resolve();
      store.dispatch(baseApi.util.resetApiState());
    }
  });

  it('sends logout without waiting for an in-flight refresh', async () => {
    const refreshing = deferred();
    const finishRefresh = deferred();
    setAccessToken('expired');
    server.use(
      http.get('*/auth/me', () => HttpResponse.json({}, { status: 401 })),
      http.post('*/auth/refresh', async () => {
        refreshing.resolve();
        await finishRefresh.promise;
        return HttpResponse.json({ data: { accessToken: 'old-refreshed', user: profile } });
      }),
      http.post('*/auth/logout', () => HttpResponse.json({ success: true })),
    );
    const store = makeStore();
    const request = store.dispatch(authApi.endpoints.getMe.initiate());
    try {
      await refreshing.promise;
      clearSession();
      await store.dispatch(authApi.endpoints.logout.initiate()).unwrap();
      expect(getAccessToken()).toBeNull();
    } finally {
      finishRefresh.resolve();
      await request;
      store.dispatch(baseApi.util.resetApiState());
    }
  });
});
