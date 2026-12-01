import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { RolePermissionsPage } from '@features/accounts/detail/RolePermissionsPage';
const mocks = vi.hoisted(() => ({ save: vi.fn(), create: vi.fn(), allowed: true }));
vi.mock('@shared/hooks/useCurrentRole', () => ({ useHasPermission: () => mocks.allowed }));
vi.mock('@features/accounts/api/accountsApi', () => ({
  useGetUsersQuery: () => ({ data: { data: { items: [], total: 0 } } }),
  useUpdateUserMutation: () => [vi.fn()],
  useGetRolesQuery: () => ({ data: { data: [{ id: 'custom', code: 'CUSTOM_PICKER', name: 'Nhân viên soạn riêng', userCount: 2, permissions: ['picking_task:read'] }, { id: 'second', code: 'CUSTOM_CONFIRM', name: 'Nhân viên xác nhận', userCount: 1, permissions: ['picking_task:confirm'] }] } }),
  usePermissionsQuery: () => ({ data: { data: [{ id: 'read', code: 'picking_task:read', name: 'Xem nhiệm vụ soạn' }, { id: 'confirm', code: 'picking_task:confirm', name: 'Xác nhận soạn' }] } }),
  useUpdateRolePermissionsMutation: () => [mocks.save, { isLoading: false }],
  useCreateRoleMutation: () => [mocks.create, { isLoading: false }],
}));
beforeEach(() => { vi.clearAllMocks(); mocks.allowed = true; mocks.save.mockReturnValue({ unwrap: () => Promise.resolve({}) }); });
describe('native role permissions', () => {

  it('shows custom server roles and saves exactly their granted permissions', async () => {
    render(<MemoryRouter><RolePermissionsPage /></MemoryRouter>);
    expect(screen.getByText('Nhân viên soạn riêng, 2 tài khoản')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lưu quyền' })).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Xác nhận soạn' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lưu quyền' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Xác nhận lưu' }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith({ roleCode: 'CUSTOM_PICKER', permissionCodes: ['picking_task:read', 'picking_task:confirm'] }));
  });

  it('creates a custom role with only checked catalogue permissions', async () => {
    mocks.create.mockReturnValue({ unwrap: () => Promise.resolve({ data: { id: 'new' } }) });
    render(<MemoryRouter><RolePermissionsPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Tạo vai trò' }));
    fireEvent.change(screen.getByLabelText('Mã vai trò'), { target: { value: 'CUSTOM_NEW' } });
    fireEvent.change(screen.getByLabelText('Tên vai trò'), { target: { value: 'Vai trò mới' } });
    fireEvent.click(screen.getAllByRole('checkbox', { name: 'Xác nhận soạn' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Lưu vai trò mới' }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ code: 'CUSTOM_NEW', name: 'Vai trò mới', permissionCodes: ['picking_task:confirm'] })));
  });
});
