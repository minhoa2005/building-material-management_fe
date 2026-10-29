import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { receiptDraftStore } from '@features/receipts/receiptDraftStore';
import { PurchaseOrderDetailPage } from './PurchaseOrderDetailPage';

function renderPage(role: string, orderId = 'po-demo-03', query = '') {
  localStorage.setItem(
    'tile_erp_user',
    JSON.stringify({ role, warehouseId: role === 'warehouse' ? 'wh-01' : undefined }),
  );
  return render(
    <MemoryRouter initialEntries={[`/purchase-orders/${orderId}${query}`]}>
      <Routes>
        <Route path="/purchase-orders/:id" element={<PurchaseOrderDetailPage />} />
        <Route path="/receipts/:id" element={<p>Phiếu nhập đã tạo</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('PurchaseOrderDetailPage role actions', () => {
  beforeEach(() => localStorage.clear());
  afterEach(cleanup);

  it('opens the warehouse dialog and creates a draft only after reviewing the summary', async () => {
    renderPage('warehouse', 'po-demo-03', '?createReceipt=true');
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Kho nhận' })).toHaveAttribute('readonly');
    expect(screen.getByRole('spinbutton')).toHaveValue(100);

    await userEvent.click(screen.getByRole('button', { name: 'Xem lại phiếu' }));
    expect(receiptDraftStore.getDrafts()).toHaveLength(0);
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận tạo phiếu' }));
    expect(screen.getByText('Phiếu nhập đã tạo')).toBeInTheDocument();
    expect(receiptDraftStore.getDrafts()[0]).toMatchObject({ purchaseOrderId: 'po-demo-03', status: 'draft' });
  });

  it('keeps the PO read-only for accountants even with the receipt query parameter', () => {
    renderPage('accountant', 'po-demo-03', '?createReceipt=true');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tạo phiếu nhập từ PO/ })).not.toBeInTheDocument();
    expect(screen.getByText('PO-2026-0084', { selector: 'h2 span' })).toBeInTheDocument();
  });

  it('allows accountants to edit, send and cancel draft POs', async () => {
    renderPage('accountant', 'po-demo-04');
    expect(await screen.findByRole('button', { name: /Sửa/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gửi cho NCC/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Huỷ đơn/ })).toBeInTheDocument();

    // Open edit dialog
    await userEvent.click(screen.getByRole('button', { name: /Sửa/ }));
    expect(screen.getByText('Chỉnh Sửa Đơn Mua Hàng Nháp (UC-30)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Huỷ' }));

    // Open send dialog
    await userEvent.click(screen.getByRole('button', { name: /Gửi cho NCC/ }));
    expect(screen.getByText('Gửi Đơn Mua Hàng Cho Nhà Cung Cấp Qua Email')).toBeInTheDocument();
  });

  it('allows accountants to record supplier confirmation (UC-31) on sent POs', async () => {
    renderPage('accountant', 'po-demo-01');
    expect(await screen.findByRole('button', { name: /Ghi nhận xác nhận NCC/ })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Ghi nhận xác nhận NCC/ }));
    expect(screen.getByText('Ghi Nhận Xác Nhận Từ Nhà Cung Cấp (UC-31)')).toBeInTheDocument();
    expect(screen.getByText('Ngày NCC xác nhận')).toBeInTheDocument();
    expect(screen.getByText('Ngày giao cam kết của nhà máy')).toBeInTheDocument();
  });

  it('keeps the page read-only for Store Owner without any mutation buttons', async () => {
    renderPage('owner', 'po-demo-04');
    expect(await screen.findByText('PO-2026-0085', { selector: 'h2 span' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sửa/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Gửi cho NCC/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ghi nhận xác nhận NCC/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Huỷ đơn/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tạo phiếu nhập từ PO/ })).not.toBeInTheDocument();
  });

  it('switches between tabs Dòng Hàng, Phiếu Nhập Liên Quan, and Lịch Sử', async () => {
    renderPage('accountant', 'po-demo-02');
    expect(await screen.findByText('Danh Sách Mặt Hàng Gạch Trong PO')).toBeInTheDocument();

    // Click tab Phiếu Nhập Liên Quan
    await userEvent.click(screen.getByRole('tab', { name: /Phiếu Nhập Liên Quan/ }));
    expect(screen.getByText('Danh Sách Phiếu Nhập Kho Liên Quan')).toBeInTheDocument();
    expect(screen.getByText('PN-2026-0012')).toBeInTheDocument();

    // Click tab Lịch Sử
    await userEvent.click(screen.getByRole('tab', { name: /Lịch Sử/ }));
    expect(screen.getByText('Nhật Ký Sự Kiện & Lịch Sử Xử Lý')).toBeInTheDocument();
  });
});

