import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ownerStore } from '../../../ownerStore';
import type { ReplenishmentOrder } from '../../../ownerTypes';
import { ReplenishmentDetailPage } from './ReplenishmentDetailPage';
import { ReplenishmentsListPage } from '../list/ReplenishmentsListPage';

function renderDetail(role: string, request: ReplenishmentOrder) {
  localStorage.setItem('tile_erp_user', JSON.stringify({ role }));
  vi.spyOn(ownerStore, 'getReplenishmentById').mockReturnValue(request);
  render(<MemoryRouter initialEntries={[`/replenishments/${request.id}`]}><Routes><Route path="/replenishments/:id" element={<ReplenishmentDetailPage />} /></Routes></MemoryRouter>);
}

describe('replenishment role actions', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('keeps pending requests read-only for accountants', async () => {
    const request = ownerStore.getReplenishments().find((order) => order.status === 'pending')!;
    renderDetail('accountant', request);
    await screen.findByRole('heading', { name: request.code });
    expect(screen.queryByRole('button', { name: /Phê duyệt/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Từ chối/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tạo đơn mua hàng/ })).not.toBeInTheDocument();
  });

  it('allows owner approval and quantity adjustment on pending requests', async () => {
    const request = ownerStore.getReplenishments().find((order) => order.status === 'pending')!;
    renderDetail('owner', request);
    expect(await screen.findByRole('button', { name: /Phê duyệt/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Từ chối/ })).toBeInTheDocument();
    expect(screen.getAllByRole('spinbutton')).toHaveLength(request.items.length);
  });

  it('offers accountant draft editing and submission', async () => {
    const request = ownerStore.getReplenishments().find((order) => order.status === 'draft')!;
    renderDetail('accountant', request);
    expect(await screen.findByRole('button', { name: /Sửa/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gửi duyệt/ })).toBeInTheDocument();
  });

  it('allows remaining approved lines after a partial PO conversion', async () => {
    const approved = ownerStore.getReplenishments().find((order) => order.status === 'approved')!;
    const request = { ...approved, status: 'po_created' as const, items: [{ ...approved.items[0], approvedQty: 4, purchaseOrderId: undefined }] };
    renderDetail('accountant', request);
    expect(await screen.findByRole('button', { name: /Tạo đơn mua hàng/ })).toBeInTheDocument();
  });

  it('does not offer PO creation for consumed or zero approved lines', async () => {
    const approved = ownerStore.getReplenishments().find((order) => order.status === 'approved')!;
    const request = { ...approved, items: [{ ...approved.items[0], approvedQty: 4, purchaseOrderId: 'po-existing' }, { ...approved.items[0], id: 'zero', approvedQty: 0 }] };
    renderDetail('accountant', request);
    await screen.findByRole('heading', { name: request.code });
    expect(screen.queryByRole('button', { name: /Tạo đơn mua hàng/ })).not.toBeInTheDocument();
  });

  it('starts accountants on approved requests without batch approval', async () => {
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'accountant' }));
    render(<MemoryRouter><ReplenishmentsListPage /></MemoryRouter>);
    const tab = await screen.findByRole('tab', { name: /Đã duyệt, chưa tạo PO/ });
    expect(tab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: /Tạo yêu cầu/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Duyệt hàng loạt/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });
});
