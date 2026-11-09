import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { LoginPage, getTargetRouteByRole } from './LoginPage';
import { getFirstSidebarRouteForRole } from '@app/routes.config';
import { Provider } from 'react-redux';
import { store } from '@app/store';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

const mockLogin = vi.fn();
const mockTriggerGetMe = vi.fn();

vi.mock('./authApi', () => ({
  useLoginMutation: () => [mockLogin],
  useLazyGetMeQuery: () => [mockTriggerGetMe],
}));

describe('LoginPage and Role Redirection (First sidebar route by role)', () => {
  beforeEach(() => {
    localStorage.clear();
    mockNavigate.mockClear();
    mockLogin.mockClear();
    mockTriggerGetMe.mockClear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe('getFirstSidebarRouteForRole mapping', () => {
    it('maps correctly to the first route in sidebar for each role', () => {
      // Admin: mục đầu tiên trong sidebar là Quản lý tài khoản
      expect(getFirstSidebarRouteForRole('admin')).toBe('/accounts');
      expect(getFirstSidebarRouteForRole('ADMIN')).toBe('/accounts');

      // Owner: mục đầu tiên trong sidebar là Bảng điều hành
      expect(getFirstSidebarRouteForRole('owner')).toBe('/owner');
      expect(getFirstSidebarRouteForRole('OWNER')).toBe('/owner');

      // Warehouse: mục đầu tiên trong sidebar là Kho Vận & Lô Gạch
      expect(getFirstSidebarRouteForRole('warehouse')).toBe('/warehouse');

      // Sales: mục đầu tiên trong sidebar là Yêu Cầu Xuất Kho
      expect(getFirstSidebarRouteForRole('sales')).toBe('/issue-requests');

      // Accountant: mục đầu tiên trong sidebar là Đơn Mua Hàng
      expect(getFirstSidebarRouteForRole('accountant')).toBe('/purchase-orders');
    });

    it('getTargetRouteByRole alias behaves identically', () => {
      expect(getTargetRouteByRole('warehouse')).toBe('/warehouse');
      expect(getTargetRouteByRole('sales')).toBe('/issue-requests');
      expect(getTargetRouteByRole('admin')).toBe('/accounts');
    });
  });

  describe('Already logged in verification on page load', () => {
    it('calls getMe/authMe and pushes the first sidebar route if valid token exists', async () => {
      localStorage.setItem('claim_access_token', 'valid-test-token');

      mockTriggerGetMe.mockReturnValue({
        unwrap: () =>
          Promise.resolve({
            data: {
              id: 'u-warehouse-01',
              username: 'warehouse@ceratile.vn',
              fullName: 'Nguyễn Văn Kho',
              roles: ['warehouse'],
              primaryRole: 'warehouse',
              permissions: ['inventory.view'],
            },
          }),
      });

      render(<Provider store={store}><LoginPage /></Provider>);

      await waitFor(() => {
        expect(mockTriggerGetMe).toHaveBeenCalled();
        expect(mockNavigate).toHaveBeenCalledWith('/warehouse', { replace: true });
      });

      const savedUser = JSON.parse(localStorage.getItem('tile_erp_user') || '{}');
      expect(savedUser.role).toBe('warehouse');
      expect(savedUser.name).toBe('Nguyễn Văn Kho');
    });

    it('clears token and shows login form if token verification fails', async () => {
      localStorage.setItem('claim_access_token', 'expired-token');

      mockTriggerGetMe.mockReturnValue({
        unwrap: () => Promise.reject({ status: 401 }),
      });

      render(<Provider store={store}><LoginPage /></Provider>);

      await waitFor(() => {
        expect(mockTriggerGetMe).toHaveBeenCalled();
        expect(mockNavigate).not.toHaveBeenCalled();
      });

      expect(localStorage.getItem('claim_access_token')).toBeNull();
      expect(screen.getByRole('button', { name: /Đăng nhập hệ thống/i })).toBeInTheDocument();
    });
  });

  describe('Login submission flow', () => {
    it('validates required fields before submitting', async () => {
      render(
        <Provider store={store}>
          <LoginPage />
        </Provider>,
      );

      const submitButton = screen.getByRole('button', { name: /Đăng nhập hệ thống/i });
      fireEvent.click(submitButton);

      expect(mockLogin).not.toHaveBeenCalled();
      expect(screen.getByText('Vui lòng nhập tên đăng nhập hoặc email.')).toBeInTheDocument();
    });

    it('pushes sales route when logging in as sales', async () => {
      mockLogin.mockReturnValue({
        unwrap: () =>
          Promise.resolve({
            data: {
              accessToken: 'new-token-123',
              user: {
                id: 'u-sales-01',
                username: 'sales@ceratile.vn',
                fullName: 'Lê Bán Hàng',
                roles: ['sales'],
                primaryRole: 'sales',
                permissions: ['orders.create'],
              },
            },
          }),
      });

      render(
        <Provider store={store}>
          <LoginPage />
        </Provider>,
      );

      const userInput = screen.getByLabelText(/Tên đăng nhập hoặc Email/i);
      const passInput = screen.getByLabelText(/Mật khẩu/i);
      fireEvent.change(userInput, { target: { value: 'sales@ceratile.vn' } });
      fireEvent.change(passInput, { target: { value: 'Sales@123' } });

      const submitButton = screen.getByRole('button', { name: /Đăng nhập hệ thống/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(mockLogin).toHaveBeenCalledWith({
          username: 'sales@ceratile.vn',
          password: 'Sales@123',
        });
        expect(mockNavigate).toHaveBeenCalledWith('/issue-requests', { replace: true });
      });

      expect(localStorage.getItem('claim_access_token')).toBe('new-token-123');
      const savedUser = JSON.parse(localStorage.getItem('tile_erp_user') || '{}');
      expect(savedUser.role).toBe('sales');
    });

    it('pushes warehouse route when logging in as warehouse', async () => {
      mockLogin.mockReturnValue({
        unwrap: () =>
          Promise.resolve({
            data: {
              accessToken: 'wh-token-456',
              user: {
                id: 'u-wh-01',
                username: 'warehouse@ceratile.vn',
                fullName: 'Trần Thủ Kho',
                roles: ['warehouse'],
                primaryRole: 'warehouse',
                permissions: ['inventory.manage'],
              },
            },
          }),
      });

      render(
        <Provider store={store}>
          <LoginPage />
        </Provider>,
      );

      const userInput = screen.getByLabelText(/Tên đăng nhập hoặc Email/i);
      const passInput = screen.getByLabelText(/Mật khẩu/i);
      fireEvent.change(userInput, { target: { value: 'warehouse@ceratile.vn' } });
      fireEvent.change(passInput, { target: { value: 'Kho@12345678' } });

      const submitButton = screen.getByRole('button', { name: /Đăng nhập hệ thống/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(mockLogin).toHaveBeenCalledWith({
          username: 'warehouse@ceratile.vn',
          password: 'Kho@12345678',
        });
        expect(mockNavigate).toHaveBeenCalledWith('/warehouse', { replace: true });
      });

      const savedUser = JSON.parse(localStorage.getItem('tile_erp_user') || '{}');
      expect(savedUser.role).toBe('warehouse');
    });

    it('pushes accountant route when logging in as accountant', async () => {
      mockLogin.mockReturnValue({
        unwrap: () =>
          Promise.resolve({
            data: {
              accessToken: 'acc-token-789',
              user: {
                id: 'u-acc-01',
                username: 'accountant@ceratile.vn',
                fullName: 'Vũ Kế Toán',
                roles: ['accountant'],
                primaryRole: 'accountant',
                permissions: ['finance.manage'],
              },
            },
          }),
      });

      render(
        <Provider store={store}>
          <LoginPage />
        </Provider>,
      );

      const userInput = screen.getByLabelText(/Tên đăng nhập hoặc Email/i);
      const passInput = screen.getByLabelText(/Mật khẩu/i);
      fireEvent.change(userInput, { target: { value: 'accountant@ceratile.vn' } });
      fireEvent.change(passInput, { target: { value: 'KeToan@123' } });

      const submitButton = screen.getByRole('button', { name: /Đăng nhập hệ thống/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(mockLogin).toHaveBeenCalledWith({
          username: 'accountant@ceratile.vn',
          password: 'KeToan@123',
        });
        expect(mockNavigate).toHaveBeenCalledWith('/purchase-orders', { replace: true });
      });

      const savedUser = JSON.parse(localStorage.getItem('tile_erp_user') || '{}');
      expect(savedUser.role).toBe('accountant');
    });
  });
});
