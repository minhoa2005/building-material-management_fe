import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ownerStore } from '@shared/lib';
import { purchaseOrderStore } from '@features/purchase-orders/purchaseOrderStore';
import type { ReplenishmentOrder } from '@shared/types/replenishments/replenishment-legacy.types';
import { CreatePurchaseOrdersDialog } from '@features/replenishments/detail/components/CreatePurchaseOrdersDialog';

function makeRequest(): ReplenishmentOrder {
  const request = ownerStore.getReplenishments().find((order) => order.status === 'approved')!;
  return {
    ...request,
    items: [
      { ...request.items[0], id: 'first', supplierId: 'sup-01', approvedQty: 10 },
      { ...request.items[0], id: 'second', productSku: 'SECOND-SKU', supplierId: 'sup-02', approvedQty: 20 },
      { ...request.items[0], id: 'consumed', productSku: 'CONSUMED-SKU', purchaseOrderId: 'existing-po', approvedQty: 30 },
      { ...request.items[0], id: 'zero', productSku: 'ZERO-SKU', approvedQty: 0 },
    ],
  };
}

describe('create purchase orders dialog', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'accountant' }));
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('groups selected eligible lines and submits one draft PO per supplier', async () => {
    const request = makeRequest();
    const created = purchaseOrderStore.getOrders().slice(0, 2).map((order) => ({ ...order, status: 'draft' as const }));
    const create = vi.spyOn(purchaseOrderStore, 'createFromReplenishment').mockReturnValue(created);
    const onCreated = vi.fn();
    render(<MemoryRouter><CreatePurchaseOrdersDialog order={request} onClose={vi.fn()} onCreated={onCreated} /></MemoryRouter>);

    expect(await screen.findByText('Xem trước: sẽ tạo 2 đơn mua hàng')).toBeInTheDocument();
    expect(screen.queryByText('CONSUMED-SKU')).not.toBeInTheDocument();
    expect(screen.queryByText('ZERO-SKU')).not.toBeInTheDocument();
    screen.getAllByLabelText('Ngày giao dự kiến').forEach((input) => fireEvent.change(input, { target: { value: '2099-01-01' } }));
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận tạo/ }));

    await waitFor(() => expect(create).toHaveBeenCalledOnce());
    expect(create.mock.calls[0][1]).toEqual([
      { lineId: 'first', supplierId: 'sup-01', unitPrice: request.items[0].estUnitPrice },
      { lineId: 'second', supplierId: 'sup-02', unitPrice: request.items[1].estUnitPrice },
    ]);
    expect(create.mock.calls[0][2].map((group) => group.supplierId)).toEqual(['sup-01', 'sup-02']);
    expect(onCreated).toHaveBeenCalledOnce();
    expect(await screen.findByText(/Đã tạo 2 đơn mua hàng ở trạng thái Nháp/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Xác nhận tạo/ })).not.toBeInTheDocument();
  });

  it('requires selected lines before making any PO', async () => {
    const create = vi.spyOn(purchaseOrderStore, 'createFromReplenishment');
    render(<MemoryRouter><CreatePurchaseOrdersDialog order={makeRequest()} onClose={vi.fn()} onCreated={vi.fn()} /></MemoryRouter>);
    await screen.findByText('Xem trước: sẽ tạo 2 đơn mua hàng');
    fireEvent.click(screen.getAllByRole('checkbox')[0]);
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận tạo/ }));
    expect(await screen.findByText(/chọn ít nhất một/i)).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });
});
