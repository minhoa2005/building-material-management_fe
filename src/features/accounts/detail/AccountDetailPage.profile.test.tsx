import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { AccountDetailPage } from './AccountDetailPage';

type Account = Record<string, unknown>;
const options = { roles: [{ id: 'r1', code: 'SALES', name: 'Nhân viên bán hàng' }], warehouses: [{ id: 'w1', code: 'WH-1', name: 'Kho Một' }] };
const baseAccount = (): Account => ({
  id: 'employee', username: 'staff', fullName: 'Nguyễn Văn A', email: 'staff@example.test', phone: '0900000001',
  role: 'sales', roles: ['sales'], warehouseIds: ['w1'], status: 'active', createdAt: '2026-01-01', lastLogin: '2026-01-02',
});

function session(id: string, permissions: string[]) {
  localStorage.setItem('tile_erp_user', JSON.stringify({ id, role: 'admin', permissions }));
}

/** Serves one stateful account and records every write request body. */
function serve(initial: Account, overrides: { put?: () => Response; patch?: () => Response } = {}) {
  const writes: { method: string; body: Record<string, unknown> }[] = [];
  let account = initial;
  server.use(
    http.get('*/users/options', () => HttpResponse.json({ success: true, data: options })),
    http.get('*/users/:id', () => HttpResponse.json({ success: true, data: account })),
    http.put('*/users/:id', async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      writes.push({ method: 'PUT', body });
      if (overrides.put) return overrides.put();
      account = { ...account, ...body };
      return HttpResponse.json({ success: true, data: account });
    }),
    http.patch('*/users/:id/status', async ({ request }) => {
      const body = (await request.json()) as { isActive: boolean; reason?: string };
      writes.push({ method: 'PATCH', body });
      if (overrides.patch) return overrides.patch();
      account = { ...account, status: body.isActive ? 'active' : 'inactive', lockReason: body.isActive ? undefined : body.reason };
      return HttpResponse.json({ success: true, data: account });
    }),
  );
  return writes;
}

function renderDetail() {
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) });
  return render(<Provider store={store}><MemoryRouter initialEntries={['/accounts/employee']}><Routes><Route path="/accounts/:id" element={<AccountDetailPage />} /></Routes></MemoryRouter></Provider>);
}

beforeEach(() => session('admin-id', ['user:read', 'user:update']));
afterEach(() => { cleanup(); localStorage.clear(); });

describe('UC-108 account detail', () => {
  it('shows the account profile, role name and assigned warehouses', async () => {
    serve(baseAccount());
    renderDetail();
    expect(await screen.findByText('staff · Nguyễn Văn A')).toBeInTheDocument();
    const summary = screen.getByText('Tên đăng nhập').closest('dl') as HTMLElement;
    expect(summary).toHaveTextContent('Nhân viên bán hàng');
    expect(summary).toHaveTextContent('staff@example.test');
    expect(summary).toHaveTextContent('0900000001');
    expect(summary).toHaveTextContent('Kho Một');
    expect(summary).not.toHaveTextContent('Lý do khoá');
    expect(screen.getByText('Hoạt động')).toBeInTheDocument();
  });

  it('shows the lock reason of an inactive account and a placeholder for legacy locks without one', async () => {
    serve({ ...baseAccount(), status: 'inactive', lockReason: 'Nghỉ việc' });
    renderDetail();
    expect(await screen.findByText('Nghỉ việc')).toBeInTheDocument();
    cleanup();
    serve({ ...baseAccount(), status: 'inactive' });
    renderDetail();
    expect(await screen.findByText('Không có lý do (dữ liệu cũ)')).toBeInTheDocument();
  });

  it('reports a load failure with a retry action instead of an empty profile', async () => {
    server.use(
      http.get('*/users/options', () => HttpResponse.json({ success: true, data: options })),
      http.get('*/users/:id', () => HttpResponse.json({ message: 'Không tìm thấy người dùng' }, { status: 404 })),
    );
    renderDetail();
    expect(await screen.findByText('Không tải được tài khoản.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lưu thay đổi' })).not.toBeInTheDocument();
  });
});

