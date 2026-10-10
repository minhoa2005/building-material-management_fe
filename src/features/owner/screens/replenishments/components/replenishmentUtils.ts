import type { ReplenishmentItem, ReplenishmentOrder } from '../../../ownerTypes';

export const replenishmentStatusLabels: Record<ReplenishmentOrder['status'], string> = {
  draft: 'Nháp',
  pending: 'Chờ duyệt',
  approved: 'Đã duyệt',
  rejected: 'Từ chối',
  po_created: 'Đã tạo PO',
};

export function eligiblePurchaseLines(order: ReplenishmentOrder): ReplenishmentItem[] {
  if (order.status !== 'approved' && order.status !== 'po_created') return [];
  return order.items.filter((item) => !item.purchaseOrderId && (item.approvedQty || 0) > 0);
}

export function formatQuantity(item: ReplenishmentItem, quantity: number): string {
  return `${quantity.toLocaleString('vi-VN')} ${item.unit} · ${(quantity * (item.sqmPerBox || 1)).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} m²`;
}
