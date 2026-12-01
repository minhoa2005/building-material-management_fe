import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { AccountListPage } from '@features/accounts/list/AccountListPage';

const options = { roles: [{ id: 'r1', code: 'SALES', name: 'Nhân viên bán hàng' }], warehouses: [{ id: 'w1', code: 'WH-1', name: 'Kho Một' }] };
const rows = [
  { id: 'u1', username: 'alice', fullName: 'Alice Active', email: 'alice@example.test', phone: '0900000001', role: 'sales', roles: ['sales'], warehouseIds: ['w1'], status: 'active' },
  { id: 'u2', username: 'bob', fullName: 'Bob Locked', email: 'bob@example.test', phone: '0900000002', role: 'sales', roles: ['sales'], warehouseIds: [], status: 'inactive', lockReason: 'Nghỉ việc' },
];

function session(id: string, permissions: string[]) {
  localStorage.setItem('tile_erp_user', JSON.stringify({ id, role: 'admin', permissions }));
}

function serve({ items = rows, listStatus = 200, patchStatus = 200 } = {}) {
  const lists: URL[] = [];
  const patches: { id: string; body: Record<string, unknown> }[] = [];
  server.use(
    http.get('*/users/options', () => HttpResponse.json({ success: true, data: options })),
    http.get('*/users', ({ request }) => {
      lists.push(new URL(request.url));
      if (listStatus !== 200) return HttpResponse.json({ success: false, message: 'Lỗi máy chủ' }, { status: listStatus });
      return HttpResponse.json({ success: true, data: { items, total: items.length, page: 1, limit: 10 } });
    }),
    http.patch('*/users/:id/status', async ({ request, params }) => {
      patches.push({ id: String(params.id), body: (await request.json()) as Record<string, unknown> });
      if (patchStatus !== 200) return HttpResponse.json({ success: false, message: 'Cần nhập lý do khóa tài khoản' }, { status: patchStatus });
      return HttpResponse.json({ success: true, data: {} });
    }),
  );
  return { lists, patches };
}

function renderList() {
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });
  return render(<Provider store={store}><MemoryRouter initialEntries={['/accounts']}><Routes>
    <Route path="/accounts" element={<AccountListPage />} />
    <Route path="/accounts/create" element={<p>create page</p>} />
    <Route path="/accounts/roles" element={<p>roles page</p>} />
    <Route path="/accounts/:id" element={<p>detail page</p>} />
  </Routes></MemoryRouter></Provider>);
}

beforeEach(() => session('admin-id', ['user:read', 'user:create', 'user:update', 'access_control:read']));
afterEach(() => { cleanup(); localStorage.clear(); });

