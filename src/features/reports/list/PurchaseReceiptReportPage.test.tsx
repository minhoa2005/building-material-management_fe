import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as downloadModule from '@shared/lib/download';
import { PurchaseReceiptReportPage } from './PurchaseReceiptReportPage';

function renderPage(role = 'accountant') {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role, warehouseId: 'wh-01' }));
  return render(
    <MemoryRouter initialEntries={['/reports/purchase-receipt']}>
      <PurchaseReceiptReportPage />
    </MemoryRouter>,
  );
}

describe('PurchaseReceiptReportPage (M-K20 · UC-104)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders title, breadcrumb tags and action buttons', () => {
    renderPage('accountant');

    expect(screen.getByRole('heading', { name: /Báo Cáo Mua Hàng & Nhập Hàng/i })).toBeInTheDocument();
    expect(screen.getByText(/M-K20/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Xuất Excel/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Xuất PDF/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /In/i })).toBeInTheDocument();
  });

  it('renders all 5 required summary cards including highlighted remaining value', () => {
    renderPage('accountant');

    expect(screen.getByText(/Tổng Giá Trị Đặt/i)).toBeInTheDocument();
    expect(screen.getByText(/Tổng Giá Trị Đã Nhận/i)).toBeInTheDocument();
    expect(screen.getByText(/Giá Trị Còn Phải Nhận/i)).toBeInTheDocument();
    expect(screen.getByText(/CẦN NHẬP KHO/i)).toBeInTheDocument();
    expect(screen.getByText(/Giao Đúng Hạn/i)).toBeInTheDocument();
    expect(screen.getByText(/Tỉ Lệ Hàng Đạt/i)).toBeInTheDocument();
  });

  it('renders exactly one monthly purchase bar chart for 2026', () => {
    renderPage('accountant');

    expect(
      screen.getByRole('heading', { name: /Biểu Đồ Giá Trị Mua Hàng Theo Tháng \(Năm 2026\)/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('T1')).toBeInTheDocument();
    expect(screen.getByText('T10')).toBeInTheDocument();
    expect(screen.getByText('T12')).toBeInTheDocument();
  });

  it('renders the detailed table with grouping and suppliers', () => {
    renderPage('accountant');

    expect(screen.getByText(/Bảng Dữ Liệu Chi Tiết/i)).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Nhà Cung Cấp/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Số PO/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /SL & Giá Trị Đặt/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /SL & Giá Trị Nhận/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /SL & Giá Trị Còn Lại/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /SL Lỗi & Tỉ Lệ Đạt/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Số Ngày Giao TB/i })).toBeInTheDocument();

    // Table rows contain major suppliers
    expect(screen.getByText(/Công ty Cổ phần Prime Group/i)).toBeInTheDocument();
  });

  it('triggers CSV download on Xuất Excel click', async () => {
    const downloadSpy = vi.spyOn(downloadModule, 'downloadCsv').mockImplementation(() => {});

    renderPage('accountant');
    const exportBtn = screen.getByRole('button', { name: /Xuất Excel/i });
    await userEvent.click(exportBtn);

    expect(downloadSpy).toHaveBeenCalledTimes(1);
    expect(downloadSpy.mock.calls[0][1]).toMatch(/Bao_cao_mua_hang_nhap_hang_/);
  });

  it('allows owner role to access the report', () => {
    renderPage('owner');

    expect(screen.getByRole('heading', { name: /Báo Cáo Mua Hàng & Nhập Hàng/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Xuất Excel/i })).toBeInTheDocument();
  });
});
