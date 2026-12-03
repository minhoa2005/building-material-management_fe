import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ownerStore } from '@shared/lib';
import { purchaseOrderStore } from '@features/purchase-orders/purchaseOrderStore';
import type { PurchaseOrderGroup, PurchaseOrderSourceLine } from '@shared/types/purchase-orders/purchase-order-legacy.types';

const requestId = 'rep-01';
const lines: PurchaseOrderSourceLine[] = [
  { lineId: 'rep-item-1', supplierId: 'sup-03', unitPrice: 185000 },
  { lineId: 'rep-item-2', supplierId: 'sup-01', unitPrice: 120000 },
];
const groups: PurchaseOrderGroup[] = [
  { supplierId: 'sup-03', expectedDeliveryDate: '2026-10-17', paymentTerms: 'Net 30' },
  { supplierId: 'sup-01', expectedDeliveryDate: '2026-10-18', paymentTerms: 'Trả ngay' },
];

describe('purchaseOrderStore UC-29', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-10T08:00:00Z'));
    const request = ownerStore.getReplenishmentById(requestId)!;
    request.status = 'approved';
    ownerStore.saveReplenishments([request]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('groups selected lines by supplier into draft POs and commits the entire aggregate once', () => {
    const write = vi.spyOn(Storage.prototype, 'setItem');
    const orders = purchaseOrderStore.createFromReplenishment(requestId, lines, groups);

    expect(orders).toHaveLength(2);
    expect(orders.map((order) => order.supplierId)).toEqual(['sup-03', 'sup-01']);
    expect(orders.every((order) => order.status === 'draft' && order.orderedAt === '2026-10-10')).toBe(true);
    expect(orders[0].items[0]).toMatchObject({
      sourceLineId: 'rep-item-1', qtyBoxes: 300, sqmPerBox: 1.44, unitPrice: 185000, receivedBoxes: 0,
    });
    expect(orders[1].items[0].qtyBoxes).toBe(150);
    const saved = ownerStore.getReplenishmentById(requestId)!;
    expect(saved.status).toBe('po_created');
    expect(saved.purchaseOrders).toEqual(orders);
    expect(saved.items.map((item) => item.purchaseOrderId)).toEqual(orders.map((order) => order.id));
    expect(purchaseOrderStore.getOrders().filter((order) => orders.some((created) => created.id === order.id))).toEqual(orders);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('creates one PO when several lines share the same supplier', () => {
    const orders = purchaseOrderStore.createFromReplenishment(requestId, lines.map((line) => ({ ...line, supplierId: 'sup-01' })), [groups[1]]);
    expect(orders).toHaveLength(1);
    expect(orders[0].items).toHaveLength(2);
  });

  it('does not treat an old fabricated accountingPOCode as consumed source lines', () => {
    const requests = ownerStore.getReplenishments();
    requests[0].accountingPOCode = 'PO-FAKE-2026-999';
    ownerStore.saveReplenishments(requests);
    const orders = purchaseOrderStore.createFromReplenishment(requestId, lines, groups);
    expect(orders).toHaveLength(2);
    expect(ownerStore.getReplenishmentById(requestId)?.accountingPOCode).toBe(orders.map((order) => order.code).join(', '));
    expect(purchaseOrderStore.getOrders().some((order) => order.code === 'PO-FAKE-2026-999')).toBe(false);
  });

  it('supports partial selection while blocking reuse and preserving unselected lines', () => {
    const [first] = purchaseOrderStore.createFromReplenishment(requestId, [lines[0]], [groups[0]]);
    expect(ownerStore.getReplenishmentById(requestId)?.items[1].purchaseOrderId).toBeUndefined();
    expect(() => purchaseOrderStore.createFromReplenishment(requestId, [lines[0]], [groups[0]])).toThrow(/đã được tạo/);

    const [second] = purchaseOrderStore.createFromReplenishment(requestId, [lines[1]], [groups[1]]);
    const saved = ownerStore.getReplenishmentById(requestId)!;
    expect(saved.purchaseOrders).toEqual([first, second]);
    expect(saved.items.map((item) => item.purchaseOrderId)).toEqual([first.id, second.id]);
    expect(second.code).not.toBe(first.code);
  });

  it('also blocks consumed lines when a legacy record is missing its line marker', () => {
    purchaseOrderStore.createFromReplenishment(requestId, [lines[0]], [groups[0]]);
    const requests = ownerStore.getReplenishments();
    delete requests[0].items[0].purchaseOrderId;
    ownerStore.saveReplenishments(requests);
    const write = vi.spyOn(Storage.prototype, 'setItem');
    expect(() => purchaseOrderStore.createFromReplenishment(requestId, [lines[0]], [groups[0]])).toThrow(/đã được tạo/);
    expect(write).not.toHaveBeenCalled();
  });

  it('rejects stale requests without writing', () => {
    const requests = ownerStore.getReplenishments();
    requests[0].status = 'rejected';
    ownerStore.saveReplenishments(requests);
    const write = vi.spyOn(Storage.prototype, 'setItem');
    expect(() => purchaseOrderStore.createFromReplenishment(requestId, lines, groups)).toThrow(/đã duyệt/);
    expect(write).not.toHaveBeenCalled();
  });

  it.each([
    { name: 'empty selection', invalid: [] },
    { name: 'duplicate selection', invalid: [lines[0], lines[0]] },
    { name: 'unknown line', invalid: [{ ...lines[0], lineId: 'missing' }] },
    { name: 'unknown supplier', invalid: [{ ...lines[0], supplierId: 'missing' }] },
    { name: 'suspended supplier', invalid: [{ ...lines[0], supplierId: 'sup-04' }] },
    { name: 'zero price', invalid: [{ ...lines[0], unitPrice: 0 }] },
    { name: 'non-finite price', invalid: [{ ...lines[0], unitPrice: Infinity }] },
  ])('rejects $name before any write', ({ invalid }) => {
    const matchingGroups = [...new Set(invalid.map((line) => line.supplierId))].map((supplierId) => ({ ...groups[0], supplierId }));
    const write = vi.spyOn(Storage.prototype, 'setItem');
    expect(() => purchaseOrderStore.createFromReplenishment(requestId, invalid, matchingGroups)).toThrow();
    expect(write).not.toHaveBeenCalled();
    expect(ownerStore.getReplenishmentById(requestId)?.status).toBe('approved');
  });

  it.each([
    { name: 'missing supplier settings', invalid: [groups[0]] },
    { name: 'duplicate supplier settings', invalid: [groups[0], groups[0]] },
    { name: 'unrelated supplier settings', invalid: [groups[0], { ...groups[1], supplierId: 'sup-02' }] },
    { name: 'invalid date', invalid: [{ ...groups[0], expectedDeliveryDate: '2026-02-30' }, groups[1]] },
    { name: 'past date', invalid: [{ ...groups[0], expectedDeliveryDate: '2026-10-09' }, groups[1]] },
    { name: 'blank payment terms', invalid: [{ ...groups[0], paymentTerms: ' ' }, groups[1]] },
  ])('rejects $name before any write', ({ invalid }) => {
    const write = vi.spyOn(Storage.prototype, 'setItem');
    expect(() => purchaseOrderStore.createFromReplenishment(requestId, lines, invalid)).toThrow();
    expect(write).not.toHaveBeenCalled();
  });

  it.each([
    { approvedQty: 0 },
    { approvedQty: 1.5 },
    { approvedQty: NaN },
    { sqmPerBox: 0 },
    { productId: 'missing' },
  ])('rejects invalid approved-line data %j before any write', (patch) => {
    const requests = ownerStore.getReplenishments();
    Object.assign(requests[0].items[0], patch);
    ownerStore.saveReplenishments(requests);
    const write = vi.spyOn(Storage.prototype, 'setItem');
    expect(() => purchaseOrderStore.createFromReplenishment(requestId, lines, groups)).toThrow();
    expect(write).not.toHaveBeenCalled();
  });

  it('propagates storage failure without persisting POs or consuming source lines', () => {
    const before = localStorage.getItem('tile_erp_owner_replenishments');
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage full');
    });
    expect(() => purchaseOrderStore.createFromReplenishment(requestId, lines, groups)).toThrow('Storage full');
    expect(write).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('tile_erp_owner_replenishments')).toBe(before);
    expect(ownerStore.getReplenishmentById(requestId)?.status).toBe('approved');
    expect(ownerStore.getReplenishmentById(requestId)?.items.every((item) => !item.purchaseOrderId)).toBe(true);
  });

  it('does not mutate shared sample POs when callers modify their copy', () => {
    const orders = purchaseOrderStore.getOrders();
    orders[0].items[0].receivedBoxes = 999;
    expect(purchaseOrderStore.getOrders()[0].items[0].receivedBoxes).toBe(0);
  });
});


