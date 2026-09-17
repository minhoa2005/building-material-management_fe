import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { branding } from '@config/branding';
import { AppHeader, type AppHeaderProps } from './AppHeader';

function renderHeader(overrides: Partial<AppHeaderProps> = {}) {
  const onToggleMenu = vi.fn();
  render(
    <MemoryRouter>
      <AppHeader onToggleMenu={onToggleMenu} isMenuOpen {...overrides} />
    </MemoryRouter>,
  );
  return { onToggleMenu };
}

describe('AppHeader', () => {
  it('shows the configured header title', () => {
    renderHeader();
    expect(screen.getByText(branding.headerTitle, { selector: 'strong' })).toBeInTheDocument();
  });

  it('calls onToggleMenu when the sidebar-toggle button is clicked', async () => {
    const user = userEvent.setup();
    const { onToggleMenu } = renderHeader();
    await user.click(screen.getByTitle('Đóng / Mở menu'));
    expect(onToggleMenu).toHaveBeenCalledTimes(1);
  });

  it('renders leave, help buttons and custom notification slot', () => {
    renderHeader({
      notificationsSlot: <div data-testid="test-notification-slot">Notifications</div>,
    });
    expect(screen.getByLabelText('Lịch nghỉ')).toBeInTheDocument();
    expect(screen.getByLabelText('Trợ giúp & Hướng dẫn')).toBeInTheDocument();
    expect(screen.getByTestId('test-notification-slot')).toBeInTheDocument();
  });
});
