import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ownerStore } from '../../../ownerStore';
import { ReplenishmentDraftEditor } from './ReplenishmentDraftEditor';

describe('replenishment draft editor', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'accountant', name: 'Kế toán' }));
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('saves and submits an edited draft through the store', async () => {
    const draft = ownerStore.getReplenishments().find((order) => order.status === 'draft')!;
    const onSaved = vi.fn();
    const submit = vi.spyOn(ownerStore, 'submitReplenishment');
    render(<ReplenishmentDraftEditor order={draft} onSaved={onSaved} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Gửi duyệt/ }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
    expect(submit).toHaveBeenCalledWith(draft.id);
    expect(onSaved.mock.calls[0][0].status).toBe('pending');
    expect(ownerStore.getReplenishmentById(draft.id)?.items[0].sqmPerBox).toBeGreaterThan(0);
  });

  it('rejects duplicate products without writing a draft', async () => {
    const draft = ownerStore.getReplenishments().find((order) => order.status === 'draft')!;
    const save = vi.spyOn(ownerStore, 'saveReplenishmentDraft');
    render(<ReplenishmentDraftEditor order={{ ...draft, items: [draft.items[0], { ...draft.items[0], id: 'duplicate' }] }} onSaved={vi.fn()} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/ }));
    expect(await screen.findByText('Sản phẩm không được trùng trong cùng yêu cầu.')).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
  });
});
