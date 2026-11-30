import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { store } from '@app/store';
import { LoginPage } from '@features/auth/LoginPage';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

const mockLogin = vi.fn();
vi.mock('@features/auth/authApi', () => ({
  useLoginMutation: () => [mockLogin],
  useLazyGetMeQuery: () => [vi.fn()],
}));

const refuse = (message: string) => mockLogin.mockReturnValue({ unwrap: () => Promise.reject({ status: 401, data: { message } }) });
function renderLogin() { render(<Provider store={store}><LoginPage /></Provider>); }
function fill(username: string, password: string) {
  fireEvent.change(screen.getByLabelText('Tên đăng nhập hoặc Email'), { target: { value: username } });
  fireEvent.change(screen.getByLabelText('Mật khẩu', { exact: true }), { target: { value: password } });
}
const submit = () => fireEvent.click(screen.getByRole('button', { name: /Đăng nhập hệ thống/ }));

beforeEach(() => { localStorage.clear(); mockNavigate.mockClear(); mockLogin.mockReset(); });
afterEach(cleanup);

const FAKE_PASSWORD = 'test-only';

describe('UC-106 sign-in refusal paths', () => {
  it('shows the server message for wrong credentials or an inactive account and stores no session', async () => {
    refuse('Tên đăng nhập hoặc mật khẩu không chính xác');
    renderLogin();
    fill('locked@example.test', FAKE_PASSWORD);
    submit();
    expect(await screen.findByText('Tên đăng nhập hoặc mật khẩu không chính xác')).toBeInTheDocument();
    expect(mockLogin).toHaveBeenCalledWith({ username: 'locked@example.test', password: FAKE_PASSWORD });
    expect(localStorage.getItem('claim_access_token')).toBeNull();
    expect(localStorage.getItem('tile_erp_user')).toBeNull();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('does not call the API for a blank username or password', () => {
    renderLogin();
    fill('   ', FAKE_PASSWORD);
    submit();
    expect(screen.getByText('Vui lòng nhập tên đăng nhập hoặc email.')).toBeInTheDocument();
    fill('user@example.test', '   ');
    submit();
    expect(screen.getByText('Vui lòng nhập mật khẩu.')).toBeInTheDocument();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('does not call the API for a password shorter than 8 characters', () => {
    renderLogin();
    fill('user@example.test', 'short');
    submit();
    expect(screen.getByText('Mật khẩu phải từ 8 ký tự trở lên.')).toBeInTheDocument();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('temporarily locks the form after five consecutive failures and stops calling the API', async () => {
    refuse('Tên đăng nhập hoặc mật khẩu không chính xác');
    renderLogin();
    fill('user@example.test', 'Wrong-Pass-123');
    for (let attempt = 1; attempt <= 5; attempt++) {
      submit();
      await waitFor(() => expect(mockLogin).toHaveBeenCalledTimes(attempt));
      await waitFor(() => expect(screen.getByRole('button', { name: /Đăng nhập hệ thống/ })).toBeEnabled());
    }
    expect(await screen.findByText('Bạn đã nhập sai 5 lần liên tiếp. Tài khoản tạm khoá 5 phút.')).toBeInTheDocument();
    submit();
    expect(await screen.findByText(/Tài khoản tạm khoá, vui lòng thử lại sau/)).toBeInTheDocument();
    expect(mockLogin).toHaveBeenCalledTimes(5);
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});
