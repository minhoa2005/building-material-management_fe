import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { SearchFilterInput } from './SearchFilterInput';

describe('SearchFilterInput', () => {
  it('renders with the default placeholder and forwards typed text', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<SearchFilterInput value="" onChange={onChange} />);
    await user.type(screen.getByPlaceholderText('Tìm kiếm'), 'a');
    expect(onChange).toHaveBeenCalledWith('a');
  });

  it('calls onPressEnter when Enter is pressed', async () => {
    const onPressEnter = vi.fn();
    const user = userEvent.setup();
    render(<SearchFilterInput value="xe" onChange={vi.fn()} onPressEnter={onPressEnter} />);
    await user.type(screen.getByDisplayValue('xe'), '{Enter}');
    expect(onPressEnter).toHaveBeenCalledTimes(1);
  });

  it('renders the advanced-filter toggle button only when onOpenFilter is provided', () => {
    const { rerender } = render(<SearchFilterInput value="" onChange={vi.fn()} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    rerender(<SearchFilterInput value="" onChange={vi.fn()} onOpenFilter={vi.fn()} />);
    expect(screen.getByRole('button')).toBeInTheDocument();
  });

  it('calls onOpenFilter when the toggle button is clicked', async () => {
    const onOpenFilter = vi.fn();
    const user = userEvent.setup();
    render(<SearchFilterInput value="" onChange={vi.fn()} onOpenFilter={onOpenFilter} />);
    await user.click(screen.getByRole('button'));
    expect(onOpenFilter).toHaveBeenCalledTimes(1);
  });

  it('gives the filter toggle button an accessible name', () => {
    render(<SearchFilterInput value="" onChange={vi.fn()} onOpenFilter={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Tìm kiếm nâng cao' })).toBeInTheDocument();
  });
});