describe('admin email change by OTP', () => {
  it('sends the OTP to the new address, then confirms with the code and shows the new email', async () => {
    serve(baseAccount());
    const calls: { url: string; body: Record<string, unknown> }[] = [];
    server.use(
      http.post('*/users/:id/email/otp', async ({ request }) => {
        calls.push({ url: 'otp', body: (await request.json()) as Record<string, unknown> });
        return HttpResponse.json({ success: true, data: { challengeToken: 'tok', maskedEmail: 'ne*@example.test', expiresAt: '2026-11-23T10:10:00Z', resendAfterSeconds: 60 } });
      }),
      http.post('*/users/:id/email', async ({ request }) => {
        calls.push({ url: 'confirm', body: (await request.json()) as Record<string, unknown> });
        return HttpResponse.json({ success: true, data: { ...baseAccount(), email: 'new@example.test' } });
      }),
    );
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: /Đổi email/ }));
    fireEvent.change(await screen.findByLabelText('Email mới'), { target: { value: 'new@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: /Gửi mã xác thực/ }));
    expect(await screen.findByText('ne*@example.test')).toBeInTheDocument();
    expect(screen.getByText(/đọc mã cho bạn/)).toBeInTheDocument();
    const inputs = screen.getAllByRole('textbox').filter((el) => el.closest('[aria-label="Mã xác thực 6 chữ số"]'));
    '123456'.split('').forEach((digit, index) => fireEvent.input(inputs[index], { target: { value: digit } }));
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận đổi email/ }));
    expect(await screen.findByText('Đã đổi email tài khoản thành new@example.test.')).toBeInTheDocument();
    expect(calls).toEqual([{ url: 'otp', body: { newEmail: 'new@example.test' } }, { url: 'confirm', body: { challengeToken: 'tok', otp: '123456' } }]);
  });
});

