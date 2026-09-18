import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OwnerDashboard } from './OwnerDashboard';

describe('OwnerDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders executive header and KPI stat cards for Store Owner', () => {
    render(
      <MemoryRouter>
        <OwnerDashboard />
      </MemoryRouter>,
    );

    expect(
      screen.getByText('Bảng Điều Hành Toàn Diện - Chủ Cửa Hàng'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Doanh Thu & Lợi Nhuận/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Tồn Kho Theo Lô/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Cân Đối Công Nợ 2 Đầu/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Đơn Hàng & Giao Vận/i),
    ).toBeInTheDocument();
  });

  it('renders ceramic tile industry batch and tone alerts', () => {
    render(
      <MemoryRouter>
        <OwnerDashboard />
      </MemoryRouter>,
    );

    expect(
      screen.getByText(/Cảnh Báo Lệch Tone Màu Khi Xuất Kho/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Lái Xe Hoàn Tất Giao Đợt 1 & Nộp Tiền Mặt/i),
    ).toBeInTheDocument();
  });

  it('displays tile inventory table with SKUs, batches, and color tones', () => {
    render(
      <MemoryRouter>
        <OwnerDashboard />
      </MemoryRouter>,
    );

    expect(
      screen.getByText('Gạch Lát Nền Prime Khắc Kim Bóng Kiếng'),
    ).toBeInTheDocument();
    expect(screen.getByText('Lô B08')).toBeInTheDocument();
    expect(screen.getByText('Tone Vàng Kem (A2)')).toBeInTheDocument();

    expect(
      screen.getByText('Gạch Lát Nền Viglacera Calacatta White Marble'),
    ).toBeInTheDocument();
    expect(screen.getByText('Lô V12')).toBeInTheDocument();
  });

  it('switches between operational tabs', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <OwnerDashboard />
      </MemoryRouter>,
    );

    // Switch to Sales tab
    const salesTab = screen.getByRole('button', {
      name: /Đơn Bán & Giao Nhiều Đợt/i,
    });
    await user.click(salesTab);

    expect(
      screen.getByText(/Danh Sách Đơn Bán Hàng & Tiến Độ Giao Nhiều Đợt/i),
    ).toBeInTheDocument();
    expect(screen.getByText('DH-2026-088')).toBeInTheDocument();

    // Switch to Suppliers tab
    const suppliersTab = screen.getByRole('button', {
      name: /Đặt Hàng Nhà Máy & NCC/i,
    });
    await user.click(suppliersTab);

    expect(
      screen.getByText(/Đơn Mua Hàng Nhà Máy & Quản Lý Nhà Cung Cấp/i),
    ).toBeInTheDocument();
    expect(screen.getByText('PO-PRI-2026-015')).toBeInTheDocument();

    // Switch to Financial Reports tab
    const reportsTab = screen.getByRole('button', {
      name: /Báo Cáo Lãi Lỗ & Công Nợ/i,
    });
    await user.click(reportsTab);

    expect(
      screen.getByText(/Hiệu Quả Kinh Doanh Theo Nhãn Hàng Gạch/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Top Khách Hàng Công Nợ Lớn Cần Đối Soát/i),
    ).toBeInTheDocument();
  });

  it('opens batch approval dialog and approves batch dispatch', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <OwnerDashboard />
      </MemoryRouter>,
    );

    const inspectBtn = screen.getByRole('button', { name: /Xem & Duyệt/i });
    await user.click(inspectBtn);

    expect(
      screen.getByText(/Kiểm Soát Quy Tắc Xuất Khác Lô & Lệch Tone Màu/i),
    ).toBeInTheDocument();

    const approveBtn = screen.getByRole('button', {
      name: /Chủ Cửa Hàng Phê Duyệt Xuất/i,
    });
    await user.click(approveBtn);
  });
});