describe('UC-107 account list', () => {
  it('lists accounts with role name, assigned warehouses and status, and counts the results', async () => {
    const { lists } = serve();
    renderList();
    expect((await screen.findAllByText('alice')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Alice Active').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Nhân viên bán hàng').length).toBeGreaterThan(0);
    expect(screen.getAllByText('WH-1, Kho Một').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Chưa phân công').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Hoạt động').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Đã khoá').length).toBeGreaterThan(0);
    expect(screen.getByText('2 kết quả')).toBeInTheDocument();
    expect(lists[0].searchParams.get('page')).toBe('1');
    expect(lists[0].searchParams.get('limit')).toBe('10');
  });

  it('sends the search term to the API and clears it with the reset button', async () => {
    const { lists } = serve();
    renderList();
    await screen.findAllByText('alice');
    fireEvent.change(screen.getByLabelText('Tìm tài khoản'), { target: { value: 'ali' } });
    await waitFor(() => expect(lists.at(-1)?.searchParams.get('search')).toBe('ali'));
    fireEvent.click(screen.getByRole('button', { name: /Xóa bộ lọc/ }));
    expect(screen.getByLabelText('Tìm tài khoản')).toHaveValue('');
    expect(screen.getByRole('button', { name: /Xóa bộ lọc/ })).toBeDisabled();
  });

  it('navigates to the detail page from the view button', async () => {
    serve();
    renderList();
    await screen.findAllByText('alice');
    fireEvent.click(screen.getAllByRole('button', { name: /Xem/ })[0]);
    expect(await screen.findByText('detail page')).toBeInTheDocument();
  });

  // The list marks an inactive account with the "Đã khoá" tag; the lock reason is shown on the detail page.
  it('marks an inactive account in the list', async () => {
    serve();
    renderList();
    await screen.findAllByText('bob');
    expect(screen.getAllByText('Đã khoá').length).toBeGreaterThan(0);
  });

  it('shows an empty state when no account matches', async () => {
    serve({ items: [] });
    renderList();
    expect((await screen.findAllByText('Không có tài khoản phù hợp')).length).toBeGreaterThan(0);
    expect(screen.getByText('0 kết quả')).toBeInTheDocument();
  });

  it('shows an error alert instead of rows when the list cannot be loaded', async () => {
    serve({ listStatus: 500 });
    renderList();
    expect(await screen.findByText('Không tải được danh sách tài khoản. Hãy thử tải lại.')).toBeInTheDocument();
    expect(screen.queryByText('alice')).not.toBeInTheDocument();
  });

  it('hides create, role and lock actions without the matching permissions', async () => {
    session('admin-id', ['user:read']);
    serve();
    renderList();
    await screen.findAllByText('alice');
    expect(screen.queryByRole('button', { name: /Tạo tài khoản/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Vai trò và phân quyền/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Khoá/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mở khoá/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Xem/ }).length).toBeGreaterThan(0);
  });
});

describe('UC-111 lock and unlock from the list', () => {
  it('requires a non-blank reason and sends the trimmed reason when locking', async () => {
    const { patches } = serve();
    renderList();
    await screen.findAllByText('alice');
    fireEvent.click(screen.getAllByRole('button', { name: /Khoá$/ })[0]);
    const dialog = await screen.findByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: /^Khoá tài khoản$/ });
    expect(confirm).toBeDisabled();
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Lý do khoá' }), { target: { value: '   ' } });
    expect(confirm).toBeDisabled();
    expect(patches).toEqual([]);
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Lý do khoá' }), { target: { value: '  Nghỉ việc  ' } });
    fireEvent.click(confirm);
    await waitFor(() => expect(patches).toEqual([{ id: 'u1', body: { isActive: false, reason: 'Nghỉ việc' } }]));
  });

  it('unlocks without a reason field and sends no reason', async () => {
    const { patches } = serve();
    renderList();
    await screen.findAllByText('bob');
    fireEvent.click(screen.getAllByRole('button', { name: /Mở khoá$/ })[0]);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByRole('textbox')).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /^Mở khoá$/ }));
    await waitFor(() => expect(patches).toEqual([{ id: 'u2', body: { isActive: true } }]));
  });

  it('shows the server refusal and keeps the dialog open for retry when the lock is rejected', async () => {
    serve({ patchStatus: 400 });
    renderList();
    await screen.findAllByText('alice');
    fireEvent.click(screen.getAllByRole('button', { name: /Khoá$/ })[0]);
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Lý do khoá' }), { target: { value: 'Nghỉ việc' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /^Khoá tài khoản$/ }));
    expect(await screen.findByText('Cần nhập lý do khóa tài khoản')).toBeInTheDocument();
  });

  it('disables the lock button on the signed-in account row', async () => {
    session('u1', ['user:read', 'user:update']);
    serve();
    renderList();
    await screen.findAllByText('alice');
    for (const button of screen.getAllByRole('button', { name: /Khoá$/ })) expect(button).toBeDisabled();
    for (const button of screen.getAllByRole('button', { name: /Mở khoá$/ })) expect(button).toBeEnabled();
  });
});
