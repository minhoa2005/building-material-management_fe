import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { ProfilePage } from './ProfilePage';

type Account = Record<string, unknown>;
const baseAccount = (): Account => ({
  id: 'u1', username: 'sales01', fullName: 'Nguyễn Văn A', email: 'a@example.test', phone: '0900000001',
  role: 'sales', roles: ['sales'], primaryRole: 'sales', roleCode: 'SALES', roleName: 'Nhân viên Bán hàng',
  permissions: ['sales_order:read', 'sales_order:create', 'inventory:read'], warehouseIds: ['w1'],
  warehouses: [{ id: 'w1', code: 'KHO-HN', name: 'Kho Hà Nội', isActive: true }], version: 3,
  createdAt: '2026-01-01T08:00:00.000Z', updatedAt: '2026-01-02T08:00:00.000Z',
});

function serve(initial: Account, overrides: { patch?: () => Response; password?: () => Response } = {}) {
  const writes: { url: string; body: Record<string, unknown> }[] = [];
  let account = initial;
  server.use(
    http.get('*/auth/me', () => HttpResponse.json({ success: true, data: account })),
    http.patch('*/auth/me', async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      writes.push({ url: 'PATCH /auth/me', body });
      if (overrides.patch) return overrides.patch();
      const { version, ...changes } = body;
      account = { ...account, ...changes, version: Number(version) + 1 };
      return HttpResponse.json({ success: true, data: account });
    }),
    http.post('*/auth/me/password', async ({ request }) => {
      writes.push({ url: 'POST /auth/me/password', body: (await request.json()) as Record<string, unknown> });
      return overrides.password ? overrides.password() : HttpResponse.json({ success: true, message: 'Đã đổi mật khẩu' });
    }),
  );
  return writes;
}

function renderPage(entry = '/profile') {
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: (g) => g().concat(baseApi.middleware) });
  return render(<Provider store={store}><MemoryRouter initialEntries={[entry]}><Routes><Route path="/profile" element={<ProfilePage />} /></Routes></MemoryRouter></Provider>);
}

beforeEach(() => localStorage.setItem('tile_erp_user', JSON.stringify({ id: 'u1', name: 'Nguyễn Văn A', role: 'sales', permissions: [] })));
afterEach(() => { cleanup(); localStorage.clear(); });

