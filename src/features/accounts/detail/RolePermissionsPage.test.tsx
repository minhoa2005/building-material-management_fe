import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { store } from '@app/store';
import { RolePermissionsPage } from './RolePermissionsPage';

const MOCK_ROLES_RESPONSE = {
  success: true,
  data: [
    {
      id: 'r-admin',
      code: 'ADMIN',
      roleKey: 'admin' as const,
      userCount: 1,
      permissions: [
        'access_control:read',
        'access_control:create',
        'access_control:update',
        'user:read',
        'user:create',
        'user:update',
      ],
    },
    {
      id: 'r-owner',
      code: 'OWNER',
      roleKey: 'owner' as const,
      userCount: 1,
      permissions: ['product:read', 'product:create', 'product:update'],
    },
  ],
};

vi.mock('@features/accounts/api/accountsApi', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('@features/accounts/api/accountsApi');
  return {
    ...actual,
    useGetRolesQuery: () => ({
      data: MOCK_ROLES_RESPONSE,
      isLoading: false,
    }),
    useUpdateRolePermissionsMutation: () => [vi.fn().mockReturnValue({ unwrap: () => Promise.resolve() })],
  };
});

describe('RolePermissionsPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders roles and module matrix correctly', async () => {
    render(
      <Provider store={store}>
        <MemoryRouter>
          <RolePermissionsPage />
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getAllByText('Vai Trò & Phân Quyền').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Quản lý Sản phẩm & Danh mục')).toBeInTheDocument();
    expect(screen.getByText('Phân quyền & Tài khoản')).toBeInTheDocument();
  });
});
