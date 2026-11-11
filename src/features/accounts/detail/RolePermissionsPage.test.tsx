import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { RolePermissionsPage } from './RolePermissionsPage';
const mocks = vi.hoisted(() => ({ save: vi.fn(), create: vi.fn(), allowed: true }));
vi.mock('@shared/hooks/useCurrentRole', () => ({ useHasPermission: () => mocks.allowed }));
vi.mock('../api/accountsApi', () => ({
  useGetRolesQuery: () => ({ data: { data: [{ id: 'custom', code: 'CUSTOM_PICKER', name: 'Nhân viên soạn riêng', userCount: 2, permissions: ['picking_task:read'] }] } }),
  usePermissionsQuery: () => ({ data: { data: [{ id: 'read', code: 'picking_task:read', name: 'Xem nhiệm vụ soạn' }, { id: 'confirm', code: 'picking_task:confirm', name: 'Xác nhận soạn' }] } }),
  useUpdateRolePermissionsMutation: () => [mocks.save, { isLoading: false }],
  useCreateRoleMutation: () => [mocks.create, { isLoading: false }],
}));
beforeEach(() => { vi.clearAllMocks(); mocks.allowed = true; mocks.save.mockReturnValue({ unwrap: () => Promise.resolve({}) }); });
describe('native role permissions', () => {
  it('shows custom server roles and saves exactly their granted permissions', async () => {
    render(<MemoryRouter><RolePermissionsPage /></MemoryRouter>);
    expect(screen.getByText('Nhân viên soạn riêng · 2 tài khoản')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Lưu quyền' }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith({ roleCode: 'CUSTOM_PICKER', permissionCodes: ['picking_task:read'] }));
  });
  it('does not offer mutations when the session lacks write permissions', () => {
    mocks.allowed = false;
    render(<MemoryRouter><RolePermissionsPage /></MemoryRouter>);
    expect(screen.queryByRole('button', { name: 'Lưu quyền' })).not.toBeInTheDocument();
    expect(screen.queryByText('Tạo vai trò')).not.toBeInTheDocument();
  });
});