describe('Thông tin tài khoản', () => {
  it('shows the signed-in identity, role and personal details', async () => {
    serve(baseAccount());
    renderPage();
    const summary = await screen.findByRole('complementary', { name: 'Tóm tắt tài khoản' });
    expect(within(summary).getByText('Nguyễn Văn A')).toBeInTheDocument();
    expect(within(summary).getByText('@sales01')).toBeInTheDocument();
    expect(within(summary).getByText('Nhân viên Bán hàng')).toBeInTheDocument();
    expect(screen.getByText('0900000001')).toBeInTheDocument();
  });

  it('saves only changed contact fields with the version and syncs the session name', async () => {
    const writes = serve(baseAccount());
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Chỉnh sửa/ }));
    fireEvent.change(screen.getByLabelText('Họ và tên'), { target: { value: 'Trần Thị B' } });
    fireEvent.click(screen.getByRole('button', { name: /Lưu thay đổi/ }));
    await waitFor(() => expect(writes).toEqual([{ url: 'PATCH /auth/me', body: { fullName: 'Trần Thị B', version: 3 } }]));
    await waitFor(() => expect(JSON.parse(localStorage.getItem('tile_erp_user') ?? '{}').name).toBe('Trần Thị B'));
    expect(screen.queryByRole('button', { name: /Lưu thay đổi/ })).not.toBeInTheDocument();
  });

  it('offers a reload when the profile changed elsewhere and keeps the typed value', async () => {
    serve(baseAccount(), { patch: () => HttpResponse.json({ success: false, message: 'Xung đột', code: 'ERR-CORE-409-001' }, { status: 409 }) });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Chỉnh sửa/ }));
    fireEvent.change(screen.getByLabelText('Họ và tên'), { target: { value: 'Trần Thị B' } });
    fireEvent.click(screen.getByRole('button', { name: /Lưu thay đổi/ }));
    expect(await screen.findByText('Thông tin tài khoản vừa được cập nhật ở nơi khác.')).toBeInTheDocument();
    expect(screen.getByLabelText('Họ và tên')).toHaveValue('Trần Thị B');
  });

  it('lists assigned warehouses and grouped permissions read-only', async () => {
    serve(baseAccount());
    renderPage('/profile?tab=access');
    expect(await screen.findByText('Kho Hà Nội')).toBeInTheDocument();
    expect(screen.getByText('Yêu cầu mua hàng của khách')).toBeInTheDocument();
    expect(screen.getByText('Tồn kho')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Lưu/ })).not.toBeInTheDocument();
  });

  it('changes the password after client checks and maps a wrong current password to its field', async () => {
    const writes = serve(baseAccount(), {
      password: () => HttpResponse.json({ success: false, message: 'Mật khẩu hiện tại không chính xác', fieldErrors: [{ path: 'body.currentPassword', message: 'Mật khẩu hiện tại không chính xác' }] }, { status: 400 }),
    });
    renderPage('/profile?tab=security');
    fireEvent.change(await screen.findByLabelText('Mật khẩu hiện tại'), { target: { value: 'OldPass123' } });
    fireEvent.change(screen.getByLabelText('Mật khẩu mới'), { target: { value: 'weak' } });
    fireEvent.change(screen.getByLabelText('Nhập lại mật khẩu mới'), { target: { value: 'weak' } });
    fireEvent.click(screen.getByRole('button', { name: /^Đổi mật khẩu$/ }));
    expect(await screen.findByText('Mật khẩu mới chưa đạt yêu cầu bên dưới.')).toBeInTheDocument();
    expect(writes).toHaveLength(0);

    fireEvent.change(screen.getByLabelText('Mật khẩu mới'), { target: { value: 'NewPass123' } });
    fireEvent.change(screen.getByLabelText('Nhập lại mật khẩu mới'), { target: { value: 'NewPass123' } });
    fireEvent.click(screen.getByRole('button', { name: /^Đổi mật khẩu$/ }));
    await waitFor(() => expect(writes).toEqual([{ url: 'POST /auth/me/password', body: { currentPassword: 'OldPass123', newPassword: 'NewPass123' } }]));
    expect(await screen.findAllByText('Mật khẩu hiện tại không chính xác')).not.toHaveLength(0);
  });

  it('does not show the internal account id', async () => {
    serve(baseAccount());
    renderPage();
    await screen.findByRole('complementary', { name: 'Tóm tắt tài khoản' });
    expect(screen.queryByText('Mã tài khoản')).not.toBeInTheDocument();
    expect(screen.queryByText('u1')).not.toBeInTheDocument();
  });

  it('changes the own email with an OTP sent to the new address; a wrong code shows the server message', async () => {
    const account = baseAccount();
    serve(account);
    const calls: { url: string; body: Record<string, unknown> }[] = [];
    let attempts = 0;
    server.use(
      http.post('*/auth/me/email/otp', async ({ request }) => {
        calls.push({ url: 'otp', body: (await request.json()) as Record<string, unknown> });
        return HttpResponse.json({ success: true, data: { challengeToken: 'tok', maskedEmail: 'ne*@example.test', expiresAt: '2026-11-23T10:10:00Z', resendAfterSeconds: 60 } });
      }),
      http.post('*/auth/me/email', async ({ request }) => {
        calls.push({ url: 'confirm', body: (await request.json()) as Record<string, unknown> });
        attempts += 1;
        if (attempts === 1) return HttpResponse.json({ success: false, message: 'Mã xác thực không đúng. Còn 4 lần thử.', fieldErrors: [{ path: 'body.otp', message: 'Mã xác thực không đúng. Còn 4 lần thử.' }] }, { status: 400 });
        return HttpResponse.json({ success: true, data: { ...account, email: 'new@example.test', version: 4 } });
      }),
    );
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Đổi email/ }));
    fireEvent.change(await screen.findByLabelText('Email mới'), { target: { value: 'a@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: /Gửi mã xác thực/ }));
    expect(await screen.findByText('Email mới trùng với email hiện tại.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Email mới'), { target: { value: 'New@Example.test' } });
    fireEvent.click(screen.getByRole('button', { name: /Gửi mã xác thực/ }));
    expect(await screen.findByText('ne*@example.test')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gửi lại mã sau/ })).toBeDisabled();

    const typeCode = (code: string) => {
      const inputs = screen.getAllByRole('textbox').filter((el) => el.closest('[aria-label="Mã xác thực 6 chữ số"]'));
      code.split('').forEach((digit, index) => fireEvent.input(inputs[index], { target: { value: digit } }));
    };
    typeCode('111111');
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận đổi email/ }));
    await waitFor(() => expect(calls.length).toBe(2));
    expect(await screen.findByText('Mã xác thực không đúng. Còn 4 lần thử.')).toBeInTheDocument();
    typeCode('222222');
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận đổi email/ }));
    await waitFor(() => expect(calls.length).toBe(3));
    expect(calls).toEqual([
      { url: 'otp', body: { newEmail: 'New@Example.test' } },
      { url: 'confirm', body: { challengeToken: 'tok', otp: '111111' } },
      { url: 'confirm', body: { challengeToken: 'tok', otp: '222222' } },
    ]);
    await waitFor(() => expect(screen.getAllByText('new@example.test').length).toBeGreaterThan(0));
    expect(JSON.parse(localStorage.getItem('tile_erp_user') ?? '{}').email).toBe('new@example.test');
  });

  it('shows a retryable error when the account cannot be loaded', async () => {
    server.use(http.get('*/auth/me', () => HttpResponse.json({ success: false, message: 'Lỗi' }, { status: 500 })));
    renderPage();
    expect(await screen.findByText('Không tải được thông tin tài khoản.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Thử lại/ })).toBeInTheDocument();
  });
});
