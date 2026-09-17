import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Pagination } from './Pagination';

describe('Pagination', () => {
  it('renders total records text by default', () => {
    render(<Pagination total={50} current={1} pageSize={10} onChange={() => {}} />);
    expect(screen.getByText(/Hiển thị 1-10 trên 50 bản ghi/)).toBeInTheDocument();
  });

  it('does not render total records text when showTotal is false', () => {
    render(
      <Pagination total={50} current={1} pageSize={10} onChange={() => {}} showTotal={false} />,
    );
    expect(screen.queryByText(/bản ghi/)).not.toBeInTheDocument();
  });
});
