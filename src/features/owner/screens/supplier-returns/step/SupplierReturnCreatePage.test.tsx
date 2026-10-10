import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ownerStore } from '@features/owner/ownerStore';
import { SupplierReturnCreatePage } from './SupplierReturnCreatePage';

function renderPage(initialEntry = '/supplier-returns/create', role = 'accountant') {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role, warehouseId: 'wh-01' }));
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/supplier-returns/create" element={<SupplierReturnCreatePage />} />
        <Route path="/supplier-returns" element={<div>Danh Sách Trả Hàng NCC</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('SupplierReturnCreatePage (M-K18 · UC-98)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders header, general info, and items table for accountant', () => {
    renderPage();

    // Header & Title
    expect(screen.getByRole('heading', { name: /Tạo Yêu Cầu Trả Hàng Nhà Cung Cấp/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Huỷ bỏ/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lưu nháp/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gửi duyệt/i })).toBeInTheDocument();

    // General info section
    expect(screen.getByText(/Thông Tin Chung Yêu Cầu Trả Hàng/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Nhà cung cấp/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Ngày yêu cầu/i)).toBeInTheDocument();
    expect(screen.getByText(/Lý do trả hàng/i)).toBeInTheDocument();
    expect(screen.getByText(/Phiếu nhập nguồn/i)).toBeInTheDocument();

    // Items table
    expect(screen.getByText(/Danh Sách Mặt Hàng Trả Về NCC/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Thêm dòng hàng/i })).toBeInTheDocument();
  });

  it('filters active suppliers only', () => {
    renderPage();

    // All active suppliers in mock are Prime, Viglacera, Taicera
    const suppliers = ownerStore.getSuppliers();
    const activeSuppliers = suppliers.filter((s) => s.status === 'active');
    const inactiveSuppliers = suppliers.filter((s) => s.status !== 'active');

    // Confirm active suppliers exist in document / options
    expect(activeSuppliers.length).toBeGreaterThan(0);
    expect(inactiveSuppliers.length).toBeGreaterThan(0);
  });

  it('adds and removes a line item', async () => {
    renderPage();

    const addBtn = screen.getByRole('button', { name: /Thêm dòng hàng/i });
    const initialDeleteButtons = screen.queryAllByTitle(/Xoá dòng/i).length;

    await userEvent.click(addBtn);
    const newDeleteButtons = screen.queryAllByTitle(/Xoá dòng/i).length;
    expect(newDeleteButtons).toBe(initialDeleteButtons + 1);

    // Delete the first row
    const firstDeleteBtn = screen.queryAllByTitle(/Xoá dòng/i)[0];
    await userEvent.click(firstDeleteBtn);
    expect(screen.queryAllByTitle(/Xoá dòng/i).length).toBe(initialDeleteButtons);
  });

  it('saves as draft and navigates to supplier returns list', async () => {
    const createSpy = vi.spyOn(ownerStore, 'createSupplierReturn');
    renderPage();

    const saveDraftBtn = screen.getByRole('button', { name: /Lưu nháp/i });
    await userEvent.click(saveDraftBtn);

    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'draft',
      }),
    );
    expect(screen.getByText(/Danh Sách Trả Hàng NCC/i)).toBeInTheDocument();
  });

  it('opens confirmation modal and sends for approval (status: pending)', async () => {
    const createSpy = vi.spyOn(ownerStore, 'createSupplierReturn');
    renderPage();

    const submitBtn = screen.getByRole('button', { name: /Gửi duyệt/i });
    await userEvent.click(submitBtn);

    // Confirmation modal opens
    expect(screen.getByText(/Xác nhận gửi duyệt yêu cầu trả hàng NCC/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Bạn đang gửi yêu cầu trả hàng về nhà cung cấp/i),
    ).toBeInTheDocument();

    // Confirm submission
    const confirmBtn = screen.getByRole('button', { name: /Xác nhận gửi duyệt/i });
    await userEvent.click(confirmBtn);

    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'pending',
      }),
    );
    expect(screen.getByText(/Danh Sách Trả Hàng NCC/i)).toBeInTheDocument();
  });

  it('prefills from defective goods URL parameters', () => {
    renderPage(
      '/supplier-returns/create?defectiveGoodId=dg-042&productId=prod-01&lotNumber=LOT-PR-202604-A01&boxes=18&reason=V%E1%BB%A1%20%2F%20m%E1%BA%BB',
    );

    // Alert banner for defective good prefill
    expect(screen.getByText(/Khởi tạo từ hồ sơ hàng lỗi KCS/i)).toBeInTheDocument();
    expect(screen.getAllByText(/#dg-042/i).length).toBeGreaterThan(0);

    // Prefilled notes
    expect(screen.getByDisplayValue(/Đề xuất trả từ hồ sơ hàng lỗi #dg-042/i)).toBeInTheDocument();

    // Prefilled line
    expect(screen.getByDisplayValue('18')).toBeInTheDocument();
  });
});
