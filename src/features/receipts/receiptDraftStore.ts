import { getCurrentUser } from '@shared/hooks';
import { ownerStore } from '@shared/lib';
import { purchaseOrderStore } from '@features/purchase-orders/purchaseOrderStore';
import type { PurchaseOrder } from '@features/purchase-orders/purchaseOrderTypes';
import type { ReceiptDraft, ReceiptDraftInput, ReceiptDraftPreview } from './receiptDraftTypes';

const STORAGE_KEY = 'tile_erp_receipt_drafts';

function remainingItems(order: PurchaseOrder, drafts: ReceiptDraft[]) {
  return order.items.map((item) => ({
    ...item,
    remainingBoxes: Math.max(0, item.qtyBoxes - item.receivedBoxes - drafts
      .filter((draft) => draft.purchaseOrderId === order.id)
      .flatMap((draft) => draft.items)
      .filter((line) => line.purchaseOrderItemId === item.id)
      .reduce((sum, line) => sum + line.qtyBoxes, 0)),
  }));
}

export const receiptDraftStore = {
  getDrafts(): ReceiptDraft[] {
    const raw = localStorage.getItem(STORAGE_KEY);
    const drafts: ReceiptDraft[] = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(drafts) || drafts.some((draft) => !draft || draft.status !== 'draft'
      || typeof draft.id !== 'string' || typeof draft.code !== 'string'
      || typeof draft.purchaseOrderId !== 'string' || typeof draft.warehouseName !== 'string'
      || typeof draft.receivedAt !== 'string' || !Array.isArray(draft.items) || draft.items.length === 0
      || draft.items.some((item) => !item || typeof item.purchaseOrderItemId !== 'string'
        || !Number.isSafeInteger(item.qtyBoxes) || item.qtyBoxes <= 0
        || !Number.isFinite(item.sqmPerBox) || item.sqmPerBox <= 0))) {
      throw new Error('Dữ liệu phiếu nhập nháp không hợp lệ.');
    }
    return drafts;
  },

  getRemainingItems(order: PurchaseOrder) {
    // shortcut: draft quantities stay reserved until the receipt workflow implements completion/cancellation.
    return remainingItems(order, this.getDrafts());
  },

  previewDraft(input: ReceiptDraftInput): ReceiptDraftPreview {
    const user = getCurrentUser();
    if (user?.role !== 'warehouse') throw new Error('Chỉ nhân viên kho được tạo phiếu nhập.');
    const order = purchaseOrderStore.getOrders().find((entry) => entry.id === input.purchaseOrderId);
    if (!order || !['confirmed', 'partially_received'].includes(order.status)) {
      throw new Error('Chỉ tạo phiếu nhập từ đơn đã xác nhận hoặc đang nhận một phần.');
    }
    const warehouseName = ownerStore.getReplenishmentById(order.sourceRequestId)?.warehouseName;
    if (!warehouseName) throw new Error('Đơn mua hàng chưa có kho nhận từ yêu cầu bổ sung.');
    const assignedWarehouse = ownerStore.getWarehouses().find((warehouse) => warehouse.id === user.warehouseId);
    if (!assignedWarehouse || assignedWarehouse.name !== warehouseName) {
      throw new Error('Chỉ được lập phiếu nhập cho kho được phân công.');
    }
    const date = new Date(`${input.receivedAt}T00:00:00Z`);
    const today = new Date().toLocaleDateString('sv-SE');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.receivedAt) || !Number.isFinite(date.getTime())
      || date.toISOString().slice(0, 10) !== input.receivedAt || input.receivedAt > today) {
      throw new Error('Ngày nhận phải hợp lệ và không sau hôm nay.');
    }
    const availableItems = this.getRemainingItems(order);
    if (Object.entries(input.quantities).some(([id, qty]) => {
      const item = availableItems.find((line) => line.id === id);
      return !item || !Number.isSafeInteger(qty) || qty < 0 || qty > item.remainingBoxes;
    })) throw new Error('Số hộp phải là số nguyên, từ 0 đến số lượng chưa lập phiếu nhập.');
    const items = availableItems.filter((item) => (input.quantities[item.id] ?? 0) > 0).map((item) => ({
      purchaseOrderItemId: item.id,
      productId: item.productId,
      productSku: item.productSku,
      productName: item.productName,
      qtyBoxes: input.quantities[item.id],
      sqmPerBox: item.sqmPerBox,
      unitPrice: item.unitPrice,
      colorTone: item.colorTone,
    }));
    if (items.length === 0) throw new Error('Nhập số lượng lớn hơn 0 cho ít nhất một dòng hàng.');
    return {
      purchaseOrderId: order.id,
      purchaseOrderCode: order.code,
      supplierId: order.supplierId,
      supplierName: order.supplierName,
      warehouseName,
      receivedAt: input.receivedAt,
      supplierDocumentNumber: input.supplierDocumentNumber.trim(),
      deliveredBy: input.deliveredBy.trim(),
      createdBy: user.name || 'Nhân viên kho',
      items,
    };
  },

  createDraft(input: ReceiptDraftInput): ReceiptDraft {
    const preview = this.previewDraft(input);
    const drafts = this.getDrafts();
    const draft: ReceiptDraft = {
      ...preview,
      id: crypto.randomUUID(),
      code: `PN-${input.receivedAt.slice(0, 4)}-${String(drafts.length + 1).padStart(4, '0')}`,
      status: 'draft',
      createdAt: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...drafts, draft]));
    return draft;
  },
};


