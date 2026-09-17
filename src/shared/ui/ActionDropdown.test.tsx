import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ActionDropdown, type ActionItem } from './ActionDropdown';

describe('ActionDropdown', () => {
  it('opens the menu and runs the clicked action', async () => {
    const onEdit = vi.fn();
    const actions: ActionItem[] = [{ key: 'edit', label: 'Chỉnh sửa', onClick: onEdit }];
    const user = userEvent.setup();
    render(<ActionDropdown actions={actions} onClose={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /Hành động/ }));
    await user.click(await screen.findByText('Chỉnh sửa'));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when the trailing "Đóng" item is clicked', async () => {
    const onClose = vi.fn();
    const actions: ActionItem[] = [{ key: 'edit', label: 'Chỉnh sửa', onClick: vi.fn() }];
    const user = userEvent.setup();
    render(<ActionDropdown actions={actions} onClose={onClose} />);

    await user.click(screen.getByRole('button', { name: /Hành động/ }));
    await user.click(await screen.findByText('Đóng'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
