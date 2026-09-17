import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { PageHeader } from './PageHeader';

describe('PageHeader', () => {
  it('renders the title and a default breadcrumb back to home', () => {
    render(
      <MemoryRouter>
        <PageHeader title="Danh sách hợp đồng" />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Danh sách hợp đồng' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Trang chủ/ })).toHaveAttribute('href', '/');
  });

  it('builds a breadcrumb chain from breadcrumbItems', () => {
    render(
      <MemoryRouter>
        <PageHeader
          title="Hợp đồng xe cơ giới"
          breadcrumbItems={[{ title: 'Hợp đồng', path: '/contracts' }, 'Xe cơ giới']}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Hợp đồng' })).toHaveAttribute('href', '/contracts');
    expect(screen.getByText('Xe cơ giới')).toBeInTheDocument();
  });

  it('renders subtitle and extra content when provided', () => {
    render(
      <MemoryRouter>
        <PageHeader title="Danh sách" subtitle="248 bản ghi" extra={<button>Thêm mới</button>} />
      </MemoryRouter>,
    );
    expect(screen.getByText('248 bản ghi')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thêm mới' })).toBeInTheDocument();
  });
});
