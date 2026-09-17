import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Loader } from './Loader';

describe('Loader', () => {
  it('renders the default label', () => {
    render(<Loader />);
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải...');
  });

  it('renders a custom label', () => {
    render(<Loader label="Đang xử lý hồ sơ..." />);
    expect(screen.getByRole('status')).toHaveTextContent('Đang xử lý hồ sơ...');
  });
});
