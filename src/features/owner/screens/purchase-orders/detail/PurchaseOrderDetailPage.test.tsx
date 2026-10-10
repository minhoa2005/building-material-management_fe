import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { receiptDraftStore } from '@features/owner/receiptDraftStore';
import { PurchaseOrderDetailPage } from './PurchaseOrderDetailPage';

function renderPage(role: string) {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role, warehouseId: role === 'warehouse' ? 'wh-01' : undefined }));
  return render(<MemoryRouter initialEntries={['/purchase-orders/po-demo-03?createReceipt=true']}>
    <Routes>
      <Route path="/purchase-orders/:id" element={<PurchaseOrderDetailPage />} />
      <Route path="/receipts/:id" element={<p>Phiếu nhập đã tạo</p>} />
    </Routes>
  </MemoryRouter>);
}

describe('purchase order receipt action', () => {
  beforeEach(() => localStorage.clear());
  afterEach(cleanup);

  it('opens the warehouse dialog and creates a draft only after reviewing the summary', async () => {
    renderPage('warehouse');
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
    renderPage('accountant');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tạo phiếu nhập từ PO/ })).not.toBeInTheDocument();
    expect(screen.getByText('PO-2026-0084', { selector: 'h2 span' })).toBeInTheDocument();
  });
});
