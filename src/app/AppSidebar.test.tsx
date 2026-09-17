import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { AppSidebar, type MenuGroup } from './AppSidebar';

describe('AppSidebar', () => {
  it("renders an empty nav when there are no menu groups (today's real state)", () => {
    render(
      <MemoryRouter>
        <AppSidebar groups={[]} isOpen />
      </MemoryRouter>,
    );
    expect(screen.getByRole('navigation')).toBeEmptyDOMElement();
  });

  it('renders a standalone group as a direct link', () => {
    const groups: MenuGroup[] = [
      { key: 'reserve', label: 'Tra cứu dự phòng', path: '/reserve-search' },
    ];
    render(
      <MemoryRouter>
        <AppSidebar groups={groups} isOpen />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Tra cứu dự phòng' })).toHaveAttribute(
      'href',
      '/reserve-search',
    );
  });

  it('expands a collapsible group to reveal its items on click', async () => {
    const groups: MenuGroup[] = [
      {
        key: 'contracts',
        label: 'Hợp đồng',
        items: [{ key: 'contracts-car', label: 'Hợp đồng xe cơ giới', path: '/contracts/car' }],
      },
    ];
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AppSidebar groups={groups} isOpen />
      </MemoryRouter>,
    );

    expect(screen.queryByRole('link', { name: 'Hợp đồng xe cơ giới' })).not.toBeInTheDocument();
    await user.click(screen.getByText('Hợp đồng'));
    expect(screen.getByRole('link', { name: 'Hợp đồng xe cơ giới' })).toHaveAttribute(
      'href',
      '/contracts/car',
    );
    expect(screen.getByRole('button')).toHaveStyle({ color: 'rgb(31, 35, 41)' });
  });

  it('shows the given user name and initials', () => {
    render(
      <MemoryRouter>
        <AppSidebar groups={[]} isOpen userName="Nguyễn Văn A" />
      </MemoryRouter>,
    );
    expect(screen.getByText('Nguyễn Văn A')).toBeInTheDocument();
    expect(screen.getByText('VA')).toBeInTheDocument();
  });

  it('falls back to a generic label when no user name is given', () => {
    render(
      <MemoryRouter>
        <AppSidebar groups={[]} isOpen />
      </MemoryRouter>,
    );
    expect(screen.getByText('Quản trị hệ thống')).toBeInTheDocument();
    expect(screen.getByText('QT')).toBeInTheDocument();
  });

  it('calls onLogout when the dropdown logout item is clicked', async () => {
    const user = userEvent.setup();
    const onLogout = vi.fn();
    render(
      <MemoryRouter>
        <AppSidebar groups={[]} isOpen userName="Nguyễn Văn A" onLogout={onLogout} />
      </MemoryRouter>,
    );

    await user.click(screen.getByText('Nguyễn Văn A'));
    await user.click(await screen.findByText('Đăng xuất'));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });
});
