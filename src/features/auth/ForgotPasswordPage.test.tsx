import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import { baseApi } from '@shared/lib';
import { server } from '@test/msw/server';
import { ForgotPasswordPage } from './ForgotPasswordPage';

function renderPage() {
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer }, middleware: (g) => g().concat(baseApi.middleware) });
  return render(<Provider store={store}><MemoryRouter initialEntries={['/forgot']}><ForgotPasswordPage /></MemoryRouter></Provider>);
}

function serve() {
  const calls: { url: string; body: Record<string, unknown> }[] = [];
  let resets = 0;
  server.use(
    http.post('*/auth/forgot-password', async ({ request }) => {
      calls.push({ url: 'password', body: (await request.json()) as Record<string, unknown> });
      return HttpResponse.json({ success: true, message: 'ok' });
    }),
    http.post('*/auth/forgot-password/otp', async ({ request }) => {
      calls.push({ url: 'otp', body: (await request.json()) as Record<string, unknown> });
      return HttpResponse.json({ success: true, message: 'ok', data: { challengeToken: 'tok', maskedEmail: 'a*@example.test', expiresAt: '2026-11-23T10:10:00Z', resendAfterSeconds: 60 } });
    }),
    http.post('*/auth/forgot-password/reset', async ({ request }) => {
      calls.push({ url: 'reset', body: (await request.json()) as Record<string, unknown> });
      resets += 1;
      if (resets === 1) return HttpResponse.json({ success: false, message: 'Mã xác thực không đúng. Còn 4 lần thử.', fieldErrors: [{ path: 'body.otp', message: 'Mã xác thực không đúng. Còn 4 lần thử.' }] }, { status: 400 });
      return HttpResponse.json({ success: true, message: 'Đã đặt lại mật khẩu.' });
    }),
  );
  return calls;
}

const typeCode = (code: string) => {
  const inputs = screen.getAllByRole('textbox').filter((el) => el.closest('[aria-label="Mã xác thực 6 chữ số"]'));
  code.split('').forEach((digit, index) => fireEvent.input(inputs[index], { target: { value: digit } }));
};

afterEach(() => cleanup());

describe('Quên mật khẩu', () => {
  it('offers both methods, with OTP selected by default', () => {
    renderPage();
    expect(screen.getByRole('radio', { name: /Nhận mã OTP và tự đặt mật khẩu/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /Nhận mật khẩu mới qua email/ })).not.toBeChecked();
  });

  it('keeps the random-password option: sends the email and shows the neutral confirmation', async () => {
    const calls = serve();
    renderPage();
    fireEvent.click(screen.getByRole('radio', { name: /Nhận mật khẩu mới qua email/ }));
    fireEvent.change(screen.getByLabelText('Email tài khoản'), { target: { value: 'a@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: /Gửi mật khẩu mới/ }));
    expect(await screen.findByText('Đã gửi yêu cầu')).toBeInTheDocument();
    expect(calls).toEqual([{ url: 'password', body: { email: 'a@example.test' } }]);
  });

  it('OTP option: code + chosen password; a wrong code shows the server message, a weak password never leaves the page', async () => {
    const calls = serve();
    renderPage();
    fireEvent.change(screen.getByLabelText('Email tài khoản'), { target: { value: ' a@example.test ' } });
    fireEvent.click(screen.getByRole('button', { name: /Gửi mã xác thực/ }));
    expect(await screen.findByText(/a\*@example\.test/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gửi lại mã sau/ })).toBeDisabled();

    typeCode('111111');
    fireEvent.change(screen.getByLabelText('Mật khẩu mới'), { target: { value: 'weakpass' } });
    fireEvent.change(screen.getByLabelText('Nhập lại mật khẩu mới'), { target: { value: 'weakpass' } });
    fireEvent.click(screen.getByRole('button', { name: /^Đặt mật khẩu mới$/ }));
    expect(await screen.findByText('Mật khẩu mới chưa đạt yêu cầu bên dưới.')).toBeInTheDocument();
    expect(calls.filter((c) => c.url === 'reset')).toHaveLength(0);

    fireEvent.change(screen.getByLabelText('Mật khẩu mới'), { target: { value: 'NewPass123' } });
    fireEvent.change(screen.getByLabelText('Nhập lại mật khẩu mới'), { target: { value: 'NewPass123' } });
    fireEvent.click(screen.getByRole('button', { name: /^Đặt mật khẩu mới$/ }));
    expect(await screen.findByText('Mã xác thực không đúng. Còn 4 lần thử.')).toBeInTheDocument();

    typeCode('222222');
    fireEvent.click(screen.getByRole('button', { name: /^Đặt mật khẩu mới$/ }));
    expect(await screen.findByText('Đã đặt lại mật khẩu')).toBeInTheDocument();
    await waitFor(() => expect(calls).toEqual([
      { url: 'otp', body: { email: 'a@example.test' } },
      { url: 'reset', body: { challengeToken: 'tok', otp: '111111', newPassword: 'NewPass123' } },
      { url: 'reset', body: { challengeToken: 'tok', otp: '222222', newPassword: 'NewPass123' } },
    ]));
    expect(screen.getByRole('link', { name: /Về trang đăng nhập/ })).toHaveAttribute('href', '/login');
  });

  it('shows the cooldown message from the server and keeps the email step', async () => {
    server.use(http.post('*/auth/forgot-password/otp', () => HttpResponse.json({ success: false, message: 'Vui lòng chờ 42 giây trước khi gửi lại mã', details: { retryAfterSeconds: 42 } }, { status: 429 })));
    renderPage();
    fireEvent.change(screen.getByLabelText('Email tài khoản'), { target: { value: 'a@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: /Gửi mã xác thực/ }));
    expect(await screen.findByText('Vui lòng chờ 42 giây trước khi gửi lại mã')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gửi mã \(4[12]s\)/ })).toBeDisabled();
  });
});
