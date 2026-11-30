import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mockStore as ownerStore } from '@shared/lib/mockStore';

describe('ownerStore', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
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
      expect(updated?.accountingPOCode).toBeUndefined();
      expect(updated?.approvedBy).toBe('Store Owner');
      expect(updated?.approvedAt).toBeTruthy();
    }
  });

  it('preserves a saved replenishment dataset regardless of its size or first priority', () => {
    const draft = ownerStore.getReplenishments().find((request) => request.status === 'draft')!;
    delete draft.priority;
    ownerStore.saveReplenishments([draft]);
    expect(ownerStore.getReplenishments()).toEqual([draft]);
    ownerStore.saveReplenishments([]);
    expect(ownerStore.getReplenishments()).toEqual([]);
  });

  it('keeps seed replenishments unchanged when a read result is edited', () => {
    const first = ownerStore.getReplenishments()[0];
    const originalQty = first.items[0].requestedQty;
    first.items[0].requestedQty = 999;
    first.status = 'rejected';
    const again = ownerStore.getReplenishments()[0];
    expect(again.status).toBe('pending');
    expect(again.items[0].requestedQty).toBe(originalQty);
  });

  it.each(['null', '{}', 'invalid JSON'])('reads fresh fixture data for unusable replenishment storage %s without writing', (raw) => {
    localStorage.setItem('tile_erp_owner_replenishments', raw);
    const write = vi.spyOn(Storage.prototype, 'setItem');
    expect(ownerStore.getReplenishments().length).toBeGreaterThan(0);
    expect(write).not.toHaveBeenCalled();
  });

  it('saves and submits an accountant draft while preserving its fields', () => {
    const draft = ownerStore.getReplenishments().find((request) => request.status === 'draft')!;
    draft.notes = 'Bổ sung gạch cho công trình mới';
    draft.items[0].requestedQty = 75;
    ownerStore.saveReplenishmentDraft(draft);
    const submitted = ownerStore.submitReplenishment(draft.id);
    expect(submitted.status).toBe('pending');
    expect(submitted.notes).toBe(draft.notes);
    expect(submitted.items[0].requestedQty).toBe(75);
    expect(ownerStore.getReplenishmentById(draft.id)).toEqual(submitted);
    expect(() => ownerStore.saveReplenishmentDraft(draft)).toThrow(/Nháp/);
    expect(() => ownerStore.submitReplenishment(draft.id)).toThrow(/Nháp/);
  });

  it.each(['empty reason', 'zero quantity', 'fractional quantity', 'duplicate product'])('blocks sending a draft with %s without writing', (invalid) => {
    const draft = ownerStore.getReplenishments().find((request) => request.status === 'draft')!;
    if (invalid === 'empty reason') draft.notes = ' ';
    if (invalid === 'zero quantity') draft.items[0].requestedQty = 0;
    if (invalid === 'fractional quantity') draft.items[0].requestedQty = 1.5;
    if (invalid === 'duplicate product') draft.items[1].productId = draft.items[0].productId;
    ownerStore.saveReplenishmentDraft(draft);
    const write = vi.spyOn(Storage.prototype, 'setItem');
    expect(() => ownerStore.submitReplenishment(draft.id)).toThrow();
    expect(write).not.toHaveBeenCalled();
    expect(ownerStore.getReplenishmentById(draft.id)?.status).toBe('draft');
  });

  it('reports draft storage failure without changing the saved request', () => {
    const draft = ownerStore.getReplenishments().find((request) => request.status === 'draft')!;
    ownerStore.saveReplenishmentDraft(draft);
    const before = localStorage.getItem('tile_erp_owner_replenishments');
    draft.notes = 'Changed';
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Storage full'); });
    expect(() => ownerStore.saveReplenishmentDraft(draft)).toThrow('Storage full');
    expect(() => ownerStore.submitReplenishment(draft.id)).toThrow('Storage full');
    expect(localStorage.getItem('tile_erp_owner_replenishments')).toBe(before);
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

  it('approves supplier return with 5% penalty when defect rate > 2% (UC-100)', () => {
    const returns = ownerStore.getSupplierReturns();
    const highDefectPending = returns.find((r) => r.status === 'pending' && r.supplierDefectRate90d > 2.0);
    expect(highDefectPending).toBeDefined();

    if (highDefectPending) {
      ownerStore.approveSupplierReturn(
        highDefectPending.id,
        'debt_deduction',
        'Store Owner duyệt cấn trừ công nợ kèm phạt 5%',
        true,
      );

      const updated = ownerStore.getSupplierReturnById(highDefectPending.id);
      expect(updated?.status).toBe('approved');
      expect(updated?.compensationType).toBe('debt_deduction');
      expect(updated?.penaltyApplied).toBe(true);
      expect(updated?.penaltyAmount).toBe(Math.round(highDefectPending.returnTotalValue * 0.05));
    }
  });

  it('batch approves multiple pending supplier returns', () => {
    const returns = ownerStore.getSupplierReturns();
    const pendingIds = returns.filter((r) => r.status === 'pending').map((r) => r.id);
    expect(pendingIds.length).toBeGreaterThanOrEqual(2);

    ownerStore.batchApproveSupplierReturns(pendingIds, 'debt_deduction', 'Duyệt hàng loạt');

    const updatedReturns = ownerStore.getSupplierReturns();
    pendingIds.forEach((id) => {
      const item = updatedReturns.find((r) => r.id === id);
      expect(item?.status).toBe('approved');
      expect(item?.compensationType).toBe('debt_deduction');
    });
  });

  it('approves transfer discrepancy and auto-generates adjustment code (UC-69)', () => {
    const transfers = ownerStore.getTransfers();
    const pendingTransfer = transfers.find((t) => t.status === 'discrepancy_pending');
    expect(pendingTransfer).toBeDefined();

    if (pendingTransfer) {
      ownerStore.approveTransferDiscrepancy(
        pendingTransfer.id,
        'transit_damage',
        'Duyệt vỡ do vận chuyển',
      );

      const updated = ownerStore.getTransferById(pendingTransfer.id);
      expect(updated?.status).toBe('completed');
      expect(updated?.discrepancy?.resolvedType).toBe('transit_damage');
      expect(updated?.createdAdjustmentCode).toMatch(/^ĐCK-2026-/);
    }
  });

  it('batch approves multiple pending transfer discrepancies', () => {
    const transfers = ownerStore.getTransfers();
    const pendingIds = transfers.filter((t) => t.status === 'discrepancy_pending').map((t) => t.id);
    expect(pendingIds.length).toBeGreaterThanOrEqual(2);

    ownerStore.batchApproveTransferDiscrepancies(pendingIds, 'transit_damage', 'Duyệt đồng loạt');

    const updatedTransfers = ownerStore.getTransfers();
    pendingIds.forEach((id) => {
      const item = updatedTransfers.find((t) => t.id === id);
      expect(item?.status).toBe('completed');
      expect(item?.createdAdjustmentCode).toMatch(/^ĐCK-2026-/);
    });
  });

  it('approves a stock adjustment with accounting account and updates status (UC-101)', () => {
    const adjustments = ownerStore.getAdjustments();
    const pendingItem = adjustments.find((a) => a.status === 'pending');
    expect(pendingItem).toBeDefined();

    if (pendingItem) {
      ownerStore.approveAdjustment(
        pendingItem.id,
        'Hao hụt định mức',
        'Store Owner duyệt định mức hao hụt quý',
      );

      const updated = ownerStore.getAdjustmentById(pendingItem.id);
      expect(updated?.status).toBe('applied');
      expect(updated?.accountingAccount).toBe('Hao hụt định mức');
      expect(updated?.approvedBy).toBe('Store Owner');
    }
  });

  it('batch approves multiple pending stock adjustments', () => {
    const adjustments = ownerStore.getAdjustments();
    const pendingIds = adjustments.filter((a) => a.status === 'pending').map((a) => a.id);
    expect(pendingIds.length).toBeGreaterThanOrEqual(2);

    ownerStore.batchApproveAdjustments(
      pendingIds,
      'Hư hỏng',
      'Duyệt hàng loạt hư hỏng bảo quản',
    );

    const updatedList = ownerStore.getAdjustments();
    pendingIds.forEach((id) => {
      const item = updatedList.find((a) => a.id === id);
      expect(item?.status).toBe('applied');
      expect(item?.accountingAccount).toBe('Hư hỏng');
    });
  });

  it('rejects a stock adjustment with clear audit reason', () => {
    const adjustments = ownerStore.getAdjustments();
    const pendingItem = adjustments.find((a) => a.status === 'pending');
    expect(pendingItem).toBeDefined();

    if (pendingItem) {
      ownerStore.rejectAdjustment(
        pendingItem.id,
        'Chênh lệch quá lớn cần kiểm đếm lại pallet tầng 3',
      );

      const updated = ownerStore.getAdjustmentById(pendingItem.id);
      expect(updated?.status).toBe('rejected');
      expect(updated?.rejectionReason).toBe('Chênh lệch quá lớn cần kiểm đếm lại pallet tầng 3');
    }
  });

  it('resets stock adjustments, stocktakes, warehouses, and locations to default mock datasets', () => {
    const resetAdj = ownerStore.resetAdjustments();
    expect(resetAdj.length).toBeGreaterThanOrEqual(6);

    const resetSt = ownerStore.resetStocktakes();
    expect(resetSt.length).toBeGreaterThanOrEqual(7);

    const resetWh = ownerStore.resetWarehouses();
    expect(resetWh.length).toBeGreaterThanOrEqual(4);

    const resetLoc = ownerStore.resetLocations();
    expect(resetLoc.length).toBeGreaterThanOrEqual(12);
  });
});


