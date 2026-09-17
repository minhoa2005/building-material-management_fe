import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { branding } from '@config/branding';
import { Logo } from './Logo';

describe('Logo', () => {
  it('renders the product name from branding config', () => {
    render(<Logo />);
    expect(screen.getByRole('img', { name: branding.productName })).toBeInTheDocument();
  });

  it('applies a custom width and height to the mark', () => {
    render(<Logo width={20} height={16} />);
    const mark = screen.getByRole('img', { name: branding.productName });
    expect(mark.querySelector('svg')).toHaveAttribute('width', '20');
    expect(mark.querySelector('svg')).toHaveAttribute('height', '16');
  });
});
