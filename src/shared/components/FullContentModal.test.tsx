import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { FullContentModal } from './FullContentModal';

describe('FullContentModal', () => {
  it('renders its content only when open', () => {
    const { rerender } = render(
      <FullContentModal open={false} onCancel={vi.fn()}>
        <p>Chi tiết hồ sơ</p>
      </FullContentModal>,
    );
    expect(screen.queryByText('Chi tiết hồ sơ')).not.toBeInTheDocument();

    rerender(
      <FullContentModal open onCancel={vi.fn()}>
        <p>Chi tiết hồ sơ</p>
      </FullContentModal>,
    );
    expect(screen.getByText('Chi tiết hồ sơ')).toBeInTheDocument();
  });

  it('renders the given title', () => {
    render(
      <FullContentModal open title="Chi tiết thông tin" onCancel={vi.fn()}>
        <p>Nội dung</p>
      </FullContentModal>,
    );
    expect(screen.getByText('Chi tiết thông tin')).toBeInTheDocument();
  });

  it('has no visible close icon by default (closable defaults to false)', () => {
    render(
      <FullContentModal open onCancel={vi.fn()}>
        <p>Nội dung</p>
      </FullContentModal>,
    );
    expect(screen.queryByLabelText('Close')).not.toBeInTheDocument();
  });
});
