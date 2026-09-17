import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Dialog } from './Dialog';

describe('Dialog', () => {
  it('renders children when open', () => {
    render(
      <Dialog open onClose={vi.fn()}>
        <p>Nội dung hộp thoại</p>
      </Dialog>,
    );
    expect(screen.getByText('Nội dung hộp thoại')).toBeInTheDocument();
  });

  it('renders nothing when closed', () => {
    render(
      <Dialog open={false} onClose={vi.fn()}>
        <p>Nội dung ẩn</p>
      </Dialog>,
    );
    expect(screen.queryByText('Nội dung ẩn')).not.toBeInTheDocument();
  });

  it('renders the title and icon', () => {
    render(
      <Dialog open onClose={vi.fn()} title="Tiêu đề" icon={<span data-testid="icon">★</span>}>
        <p>Body</p>
      </Dialog>,
    );
    expect(screen.getByText('Tiêu đề')).toBeInTheDocument();
    expect(screen.getByTestId('icon')).toBeInTheDocument();
  });

  it('renders no title row when neither title nor icon is given', () => {
    render(
      <Dialog open onClose={vi.fn()}>
        <p>Chỉ body</p>
      </Dialog>,
    );
    expect(screen.queryByTestId('dialog-title-row')).not.toBeInTheDocument();
  });

  it('fires onClose from the AntD close affordance', async () => {
    const onClose = vi.fn();
    render(
      <Dialog open onClose={onClose} title="Đóng test">
        <p>Body</p>
      </Dialog>,
    );
    const closeBtn = screen.getByRole('button', { name: 'Close' });
    await userEvent.click(closeBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders no footer when footer is null', () => {
    render(
      <Dialog open onClose={vi.fn()} footer={null}>
        <p>Không có footer</p>
      </Dialog>,
    );
    expect(screen.queryByRole('button', { name: 'OK' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
  });

  it('renders a custom footer node', () => {
    render(
      <Dialog open onClose={vi.fn()} footer={<button>Xác nhận</button>}>
        <p>Body</p>
      </Dialog>,
    );
    expect(screen.getByRole('button', { name: 'Xác nhận' })).toBeInTheDocument();
  });

  it('applies width to the modal', () => {
    const { container } = render(
      <Dialog open onClose={vi.fn()} width={560}>
        <p>Wide dialog</p>
      </Dialog>,
    );
    const modal = container.ownerDocument.querySelector('.ant-modal');
    expect(modal).toHaveStyle({ width: '560px' });
  });
});
