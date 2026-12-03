import type { PurchaseOrder } from '@shared/types/purchase-orders/purchase-order-legacy.types';

export const PURCHASE_ORDER_STATUS_LABELS: Record<PurchaseOrder['status'], string> = {
  draft: 'Nháp',
  sent: 'Đã gửi NCC',
  confirmed: 'NCC đã xác nhận',
  partially_received: 'Nhận một phần',
  completed: 'Hoàn tất',
  cancelled: 'Đã huỷ',
};
