import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { RolePermissionsPage } from './RolePermissionsPage';
const mocks = vi.hoisted(() => ({ save: vi.fn(), create: vi.fn(), allowed: true }));
vi.mock('@shared/hooks/useCurrentRole', () => ({ useHasPermission: () => mocks.allowed }));
vi.mock('../api/accountsApi', () => ({
  useGetUsersQuery: () => ({ data: { data: { items: [], total: 0 } } }),
  useUpdateUserMutation: () => [vi.fn()],
  useGetRolesQuery: () => ({ data: { data: [{ id: 'custom', code: 'CUSTOM_PICKER', name: 'Nhân viên soạn riêng', userCount: 2, permissions: ['picking_task:read'] }, { id: 'second', code: 'CUSTOM_CONFIRM', name: 'Nhân viên xác nhận', userCount: 1, permissions: ['picking_task:confirm'] }] } }),
  usePermissionsQuery: () => ({ data: { data: [{ id: 'read', code: 'picking_task:read', name: 'Xem nhiệm vụ soạn' }, { id: 'confirm', code: 'picking_task:confirm', name: 'Xác nhận soạn' }] } }),
  useUpdateRolePermissionsMutation: () => [mocks.save, { isLoading: false }],
  useCreateRoleMutation: () => [mocks.create, { isLoading: false }],
}));
beforeEach(() => { vi.clearAllMocks(); mocks.allowed = true; mocks.save.mockReturnValue({ unwrap: () => Promise.resolve({}) }); });
describe('native role permissions', () => {
  it('shows the selected role permissions immediately and preserves each role draft independently', () => {
    render(<MemoryRouter><RolePermissionsPage /></MemoryRouter>);
    expect(screen.getByRole('table', { name: 'Bảng phân quyền' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Xem nhiệm vụ soạn' })).toBeChecked();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Xem nhiệm vụ soạn' }));
    fireEvent.click(screen.getByRole('button', { name: /Nhân viên xác nhận/ }));
    expect(screen.getByRole('checkbox', { name: 'Xem nhiệm vụ soạn' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Xác nhận soạn' })).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: /Nhân viên soạn riêng/ }));
    expect(screen.getByRole('checkbox', { name: 'Xem nhiệm vụ soạn' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Xác nhận soạn' })).not.toBeChecked();
  });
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
    expect(screen.getByRole('checkbox', { name: 'Xem nhiệm vụ soạn' })).toBeDisabled();
  });
  it('adds and removes individual permissions without expanding them to other actions', async () => {
    render(<MemoryRouter><RolePermissionsPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Xem nhiệm vụ soạn' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Xác nhận soạn' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lưu quyền' }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith({ roleCode: 'CUSTOM_PICKER', permissionCodes: ['picking_task:confirm'] }));
  });
  it('group selection under search preserves permissions hidden by the filter', async () => {
    render(<MemoryRouter><RolePermissionsPage /></MemoryRouter>);
    fireEvent.change(screen.getByRole('textbox', { name: 'Tìm quyền' }), { target: { value: 'Xác nhận' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Chọn nhóm Soạn hàng' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lưu quyền' }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith({ roleCode: 'CUSTOM_PICKER', permissionCodes: ['picking_task:read', 'picking_task:confirm'] }));
  });
  it('keeps selected permissions after failed save and lets the user restore them', async () => {
    mocks.save.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: 'Không có quyền cập nhật' } }) });
    render(<MemoryRouter><RolePermissionsPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Xác nhận soạn' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lưu quyền' }));
    expect(await screen.findByText('Không có quyền cập nhật')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Xác nhận soạn' })).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Khôi phục quyền đã lưu' }));
    expect(screen.getByRole('checkbox', { name: 'Xác nhận soạn' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Xem nhiệm vụ soạn' })).toBeChecked();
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
