import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginPage } from './LoginPage';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('renders brand header, role demo selectors, and form inputs', () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    expect(screen.getByText('CERATILE ERP')).toBeInTheDocument();
    expect(
      screen.getByText('Hệ thống Quản lý Kinh doanh & Kho Gạch Ốp Lát'),
    ).toBeInTheDocument();

    expect(screen.getByLabelText(/Tên đăng nhập hoặc Email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Mật khẩu/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Đăng nhập hệ thống/i })).toBeInTheDocument();

    // Check demo role cards
    expect(screen.getByText('Chủ cửa hàng')).toBeInTheDocument();
    expect(screen.getByText('Kinh doanh')).toBeInTheDocument();
    expect(screen.getByText('Kho vận')).toBeInTheDocument();
    expect(screen.getByText('Kế toán')).toBeInTheDocument();
  });

  it('switches role and populates credentials on role button click', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    const warehouseRoleBtn = screen.getByText('Kho vận');
    await user.click(warehouseRoleBtn);

    const usernameInput = screen.getByLabelText(/Tên đăng nhập hoặc Email/i) as HTMLInputElement;
    expect(usernameInput.value).toBe('warehouse@ceratile.vn');
  });

  it('shows an error message when fields are cleared and submitted', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    const usernameInput = screen.getByLabelText(/Tên đăng nhập hoặc Email/i);
    await user.clear(usernameInput);

    const submitBtn = screen.getByRole('button', { name: /Đăng nhập hệ thống/i });
    await user.click(submitBtn);

    expect(
      screen.getByText('Vui lòng nhập tên đăng nhập hoặc email.'),
    ).toBeInTheDocument();
  });

  it('opens and closes forgot password dialog', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    const forgotBtn = screen.getByRole('button', { name: /Quên mật khẩu\?/i });
    await user.click(forgotBtn);

    expect(screen.getByText('Quên mật khẩu tài khoản')).toBeInTheDocument();
    expect(screen.getByText(/1900 6868/)).toBeInTheDocument();

    const understandBtn = screen.getByRole('button', { name: /Đã hiểu/i });
    await user.click(understandBtn);
  });

  it('logs in successfully and navigates to owner dashboard for admin', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    const submitBtn = screen.getByRole('button', { name: /Đăng nhập hệ thống/i });
    await user.click(submitBtn);

    await waitFor(
      () => {
        expect(mockNavigate).toHaveBeenCalledWith('/owner');
      },
      { timeout: 2000 },
    );

    expect(localStorage.getItem('claim_access_token')).toBeTruthy();
    expect(localStorage.getItem('tile_erp_user')).toContain('Quản trị viên');
  });

  it('navigates to role-specific route when selecting another role', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );

    const warehouseBtn = screen.getByText('Kho vận');
    await user.click(warehouseBtn);

    const submitBtn = screen.getByRole('button', { name: /Đăng nhập hệ thống/i });
    await user.click(submitBtn);

    await waitFor(
      () => {
        expect(mockNavigate).toHaveBeenCalledWith('/warehouse');
      },
      { timeout: 2000 },
    );
  });
});
