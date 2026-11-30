import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { server } from '@test/msw/server';
import { store } from '@app/store';
import { baseApi } from '@shared/lib';
import { appRoutes } from '@app/router';
import { replenishmentsApi } from '@features/replenishments/api/replenishmentsApi';

vi.mock('@app/MainLayout', () => ({ MainLayout: () => <Outlet /> }));
vi.mock('@app/AuthLayout', () => ({ AuthLayout: () => <Outlet /> }));
vi.mock('@features/warehouse-stock/pages', () => ({ NativeWarehouseOverview: () => <div>Kho vận test</div>,NativeInventoryPage:()=> <div>Tồn kho test</div> }));

afterEach(() => { localStorage.clear(); store.dispatch(baseApi.util.resetApiState()); });

describe('session navigation', () => {
  it('clears the previous user’s replenishment cache when another user signs in', async () => {
    const profile = { id: 'sales-id', username: 'sales', fullName: 'Sales', role: 'sales', permissions: [] };
    server.use(
      http.get('*/replenishments', () => HttpResponse.json({ success: true, data: { items: [{ id: 'owner-only' }], total: 1, page: 1, limit: 10 } })),
      http.post('*/auth/login', () => HttpResponse.json({ data: { accessToken: 'sales-token', user: profile } })),
    );
    const args = { page: 1, limit: 10 };
    await store.dispatch(replenishmentsApi.endpoints.getReplenishments.initiate(args)).unwrap();
    expect(replenishmentsApi.endpoints.getReplenishments.select(args)(store.getState()).data?.data.items[0].id).toBe('owner-only');
    const router = createMemoryRouter(appRoutes, { initialEntries: ['/login'] });
    render(<Provider store={store}><RouterProvider router={router} /></Provider>);
    const submit = await screen.findByRole('button', { name: /Đăng nhập hệ thống/i });
    // The login form is no longer prefilled with demo credentials (23/11/2026).
    fireEvent.change(document.getElementById('username') as HTMLElement, { target: { value: 'user@example.test' } });
    fireEvent.change(document.getElementById('password') as HTMLElement, { target: { value: 'Secret123' } });
    fireEvent.click(submit);
    await waitFor(() => expect(localStorage.getItem('claim_access_token')).toBe('sales-token'));
    expect(replenishmentsApi.endpoints.getReplenishments.select(args)(store.getState()).data).toBeUndefined();
    router.dispose();
  });
  it('verifies the session when Back returns to login and pushes the current role landing page', async () => {
    localStorage.setItem('claim_access_token', 'token');
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'owner', roles: ['owner'] }));
    server.use(http.get('*/auth/me', () => HttpResponse.json({ success: true, data: {
      id: '1', username: 'warehouse', fullName: 'Kho', role: 'warehouse', primaryRole: 'warehouse', roles: ['warehouse'], permissions: [],
    } })));
    const router = createMemoryRouter(appRoutes, { initialEntries: ['/login', '/warehouse'], initialIndex: 1 });
    render(<Provider store={store}><RouterProvider router={router} /></Provider>);
    await router.navigate(-1);
    await waitFor(() => expect(router.state.location.pathname).toBe('/warehouse'));
    expect(await screen.findByText('Kho vận test')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('tile_erp_user')!).roles).toEqual(['warehouse']);
    router.dispose();
  });
  it('keeps forbidden for a role that cannot access a protected page', async () => {
    localStorage.setItem('claim_access_token', 'token');
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse' }));
    const router = createMemoryRouter(appRoutes, { initialEntries: ['/accounts'] });
    render(<Provider store={store}><RouterProvider router={router} /></Provider>);
    await waitFor(() => expect(router.state.location.pathname).toBe('/forbidden'));
    router.dispose();
  });

  it('denies a protected workflow route when the role has lost its read permission', async () => {
    localStorage.setItem('claim_access_token', 'token');
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', permissions: [] }));
    const router = createMemoryRouter(appRoutes, { initialEntries: ['/purchase-orders'] });
    render(<Provider store={store}><RouterProvider router={router} /></Provider>);
    await waitFor(() => expect(router.state.location.pathname).toBe('/forbidden'));
    router.dispose();
  });
  it('keeps the token and offers retry when verification returns a server error', async () => {
    localStorage.setItem('claim_access_token', 'token');
    server.use(http.get('*/auth/me', () => HttpResponse.json({ message: 'Unavailable' }, { status: 503 })));
    const router = createMemoryRouter(appRoutes, { initialEntries: ['/login'] });
    render(<Provider store={store}><RouterProvider router={router} /></Provider>);
    expect(await screen.findByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
    expect(localStorage.getItem('claim_access_token')).toBe('token');
    expect(router.state.location.pathname).toBe('/login');
    router.dispose();
  });
  it('clears the session when the token and refresh are rejected', async () => {
    localStorage.setItem('claim_access_token', 'expired');
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'owner' }));
    server.use(
      http.get('*/auth/me', () => HttpResponse.json({}, { status: 401 })),
      http.post('*/auth/refresh', () => HttpResponse.json({}, { status: 401 })),
    );
    const router = createMemoryRouter(appRoutes, { initialEntries: ['/login'] });
    render(<Provider store={store}><RouterProvider router={router} /></Provider>);
    expect(await screen.findByRole('button', { name: /Đăng nhập hệ thống/i })).toBeInTheDocument();
    expect(localStorage.getItem('claim_access_token')).toBeNull();
    expect(localStorage.getItem('tile_erp_user')).toBeNull();
    router.dispose();
  });

  it('refreshes an expired token and redirects using the refreshed profile', async () => {
    localStorage.setItem('claim_access_token', 'expired');
    const profile = { id: '1', username: 'warehouse', fullName: 'Kho', role: 'warehouse', primaryRole: 'warehouse', roles: ['warehouse'], permissions: [] };
    server.use(
      http.get('*/auth/me', ({ request }) => request.headers.get('Authorization') === 'Bearer fresh'
        ? HttpResponse.json({ success: true, data: profile }) : HttpResponse.json({}, { status: 401 })),
      http.post('*/auth/refresh', () => HttpResponse.json({ data: { accessToken: 'fresh', user: profile } })),
    );
    const router = createMemoryRouter(appRoutes, { initialEntries: ['/login'] });
    render(<Provider store={store}><RouterProvider router={router} /></Provider>);
    expect(await screen.findByText('Kho vận test')).toBeInTheDocument();
    expect(localStorage.getItem('claim_access_token')).toBe('fresh');
    expect(router.state.location.pathname).toBe('/warehouse');
    router.dispose();
  });

  it('replaces login and redirects Back from a forbidden previous entry', async () => {
    const profile = { id: '1', username: 'warehouse', fullName: 'Kho', role: 'warehouse', roles: ['warehouse'], permissions: [] };
    server.use(http.post('*/auth/login', () => HttpResponse.json({ data: { accessToken: 'fresh', user: profile } })));
    const router = createMemoryRouter(appRoutes, { initialEntries: ['/accounts', '/login'], initialIndex: 1 });
    const visited: string[] = [];
    const unsubscribe = router.subscribe((state) => visited.push(state.location.pathname));
    render(<Provider store={store}><RouterProvider router={router} /></Provider>);
    const submit = await screen.findByRole('button', { name: /Đăng nhập hệ thống/i });
    // The login form is no longer prefilled with demo credentials (23/11/2026).
    fireEvent.change(document.getElementById('username') as HTMLElement, { target: { value: 'user@example.test' } });
    fireEvent.change(document.getElementById('password') as HTMLElement, { target: { value: 'Secret123' } });
    fireEvent.click(submit);
    await screen.findByText('Kho vận test');
    expect(router.state.historyAction).toBe('REPLACE');
    await router.navigate(-1);
    await waitFor(() => expect(router.state.location.pathname).toBe('/warehouse'));
    expect(visited).toContain('/accounts');
    expect(visited).not.toContain('/forbidden');
    expect(visited).not.toContain('/login');
    unsubscribe();
    router.dispose();
  });

  it('keeps forbidden for application navigation and permits Back to the initial entry', async () => {
    localStorage.setItem('claim_access_token', 'token');
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse' }));
    const router = createMemoryRouter(appRoutes, { initialEntries: ['/warehouse'] });
    render(<Provider store={store}><RouterProvider router={router} /></Provider>);
    await screen.findByText('Kho vận test');
    await router.navigate('/accounts');
    await waitFor(() => expect(router.state.location.pathname).toBe('/forbidden'));
    await router.navigate(-1);
    await waitFor(() => expect(router.state.location.pathname).toBe('/warehouse'));
    router.dispose();
  });

  it('preserves permitted Back and Forward navigation', async () => {
    localStorage.setItem('claim_access_token', 'token');
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse',permissions:['inventory:read'] }));
    const router = createMemoryRouter(appRoutes, { initialEntries: ['/warehouse', '/inventory'], initialIndex: 1 });
    render(<Provider store={store}><RouterProvider router={router} /></Provider>);
    await router.navigate(-1);
    await waitFor(() => expect(router.state.location.pathname).toBe('/warehouse'));
    await router.navigate(1);
    await waitFor(() => expect(router.state.location.pathname).toBe('/inventory'));
    router.dispose();
  });

  it('recognizes Back to the initial key even when the session role changes', async () => {
    localStorage.setItem('claim_access_token', 'token');
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'admin', permissions: ['user:read'] }));
    const router = createMemoryRouter(appRoutes, { initialEntries: ['/accounts'] });
    render(<Provider store={store}><RouterProvider router={router} /></Provider>);
    await router.navigate('/warehouse');
    await waitFor(() => expect(router.state.location.pathname).toBe('/forbidden'));
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse' }));
    await router.navigate(-1);
    await waitFor(() => expect(router.state.location.pathname).toBe('/warehouse'));
    router.dispose();
  });

  it('redirects Back to login if the session was cleared', async () => {
    localStorage.setItem('claim_access_token', 'token');
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse' }));
    const router = createMemoryRouter(appRoutes, { initialEntries: ['/warehouse', '/login'], initialIndex: 1 });
    render(<Provider store={store}><RouterProvider router={router} /></Provider>);
    localStorage.clear();
    await router.navigate(-1);
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    router.dispose();
  });
});
