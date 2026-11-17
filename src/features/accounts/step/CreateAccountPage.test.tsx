import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { CreateAccountPage } from './CreateAccountPage';

const options = { roles: [{ id: 'r1', code: 'SALES', name: 'Nhân viên bán hàng' }], warehouses: [{ id: 'w1', code: 'WH-1', name: 'Kho Một' }] };

function session(permissions: string[]) {
  localStorage.setItem('tile_erp_user', JSON.stringify({ id: 'admin-id', role: 'admin', permissions }));
}

function serve(create: { status: number; body: unknown } = { status: 201, body: { success: true, data: { id: 'new-id' } } }) {
  const posts: Record<string, unknown>[] = [];
  server.use(
    http.get('*/users/options', () => HttpResponse.json({ success: true, data: options })),
    http.post('*/users', async ({ request }) => {
      posts.push((await request.json()) as Record<string, unknown>);
      return HttpResponse.json(create.body as Record<string, unknown>, { status: create.status });
    }),
  );
  return posts;
}

function renderCreate() {
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });
  return render(<Provider store={store}><MemoryRouter initialEntries={['/accounts/create']}><Routes>
    <Route path="/accounts/create" element={<CreateAccountPage />} />
    <Route path="/accounts/:id" element={<p>detail of new account</p>} />
  </Routes></MemoryRouter></Provider>);
}

async function fillValid() {
  fireEvent.change(screen.getByLabelText('Tên đăng nhập'), { target: { value: 'newstaff' } });
  fireEvent.change(screen.getByLabelText('Họ tên'), { target: { value: 'Nhân viên mới' } });
  fireEvent.change(screen.getByLabelText('Mật khẩu', { exact: true }), { target: { value: 'test-pass-123' } });
  fireEvent.change(screen.getByLabelText('Nhập lại mật khẩu'), { target: { value: 'test-pass-123' } });
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Vai trò' }));
  fireEvent.click(await screen.findByText('Nhân viên bán hàng'));
}

beforeEach(() => session(['user:read', 'user:create']));
afterEach(() => { cleanup(); localStorage.clear(); });

describe('UC-109 create staff account', () => {
  it('posts the new account with one role and its warehouses, without the password confirmation, then opens its detail', async () => {
    const posts = serve();
    renderCreate();
    await fillValid();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Các kho được phân công' }));
    fireEvent.click(await screen.findByText('WH-1 · Kho Một'));
    fireEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
    expect(await screen.findByText('detail of new account')).toBeInTheDocument();
    expect(posts).toEqual([{ username: 'newstaff', fullName: 'Nhân viên mới', password: 'test-pass-123', roleCode: 'SALES', warehouseIds: ['w1'], isActive: true }]);
    expect(posts[0]).not.toHaveProperty('confirmPassword');
  });

  it('does not post when required fields are missing or too short', async () => {
    const posts = serve();
    renderCreate();
    await screen.findByRole('combobox', { name: 'Vai trò' });
    fireEvent.change(screen.getByLabelText('Tên đăng nhập'), { target: { value: 'ab' } });
    fireEvent.change(screen.getByLabelText('Họ tên'), { target: { value: 'A' } });
    fireEvent.change(screen.getByLabelText('Mật khẩu', { exact: true }), { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
    expect(await screen.findByText('Tên đăng nhập cần ít nhất 3 ký tự.')).toBeInTheDocument();
    expect(screen.getByText('Nhập họ tên từ 2 ký tự.')).toBeInTheDocument();
    expect(screen.getByText('Mật khẩu cần ít nhất 8 ký tự.')).toBeInTheDocument();
    expect(posts).toEqual([]);
  });

  it('does not post when everything is valid except the role', async () => {
    const posts = serve();
    renderCreate();
    await screen.findByRole('combobox', { name: 'Vai trò' });
    fireEvent.change(screen.getByLabelText('Tên đăng nhập'), { target: { value: 'newstaff' } });
    fireEvent.change(screen.getByLabelText('Họ tên'), { target: { value: 'Nhân viên mới' } });
    fireEvent.change(screen.getByLabelText('Mật khẩu', { exact: true }), { target: { value: 'test-pass-123' } });
    fireEvent.change(screen.getByLabelText('Nhập lại mật khẩu'), { target: { value: 'test-pass-123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
    // Absence check: give the async form validation time to settle before asserting nothing was sent.
    await new Promise(resolve => setTimeout(resolve, 500));
    expect(screen.queryByText('detail of new account')).not.toBeInTheDocument();
    expect(posts).toEqual([]);
  });

  it('shows the server refusal for a duplicate username and keeps the entered data', async () => {
    const posts = serve({ status: 400, body: { success: false, message: 'Tên đăng nhập đã được sử dụng' } });
    renderCreate();
    await fillValid();
    fireEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
    expect(await screen.findByText('Tên đăng nhập đã được sử dụng')).toBeInTheDocument();
    expect(posts).toHaveLength(1);
    expect(screen.getByLabelText('Tên đăng nhập')).toHaveValue('newstaff');
    expect(screen.getByLabelText('Họ tên')).toHaveValue('Nhân viên mới');
    expect(screen.queryByText('detail of new account')).not.toBeInTheDocument();
  });

  it('shows a permission message and no form without user:create', async () => {
    session(['user:read']);
    const posts = serve();
    renderCreate();
    expect(await screen.findByText('Bạn chưa có quyền tạo tài khoản.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Tên đăng nhập')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tạo tài khoản' })).not.toBeInTheDocument();
    await waitFor(() => expect(posts).toEqual([]));
  });

  it('blocks submission and offers a retry when roles and warehouses cannot be loaded', async () => {
    const posts = serve();
    server.use(http.get('*/users/options', () => HttpResponse.json({ success: false, message: 'Lỗi' }, { status: 500 })));
    renderCreate();
    expect(await screen.findByText('Không tải được vai trò và kho.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tạo tài khoản' })).toBeDisabled();
    expect(posts).toEqual([]);
  });
});
