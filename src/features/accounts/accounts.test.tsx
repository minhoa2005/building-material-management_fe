import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountDetailPage } from './detail/AccountDetailPage';
import { CreateAccountPage } from './step/CreateAccountPage';

const mock = vi.hoisted(() => ({ update: vi.fn(), create: vi.fn(), status: vi.fn(), allowed: true, accountId: 'other' }));
vi.mock('@shared/hooks/useCurrentRole', () => ({ useHasPermission: () => mock.allowed, getCurrentUser: () => ({ id: mock.accountId }) }));
vi.mock('./api/accountsApi', () => ({
  useGetUserByIdQuery: () => ({ data: { data: { id: 'employee', username: 'staff', fullName: 'Nguyễn Văn A', email: 'staff@example.test', phone: '', role: 'custom', warehouseIds: ['inactive-warehouse'], status: 'active' } } }),
  useUserOptionsQuery: () => ({ data: { data: { roles: [{ id: 'r', code: 'CUSTOM', name: 'Nhân viên kho riêng' }], warehouses: [] } } }),
  useUpdateUserMutation: () => [mock.update, { isLoading: false }],
  useCreateUserMutation: () => [mock.create, { isLoading: false }],
  useToggleUserStatusMutation: () => [mock.status, { isLoading: false }],
  useRequestUserEmailOtpMutation: () => [vi.fn(), { isLoading: false }],
  useConfirmUserEmailMutation: () => [vi.fn(), { isLoading: false }],
}));
beforeEach(() => {
  vi.clearAllMocks(); mock.allowed = true; mock.accountId = 'other';
  mock.update.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  mock.create.mockReturnValue({ unwrap: () => Promise.resolve({ data: { id: 'new' } }) });
  mock.status.mockReturnValue({ unwrap: () => Promise.resolve({}) });
});
function detail() { render(<MemoryRouter initialEntries={['/accounts/employee']}><Routes><Route path="/accounts/:id" element={<AccountDetailPage />} /></Routes></MemoryRouter>); }

describe('account management', () => {
  it('updates only changed fields and does not resend inactive warehouse assignments or blank passwords', async () => {
    detail();
    fireEvent.change(screen.getByLabelText('Họ tên'), { target: { value: 'Nguyễn Văn B' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    await waitFor(() => expect(mock.update).toHaveBeenCalledWith({ id: 'employee', data: { fullName: 'Nguyễn Văn B' } }));
  });
  it('retains entered account data when saving fails', async () => {
    mock.update.mockReturnValue({ unwrap: () => Promise.reject({ data: { message: 'Lưu thất bại' } }) });
    detail();
    fireEvent.change(screen.getByLabelText('Họ tên'), { target: { value: 'Nguyễn Văn B' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(await screen.findByText('Lưu thất bại')).toBeInTheDocument();
    expect(screen.getByLabelText('Họ tên')).toHaveValue('Nguyễn Văn B');
  });
  it('requires status confirmation before calling the API', async () => {
    detail(); fireEvent.click(screen.getByRole('button', { name: 'Vô hiệu hóa tài khoản' }));
    expect(mock.status).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Lý do khoá' }), { target: { value: 'Nghỉ việc' } });
    fireEvent.click(screen.getByRole('button', { name: /^Khoá tài khoản$/ }));
    await waitFor(() => expect(mock.status).toHaveBeenCalledWith({ id: 'employee', isActive: false, reason: 'Nghỉ việc' }));
  });
  it('prevents self-deactivation in the UI', () => {
    mock.accountId = 'employee'; detail();
    expect(screen.getByRole('button', { name: 'Vô hiệu hóa tài khoản' })).toBeDisabled();
  });
  it('shows a read-only detail without write permission', () => {
    mock.allowed = false; detail();
    expect(screen.queryByRole('button', { name: 'Lưu thay đổi' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Vô hiệu hóa tài khoản' })).not.toBeInTheDocument();
    expect(screen.getByText('Nhân viên kho riêng')).toBeInTheDocument();
  });
  it('requires an email and creates a single-role account with backend-managed credentials', async () => {
    render(<MemoryRouter><CreateAccountPage /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Tên đăng nhập'), { target: { value: 'newstaff' } });
    fireEvent.change(screen.getByLabelText('Họ tên'), { target: { value: 'Nhân viên mới' } });
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Vai trò' }));
    fireEvent.click(await screen.findByText('Nhân viên kho riêng'));
    fireEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
    await waitFor(() => expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true'));
    expect(mock.create).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'newstaff@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
    await waitFor(() => expect(mock.create).toHaveBeenCalledWith({ username: 'newstaff', fullName: 'Nhân viên mới', roleCode: 'CUSTOM', email: 'newstaff@example.com', phone: undefined, warehouseIds: [], isActive: true }));
  });
});
