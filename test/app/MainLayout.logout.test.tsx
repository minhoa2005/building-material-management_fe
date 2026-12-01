import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { delay, http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { server } from '@test/msw/server';
import { baseApi } from '@shared/lib';
import { clearSession, saveSessionProfile } from '@shared/lib/authSession';
import { setAccessToken } from '@shared/lib/authToken';
import { authApi } from '@features/auth/authApi';
import { MainLayout } from '@app/MainLayout';
import { store } from '@app/store';

vi.mock('@app/AppHeader', () => ({ AppHeader: () => <header>Tân Thương</header> }));

afterEach(() => {
  clearSession();
  store.dispatch(baseApi.util.resetApiState());
});

describe('sidebar logout', () => {
  it.each(['success', 'offline', 'unauthorized', 'timeout'] as const)('clears the session and cache and opens login when logout is %s', async (outcome) => {
    const profile = { id: 'owner-id', username: 'owner', fullName: 'Logout Tester', role: 'owner', permissions: [] };
    saveSessionProfile(profile);
    setAccessToken('owner-token');
    let logoutCalls = 0;
    let credentials: RequestCredentials | undefined;
    server.use(
      http.get('*/auth/me', () => HttpResponse.json({ data: profile })),
      http.post('*/auth/logout', async ({ request }) => {
        logoutCalls += 1;
        credentials = request.credentials;
        if (outcome === 'offline') return HttpResponse.error();
        if (outcome === 'timeout') await delay(5500);
        return HttpResponse.json({ success: outcome === 'success' }, { status: outcome === 'unauthorized' ? 401 : 200 });
      }),
      http.post('*/auth/refresh', () => { throw new Error('Logout must not refresh the session'); }),
    );
    await store.dispatch(authApi.endpoints.getMe.initiate()).unwrap();
    const onLogout = vi.fn();
    const router = createMemoryRouter([
      { element: <MainLayout groups={[]} onLogout={onLogout} />, children: [{ path: '/private', element: <div>Private content</div> }] },
      { path: '/login', element: <div>Login screen</div> },
    ], { initialEntries: ['/private'] });
    try {
      render(<Provider store={store}><RouterProvider router={router} /></Provider>);
      fireEvent.click(screen.getByText('Logout Tester'));
      fireEvent.click(await screen.findByRole('menuitem', { name: /Đăng xuất khỏi hệ thống/ }));
      expect(localStorage.getItem('claim_access_token')).toBeNull();
      expect(localStorage.getItem('tile_erp_user')).toBeNull();
      expect(screen.queryByText('Private content')).not.toBeInTheDocument();
      await screen.findByText('Login screen', {}, { timeout: 6500 });
      expect(logoutCalls).toBe(1);
      expect(credentials).toBe('include');
      expect(localStorage.getItem('claim_access_token')).toBeNull();
      expect(localStorage.getItem('tile_erp_user')).toBeNull();
      expect(authApi.endpoints.getMe.select()(store.getState()).data).toBeUndefined();
      expect(onLogout).toHaveBeenCalledOnce();
      expect(router.state.historyAction).toBe('REPLACE');
      await act(() => router.navigate(-1));
      await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    } finally { router.dispose(); }
  });
});
