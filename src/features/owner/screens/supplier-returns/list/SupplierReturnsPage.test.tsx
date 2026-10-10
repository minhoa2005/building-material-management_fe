import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SupplierReturnsPage } from './SupplierReturnsPage';

function renderPage(role: string) {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role }));
  return render(
    <MemoryRouter initialEntries={['/supplier-returns']}>
      <Routes>
        <Route path="/supplier-returns" element={<SupplierReturnsPage />} />
        <Route path="/supplier-returns/:id" element={<p>Chi tiết trả hàng</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('supplier return access', { timeout: 15000 }, () => {
  beforeEach(() => localStorage.clear());
  afterEach(cleanup);

  it('lets accountants create and view requests without row or batch approvals', async () => {
    renderPage('accountant');

    expect(screen.getByRole('link', { name: /Tạo yêu cầu trả hàng/ }))
      .toHaveAttribute('href', '/supplier-returns/create');
    expect(screen.queryByRole('button', { name: 'Duyệt' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Duyệt nhanh đã chọn/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Dữ liệu mẫu/ })).not.toBeInTheDocument();

    await userEvent.click(screen.getAllByRole('button', { name: /Chi tiết/ })[0]);
    expect(screen.getByText('Chi tiết trả hàng')).toBeInTheDocument();
  });

  it('keeps row and batch approvals available to the owner', async () => {
    renderPage('owner');

    expect(screen.queryByRole('link', { name: /Tạo yêu cầu trả hàng/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Duyệt' }).length).toBeGreaterThan(0);
    await userEvent.click(screen.getAllByRole('checkbox')[1]);
    expect(screen.getByRole('button', { name: /Duyệt nhanh đã chọn \(1\)/ })).toBeInTheDocument();
  });

  it('removes approval controls from an open drawer after switching to accountant', async () => {
    renderPage('owner');
    await userEvent.click(screen.getAllByRole('button', { name: /Thẩm định/ })[0]);
    expect(await screen.findByRole('button', { name: 'Từ chối yêu cầu' })).toBeInTheDocument();
    expect(screen.getAllByRole('spinbutton').length).toBeGreaterThan(0);

    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'accountant' }));
    fireEvent(window, new StorageEvent('storage', { key: 'tile_erp_user' }));

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Từ chối yêu cầu' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Phê duyệt xuất trả/ })).not.toBeInTheDocument();
      expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    });
  });
});