describe('UC-110 profile update', () => {
  it('sends the new name and phone, never email or a status field (email is read-only here)', async () => {
    const writes = serve(baseAccount());
    renderDetail();
    fireEvent.change(await screen.findByLabelText('Họ tên'), { target: { value: 'Nguyễn Văn B' } });
    expect(screen.getByLabelText('Email')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Điện thoại'), { target: { value: '0900000002' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(await screen.findByText('Đã lưu thông tin tài khoản.')).toBeInTheDocument();
    expect(writes).toEqual([{ method: 'PUT', body: { fullName: 'Nguyễn Văn B', phone: '0900000002' } }]);
    expect(writes[0].body).not.toHaveProperty('isActive');
    expect(writes[0].body).not.toHaveProperty('lockReason');
    await waitFor(() => expect(screen.getByText('staff · Nguyễn Văn B')).toBeInTheDocument());
    expect(screen.getByText('Hoạt động')).toBeInTheDocument();
  });

  it('keeps an inactive account inactive with its lock reason after a profile save', async () => {
    const writes = serve({ ...baseAccount(), status: 'inactive', lockReason: 'Nghỉ việc' });
    renderDetail();
    fireEvent.change(await screen.findByLabelText('Họ tên'), { target: { value: 'Nguyễn Văn B' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(await screen.findByText('Đã lưu thông tin tài khoản.')).toBeInTheDocument();
    expect(writes).toEqual([{ method: 'PUT', body: { fullName: 'Nguyễn Văn B' } }]);
    expect(screen.getByText('Đã vô hiệu hóa')).toBeInTheDocument();
    expect(screen.getByText('Nghỉ việc')).toBeInTheDocument();
  });

  it('shows the server refusal and keeps the typed values when the update is forbidden', async () => {
    serve(baseAccount(), { put: () => HttpResponse.json({ success: false, message: 'Bạn không có quyền thực hiện hành động này' }, { status: 403 }) as unknown as Response });
    renderDetail();
    fireEvent.change(await screen.findByLabelText('Họ tên'), { target: { value: 'Nguyễn Văn B' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(await screen.findByText('Bạn không có quyền thực hiện hành động này')).toBeInTheDocument();
    expect(screen.getByLabelText('Họ tên')).toHaveValue('Nguyễn Văn B');
    expect(screen.queryByText('Đã lưu thông tin tài khoản.')).not.toBeInTheDocument();
  });

  it('is read-only without user:update and sends no write request', async () => {
    session('admin-id', ['user:read']);
    const writes = serve(baseAccount());
    renderDetail();
    expect(await screen.findByText('staff · Nguyễn Văn A')).toBeInTheDocument();
    expect(screen.queryByLabelText('Họ tên')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lưu thay đổi' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Vô hiệu hóa tài khoản' })).not.toBeInTheDocument();
    expect(writes).toEqual([]);
  });
});

describe('UC-111 lock and unlock from the detail page', () => {
  it('requires a non-blank reason before the lock can be confirmed', async () => {
    const writes = serve(baseAccount());
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Vô hiệu hóa tài khoản' }));
    const confirm = screen.getByRole('button', { name: /^Khoá tài khoản$/ });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Lý do khoá' }), { target: { value: '   ' } });
    expect(confirm).toBeDisabled();
    fireEvent.click(confirm);
    expect(writes).toEqual([]);
  });

  it('sends the trimmed reason and then shows the account as locked with its reason', async () => {
    const writes = serve(baseAccount());
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Vô hiệu hóa tài khoản' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Lý do khoá' }), { target: { value: '  Nghỉ việc  ' } });
    fireEvent.click(screen.getByRole('button', { name: /^Khoá tài khoản$/ }));
    expect(await screen.findByText('Đã cập nhật trạng thái tài khoản.')).toBeInTheDocument();
    expect(writes).toEqual([{ method: 'PATCH', body: { isActive: false, reason: 'Nghỉ việc' } }]);
    expect(await screen.findByText('Đã vô hiệu hóa')).toBeInTheDocument();
    expect(screen.getByText('Nghỉ việc')).toBeInTheDocument();
  });

  it('unlocks without asking for a reason, sends no reason and no longer shows the old one', async () => {
    const writes = serve({ ...baseAccount(), status: 'inactive', lockReason: 'Nghỉ việc' });
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Kích hoạt tài khoản' }));
    expect(screen.queryByRole('textbox', { name: 'Lý do khoá' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Mở khoá$/ }));
    expect(await screen.findByText('Đã cập nhật trạng thái tài khoản.')).toBeInTheDocument();
    expect(writes).toEqual([{ method: 'PATCH', body: { isActive: true } }]);
    expect(await screen.findByText('Hoạt động')).toBeInTheDocument();
    expect(screen.queryByText('Nghỉ việc')).not.toBeInTheDocument();
  });

  it('shows the server refusal when the lock is rejected and leaves the account active', async () => {
    serve(baseAccount(), { patch: () => HttpResponse.json({ success: false, message: 'Không thể tự vô hiệu hóa tài khoản của chính mình' }, { status: 400 }) as unknown as Response });
    renderDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Vô hiệu hóa tài khoản' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Lý do khoá' }), { target: { value: 'Nghỉ việc' } });
    fireEvent.click(screen.getByRole('button', { name: /^Khoá tài khoản$/ }));
    expect(await screen.findByText('Không thể tự vô hiệu hóa tài khoản của chính mình')).toBeInTheDocument();
    expect(screen.getByText('Hoạt động')).toBeInTheDocument();
  });

  it('disables the lock button for the signed-in account itself', async () => {
    session('employee', ['user:read', 'user:update']);
    serve(baseAccount());
    renderDetail();
    expect(await screen.findByRole('button', { name: 'Vô hiệu hóa tài khoản' })).toBeDisabled();
  });
});
