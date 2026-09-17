import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PageContainer } from './PageContainer';

describe('PageContainer', () => {
  it('renders its children', () => {
    render(
      <PageContainer>
        <p>Nội dung trang</p>
      </PageContainer>,
    );
    expect(screen.getByText('Nội dung trang')).toBeInTheDocument();
  });

  it('merges a custom className with the base layout classes', () => {
    render(
      <PageContainer className="custom-class" data-testid="container">
        <p>Nội dung</p>
      </PageContainer>,
    );
    const container = screen.getByTestId('container');
    expect(container).toHaveClass('custom-class');
    expect(container).toHaveClass('flex');
  });
});
