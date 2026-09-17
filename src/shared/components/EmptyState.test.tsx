import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { EmptyState } from './EmptyState';

describe('EmptyState', () => {
  it('renders the default description', () => {
    render(<EmptyState />);
    expect(screen.getByText('Không có dữ liệu')).toBeInTheDocument();
  });

  it('renders a custom description and action', () => {
    render(<EmptyState description="Chưa có hồ sơ" action={<button>Tạo mới</button>} />);
    expect(screen.getByText('Chưa có hồ sơ')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tạo mới' })).toBeInTheDocument();
  });
});
