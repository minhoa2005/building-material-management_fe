import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BulkRoleAssignment } from './BulkRoleAssignment';

const mocks = vi.hoisted(() => ({ update: vi.fn() }));
vi.mock('@shared/hooks/useCurrentRole', () => ({ useHasPermission: () => true }));
vi.mock('../api/accountsApi', () => ({
  useGetUsersQuery: () => ({ data: { data: { items: [
    { id: 'a', username: 'alice', fullName: 'Alice', role: 'SALES' },
    { id: 'b', username: 'bob', fullName: 'Bob', role: 'WAREHOUSE' },
    { id: 'c', username: 'carol', fullName: 'Carol', role: 'OWNER' },
  ], total: 3 } } }),
  useUpdateUserMutation: () => [mocks.update],
}));
beforeEach(() => { mocks.update.mockReset(); mocks.update.mockReturnValue({ unwrap: () => Promise.resolve({}) }); });
describe('gán vai trò hàng loạt', () => {
  it('updates only the checked accounts', async () => {
    render(<BulkRoleAssignment roleCode="OWNER" />);
    fireEvent.click(screen.getAllByRole('checkbox')[1]);
    fireEvent.click(screen.getAllByRole('checkbox')[2]);
    fireEvent.click(screen.getByRole('button', { name: 'Gán vai trò cho tài khoản đã chọn' }));
    await waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(2));
    expect(mocks.update).toHaveBeenCalledWith({ id: 'a', data: { roleCode: 'OWNER' } });
    expect(mocks.update).toHaveBeenCalledWith({ id: 'b', data: { roleCode: 'OWNER' } });
  });
});
