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
      localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'admin', permissions: ['user:read', 'purchase_order:read', 'sales_order:read'] }));
      // Admin: mục đầu tiên trong sidebar là Quản lý tài khoản
      expect(getFirstSidebarRouteForRole('admin')).toBe('/accounts');
      expect(getFirstSidebarRouteForRole('ADMIN')).toBe('/accounts');

      // Owner: mục đầu tiên trong sidebar là Bảng điều hành
      expect(getFirstSidebarRouteForRole('owner')).toBe('/owner');
      expect(getFirstSidebarRouteForRole('OWNER')).toBe('/owner');

      // Warehouse: mục đầu tiên trong sidebar là Kho Vận & Lô Gạch
      expect(getFirstSidebarRouteForRole('warehouse')).toBe('/warehouse');

      // Sales: mục đầu tiên trong sidebar là Đơn bán
      expect(getFirstSidebarRouteForRole('sales')).toBe('/orders');

      // Accountant: mục đầu tiên trong sidebar là Đơn Mua Hàng
      expect(getFirstSidebarRouteForRole('accountant')).toBe('/purchase-orders');
    });

    it('getTargetRouteByRole alias behaves identically', () => {
      localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'admin', permissions: ['user:read', 'sales_order:read'] }));
      expect(getTargetRouteByRole('warehouse')).toBe('/warehouse');
      expect(getTargetRouteByRole('sales')).toBe('/orders');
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
    it('pushes the first sidebar route on successful login', async () => {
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
                permissions: ['sales_order:read', 'sales_order:create'],
              },
            },
          }),
      });

      render(<Provider store={store}><LoginPage /></Provider>);

      const submitButton = screen.getByRole('button', { name: /Đăng nhập hệ thống/i });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(mockLogin).toHaveBeenCalled();
        expect(mockNavigate).toHaveBeenCalledWith('/orders', { replace: true });
      });

      expect(localStorage.getItem('claim_access_token')).toBe('new-token-123');
      const savedUser = JSON.parse(localStorage.getItem('tile_erp_user') || '{}');
      expect(savedUser.role).toBe('sales');
    });
  });
});
