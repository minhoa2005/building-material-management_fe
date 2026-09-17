import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { Button } from './Button';

describe('Button', () => {
  it('renders its children and fires onClick', async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(<Button onClick={onClick}>Lưu</Button>);
    await user.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders as a disabled button when disabled', () => {
    render(<Button disabled>Lưu</Button>);
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled();
  });

  it('renders as a router Link when `to` is provided', () => {
    render(
      <MemoryRouter>
        <Button to="/contracts">Xem hợp đồng</Button>
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Xem hợp đồng' })).toHaveAttribute(
      'href',
      '/contracts',
    );
  });

  it('does not render as a link when disabled, even with `to` set', () => {
    render(
      <MemoryRouter>
        <Button to="/contracts" disabled>
          Xem hợp đồng
        </Button>
      </MemoryRouter>,
    );
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xem hợp đồng' })).toBeDisabled();
  });
});
