import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { DetailPageSkeleton, InlineValueSkeleton, TableSkeleton } from '@shared/components/LoadingSkeletons';

describe('LoadingSkeletons', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders TableSkeleton with accessible status role and label', () => {
    render(<TableSkeleton rows={3} columns={4} ariaLabel="Đang tải bảng test" />);
    expect(screen.getByRole('status', { name: 'Đang tải bảng test' })).toBeInTheDocument();
  });

  it('renders DetailPageSkeleton with optional title and compact mode', () => {
    const { rerender } = render(
      <MemoryRouter>
        <DetailPageSkeleton title="Đơn mua hàng" ariaLabel="Đang tải đơn mua hàng" />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Đơn mua hàng' })).toBeInTheDocument();
    expect(screen.getAllByRole('status', { name: 'Đang tải đơn mua hàng' }).length).toBeGreaterThanOrEqual(1);

    rerender(<DetailPageSkeleton compact ariaLabel="Đang tải vùng con" />);
    expect(screen.getAllByRole('status', { name: 'Đang tải vùng con' }).length).toBeGreaterThanOrEqual(1);
  });

  it('renders InlineValueSkeleton with accessible status', () => {
    render(<InlineValueSkeleton ariaLabel="Đang tải tiến độ" />);
    expect(screen.getByRole('status', { name: 'Đang tải tiến độ' })).toBeInTheDocument();
  });
});
