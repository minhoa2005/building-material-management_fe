import { describe, it, expect, beforeEach } from 'vitest';
import { ownerStore } from './ownerStore';

describe('ownerStore', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('calculates metrics and pending approvals for Store Owner dashboard (M-O01)', () => {
    const metrics = ownerStore.getDashboardMetrics();
    expect(metrics.pendingApprovals.replenishments).toBeGreaterThanOrEqual(1);
    expect(metrics.pendingApprovals.transfers).toBeGreaterThanOrEqual(1);
    expect(metrics.pendingApprovals.adjustments).toBeGreaterThanOrEqual(1);
    expect(metrics.pendingApprovals.returns).toBeGreaterThanOrEqual(1);
    expect(metrics.monthly12Balance.length).toBe(12);
  });

  it('approves a replenishment with adjusted quantities (UC-26)', () => {
    const replenishments = ownerStore.getReplenishments();
    const pendingItem = replenishments.find((r) => r.status === 'pending');
    expect(pendingItem).toBeDefined();

    if (pendingItem) {
      ownerStore.approveReplenishment(pendingItem.id, 'Chủ CH duyệt giảm 20%', {
        [pendingItem.items[0].id]: 100,
      });

      const updated = ownerStore.getReplenishmentById(pendingItem.id);
      expect(updated?.status).toBe('approved');
      expect(updated?.items[0].approvedQty).toBe(100);
    }
  });

  it('toggles product business status (UC-12)', () => {
    const products = ownerStore.getProducts();
    const first = products[0];
    const initialStatus = first.status;

    const toggled = ownerStore.toggleProductStatus(first.id);
    expect(toggled?.status).not.toBe(initialStatus);

    const reverted = ownerStore.toggleProductStatus(first.id);
    expect(reverted?.status).toBe(initialStatus);
  });
});
