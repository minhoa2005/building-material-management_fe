import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BulkRoleAssignment } from '@features/accounts/components/BulkRoleAssignment';

const mocks = vi.hoisted(() => ({ update: vi.fn(), allowed: true }));
vi.mock('@shared/hooks/useCurrentRole', () => ({ useHasPermission: () => mocks.allowed }));
vi.mock('@features/accounts/api/accountsApi', () => ({
  useGetUsersQuery: () => ({ data: { data: { items: [
    { id: 'a', username: 'alice', fullName: 'Alice', role: 'SALES' },
    { id: 'b', username: 'bob', fullName: 'Bob', role: 'WAREHOUSE' },
    { id: 'c', username: 'carol', fullName: 'Carol', role: 'OWNER' },
  ], total: 3 } } }),
  useUpdateUserMutation: () => [mocks.update],
}));

beforeEach(() => { mocks.update.mockReset(); mocks.allowed = true; });

describe('UC-112 bulk role assignment refusal paths', () => {
  it('reports partial failure, names the failed account and keeps it selected for retry', async () => {
    mocks.update.mockImplementation(({ id }: { id: string }) => ({ unwrap: () => (id === 'b' ? Promise.reject({ data: { message: 'Vai trò không hợp lệ' } }) : Promise.resolve({})) }));
    render(<BulkRoleAssignment roleCode="OWNER" />);
    fireEvent.click(screen.getAllByRole('checkbox')[1]);
    fireEvent.click(screen.getAllByRole('checkbox')[2]);
    fireEvent.click(screen.getByRole('button', { name: 'Gán vai trò cho tài khoản đã chọn' }));
    expect(await screen.findByText('Đã gán 1/2 tài khoản. Chưa gán được: bob.')).toBeInTheDocument();
    expect(screen.getByText('Đã chọn 1 tài khoản')).toBeInTheDocument();
  });

  it('does not allow selecting accounts that already hold the role and sends nothing until one is chosen', async () => {
    render(<BulkRoleAssignment roleCode="OWNER" />);
    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes[3]).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Gán vai trò cho tài khoản đã chọn' })).toBeDisabled();
    await waitFor(() => expect(mocks.update).not.toHaveBeenCalled());
  });

  it('renders nothing without user:update', () => {
    mocks.allowed = false;
    const { container } = render(<BulkRoleAssignment roleCode="OWNER" />);
    expect(container).toBeEmptyDOMElement();
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
