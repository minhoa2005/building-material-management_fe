import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CollapsibleFilters } from './CollapsibleFilters';

describe('CollapsibleFilters', () => {
  it('folds the filters behind a phone button that shows how many are active (25/11/2026)', () => {
    render(<CollapsibleFilters activeCount={2}><input aria-label="Trạng thái" /></CollapsibleFilters>);
    const toggle = screen.getByRole('button', { name: 'Bộ lọc (2)' });
    const panel = document.getElementById(toggle.getAttribute('aria-controls') ?? '');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(panel).toHaveClass('max-md:hidden');
    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Ẩn bộ lọc (2)' })).toHaveAttribute('aria-expanded', 'true');
    expect(panel).not.toHaveClass('max-md:hidden');
    expect(screen.getByLabelText('Trạng thái')).toBeInTheDocument();
  });
});
