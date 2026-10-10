import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { purchaseOrderStore } from '../../../purchaseOrderStore';
import type { PurchaseOrder } from '../../../purchaseOrderTypes';
import { PurchaseOrdersListPage } from './PurchaseOrdersListPage';

function renderPage(url = '/purchase-orders') {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'accountant' }));
  return render(<MemoryRouter initialEntries={[url]}><PurchaseOrdersListPage /></MemoryRouter>);
}

describe('purchase order list filters', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it('opens with the supplier URL filter and displays its active criterion', () => {
    renderPage('/purchase-orders?supplier=sup-03');
    expect(screen.getByRole('button', { name: 'PO-2026-0084' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'PO-2026-0082' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'PO-2026-0083' })).not.toBeInTheDocument();
    expect(screen.getByText('NCC: Công ty Taicera Enterprise Việt Nam')).toBeInTheDocument();
  });

  it('shows only late, outstanding orders when the overdue filter is applied', async () => {
    const seed = purchaseOrderStore.getOrders()[0];
    const today = new Date().toLocaleDateString('sv-SE');
    const make = (code: string, overrides: Partial<PurchaseOrder> = {}): PurchaseOrder => ({ ...seed, id: code, code, expectedDeliveryDate: '2000-01-01', ...overrides });
    vi.spyOn(purchaseOrderStore, 'getOrders').mockReturnValue([
      make('PO-LATE'),
      make('PO-DUE-TODAY', { expectedDeliveryDate: today }),
      make('PO-FUTURE', { expectedDeliveryDate: '2099-01-01' }),
      make('PO-COMPLETED', { status: 'completed' }),
      make('PO-CANCELLED', { status: 'cancelled' }),
      make('PO-FULLY-RECEIVED', { status: 'partially_received', items: seed.items.map((item) => ({ ...item, receivedBoxes: item.qtyBoxes })) }),
    ]);
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Tìm kiếm nâng cao' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Chỉ hiện PO quá hạn giao' }));
    await userEvent.click(screen.getByRole('button', { name: 'Áp dụng' }));

    expect(screen.getByRole('button', { name: 'PO-LATE' })).toBeInTheDocument();
    for (const code of ['PO-DUE-TODAY', 'PO-FUTURE', 'PO-COMPLETED', 'PO-CANCELLED', 'PO-FULLY-RECEIVED']) {
      expect(screen.queryByRole('button', { name: code })).not.toBeInTheDocument();
    }
    expect(screen.getByText('Quá hạn giao')).toBeInTheDocument();
  });
});
