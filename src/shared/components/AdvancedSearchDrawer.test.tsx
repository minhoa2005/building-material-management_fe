import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { AdvancedSearchDrawer } from './AdvancedSearchDrawer';

describe('AdvancedSearchDrawer', () => {
  it('renders its children and the default title only when open', () => {
    render(
      <AdvancedSearchDrawer open onClose={vi.fn()} onApply={vi.fn()}>
        <p>Bộ lọc nâng cao</p>
      </AdvancedSearchDrawer>,
    );
    expect(screen.getByText('Tìm kiếm nâng cao')).toBeInTheDocument();
    expect(screen.getByText('Bộ lọc nâng cao')).toBeInTheDocument();
  });

  it('calls onApply then onClose when the apply button is clicked', async () => {
    const onApply = vi.fn();
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(
      <AdvancedSearchDrawer open onClose={onClose} onApply={onApply}>
        <p>Bộ lọc</p>
      </AdvancedSearchDrawer>,
    );
    await user.click(screen.getByRole('button', { name: 'Áp dụng' }));
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('only renders the reset button when onReset is provided', () => {
    const { rerender } = render(
      <AdvancedSearchDrawer open onClose={vi.fn()} onApply={vi.fn()}>
        <p>Bộ lọc</p>
      </AdvancedSearchDrawer>,
    );
    expect(screen.queryByRole('button', { name: 'Đặt lại' })).not.toBeInTheDocument();

    rerender(
      <AdvancedSearchDrawer open onClose={vi.fn()} onApply={vi.fn()} onReset={vi.fn()}>
        <p>Bộ lọc</p>
      </AdvancedSearchDrawer>,
    );
    expect(screen.getByRole('button', { name: 'Đặt lại' })).toBeInTheDocument();
  });
});
