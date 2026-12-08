export interface PurchaseOrderStatusMeta {
  label: string;
  color: string;
}

/** PO workflowStatus labels (PLAN_chuan_hoa_trang_thai_2026-12-08.md S2: COMPLETED and CLOSED both read "Hoàn thành"). */
export const PURCHASE_ORDER_STATUS: Record<string, PurchaseOrderStatusMeta> = {
  DRAFT: { label: 'Bản nháp', color: 'orange' },
  OPEN: { label: 'Chờ nhận', color: 'blue' },
  PARTIAL: { label: 'Nhận một phần', color: 'cyan' },
  COMPLETED: { label: 'Hoàn thành', color: 'green' },
  CLOSED: { label: 'Hoàn thành', color: 'green' },
  CANCELLED: { label: 'Đã hủy', color: 'red' },
};

export const purchaseOrderStatus = (status?: string | null): PurchaseOrderStatusMeta =>
  (status && PURCHASE_ORDER_STATUS[status]) || { label: status || '—', color: 'default' };
