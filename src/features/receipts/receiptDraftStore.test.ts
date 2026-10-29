import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ownerStore } from '@shared/lib';
import { purchaseOrderStore } from '@features/purchase-orders/purchaseOrderStore';
import { receiptDraftStore } from './receiptDraftStore';
import type { ReceiptDraftInput } from './receiptDraftTypes';

const input: ReceiptDraftInput = {
  purchaseOrderId: 'po-demo-03',
  receivedAt: '2026-10-10',
  supplierDocumentNumber: ' PGH-123 ',
  deliveredBy: ' Người giao hàng ',
  quantities: { 'po-demo-03-line': 100 },
};

describe('receiptDraftStore UC-35', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', name: 'Thủ kho', warehouseId: 'wh-01' }));
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-10T08:00:00Z'));
  });
  afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

  it('previews without writing, then persists a draft in the source warehouse without changing stock or PO', () => {
    const beforeOrder = purchaseOrderStore.getOrders().find((order) => order.id === input.purchaseOrderId);
    const beforeStock = ownerStore.getProducts();
    const write = vi.spyOn(Storage.prototype, 'setItem');
    const preview = receiptDraftStore.previewDraft(input);
    expect(write).not.toHaveBeenCalled();
    expect(preview).toMatchObject({ warehouseName: 'Kho Hà Nội (Kho Tổng)', supplierDocumentNumber: 'PGH-123', deliveredBy: 'Người giao hàng', createdBy: 'Thủ kho' });

    const draft = receiptDraftStore.createDraft(input);
    expect(draft).toMatchObject({ status: 'draft', code: 'PN-2026-0001' });
    expect(draft.items[0]).toMatchObject({ qtyBoxes: 100, sqmPerBox: 1.44 });
    expect(receiptDraftStore.getDrafts()).toEqual([draft]);
    expect(write).toHaveBeenCalledTimes(1);
    expect(purchaseOrderStore.getOrders().find((order) => order.id === input.purchaseOrderId)).toEqual(beforeOrder);
    expect(ownerStore.getProducts()).toEqual(beforeStock);
  });

  it('reserves draft quantities and prevents repeated draft receipts from exceeding the PO remainder', () => {
    receiptDraftStore.createDraft({ ...input, quantities: { 'po-demo-03-line': 60 } });
    const order = purchaseOrderStore.getOrders().find((entry) => entry.id === input.purchaseOrderId)!;
    expect(receiptDraftStore.getRemainingItems(order)[0].remainingBoxes).toBe(40);
    expect(() => receiptDraftStore.createDraft({ ...input, quantities: { 'po-demo-03-line': 41 } })).toThrow(/Số hộp/);
    const second = receiptDraftStore.createDraft({ ...input, quantities: { 'po-demo-03-line': 40 } });
    expect(second.code).toBe('PN-2026-0002');
    expect(receiptDraftStore.getRemainingItems(order)[0].remainingBoxes).toBe(0);
    expect(() => receiptDraftStore.createDraft(input)).toThrow(/Số hộp/);
    expect(receiptDraftStore.getDrafts()).toHaveLength(2);
  });

  it('limits partially received POs to the remaining quantity', () => {
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', warehouseId: 'wh-02' }));
    const partial = { ...input, purchaseOrderId: 'po-demo-02', quantities: { 'po-demo-02-line': 120 } };
    expect(() => receiptDraftStore.createDraft({ ...partial, quantities: { 'po-demo-02-line': 121 } })).toThrow(/Số hộp/);
    expect(receiptDraftStore.createDraft(partial).items[0].qtyBoxes).toBe(120);
  });

  it.each([0, -1, 1.5, 101, NaN])('rejects invalid quantity %s without a write', (qty) => {
    const write = vi.spyOn(Storage.prototype, 'setItem');
    expect(() => receiptDraftStore.createDraft({ ...input, quantities: { 'po-demo-03-line': qty } })).toThrow();
    expect(write).not.toHaveBeenCalled();
  });

  it.each(['2026-10-11', '2026-02-30', 'bad-date', ''])('rejects invalid receipt date %s', (receivedAt) => {
    expect(() => receiptDraftStore.createDraft({ ...input, receivedAt })).toThrow(/Ngày nhận/);
    expect(receiptDraftStore.getDrafts()).toEqual([]);
  });

  it('rejects unknown lines, ineligible POs and accountant creation', () => {
    expect(() => receiptDraftStore.createDraft({ ...input, quantities: { missing: 1 } })).toThrow(/Số hộp/);
    expect(() => receiptDraftStore.createDraft({ ...input, purchaseOrderId: 'po-demo-01' })).toThrow(/đã xác nhận/);
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'accountant' }));
    expect(() => receiptDraftStore.createDraft(input)).toThrow(/nhân viên kho/);
  });

  it('blocks receiving into an unassigned warehouse without writing', () => {
    localStorage.setItem('tile_erp_user', JSON.stringify({ role: 'warehouse', warehouseId: 'wh-02' }));
    const write = vi.spyOn(Storage.prototype, 'setItem');
    expect(() => receiptDraftStore.createDraft(input)).toThrow(/kho được phân công/);
    expect(write).not.toHaveBeenCalled();
  });

  it('propagates storage failure and malformed draft data without replacing existing data', () => {
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Storage full'); });
    expect(() => receiptDraftStore.createDraft(input)).toThrow('Storage full');
    expect(localStorage.getItem('tile_erp_receipt_drafts')).toBeNull();
    write.mockRestore();
    localStorage.setItem('tile_erp_receipt_drafts', '{broken');
    expect(() => receiptDraftStore.createDraft(input)).toThrow();
    expect(localStorage.getItem('tile_erp_receipt_drafts')).toBe('{broken');
  });
});


