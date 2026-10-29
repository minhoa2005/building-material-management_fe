import type { ReplenishmentItem, ReplenishmentOrder } from '@features/replenishments/types';
import type {
  ReplenishmentWorkflowStatus,
  ReplenishmentApprovalDecision,
  ReplenishmentTriggerType,
} from '@features/replenishments/replenishmentTypes';

export const replenishmentStatusLabels: Record<string, string> = {
  draft: 'Bản nháp',
  pending: 'Chờ duyệt',
  approved: 'Đã duyệt',
  rejected: 'Từ chối',
  po_created: 'Đã tạo PO',
  DRAFT: 'Bản nháp',
  SUBMITTED: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
  REVISION_REQUIRED: 'Yêu cầu sửa',
};

export const workflowStatusMeta: Record<
  ReplenishmentWorkflowStatus,
  { label: string; color: string; bgClass: string; textClass: string; borderClass: string }
> = {
  DRAFT: {
    label: 'Bản nháp',
    color: 'default',
    bgClass: 'bg-gray-100',
    textClass: 'text-gray-700',
    borderClass: 'border-gray-300',
  },
  SUBMITTED: {
    label: 'Chờ duyệt',
    color: 'processing',
    bgClass: 'bg-blue-50',
    textClass: 'text-blue-700',
    borderClass: 'border-blue-200',
  },
  APPROVED: {
    label: 'Đã duyệt',
    color: 'success',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-700',
    borderClass: 'border-emerald-200',
  },
  REJECTED: {
    label: 'Từ chối',
    color: 'error',
    bgClass: 'bg-rose-50',
    textClass: 'text-rose-700',
    borderClass: 'border-rose-200',
  },
  REVISION_REQUIRED: {
    label: 'Yêu cầu sửa',
    color: 'warning',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-700',
    borderClass: 'border-amber-200',
  },
};

export const decisionMeta: Record<
  ReplenishmentApprovalDecision,
  { label: string; color: string }
> = {
  APPROVE: { label: 'Đã duyệt', color: 'green' },
  REJECT: { label: 'Từ chối', color: 'red' },
  REVISE: { label: 'Yêu cầu sửa', color: 'orange' },
  NONE: { label: 'Chưa có quyết định', color: 'default' },
};

export const triggerTypeMeta: Record<
  ReplenishmentTriggerType,
  { label: string; tagColor: string }
> = {
  SALES_SHORTAGE: { label: 'Thiếu hàng đơn bán (SO)', tagColor: 'cyan' },
  STOCKTAKE_LOW_STOCK: { label: 'Dưới định mức kiểm kê', tagColor: 'purple' },
  MANUAL_OTHER: { label: 'Nhu cầu phát sinh khác', tagColor: 'geekblue' },
};

export function eligiblePurchaseLines(order: ReplenishmentOrder): ReplenishmentItem[] {
  if (order.status !== 'approved' && order.status !== 'po_created') return [];
  return order.items.filter((item) => !item.purchaseOrderId && (item.approvedQty || 0) > 0);
}

export function formatQuantity(item: ReplenishmentItem, quantity: number): string {
  return `${quantity.toLocaleString('vi-VN')} ${item.unit} · ${(quantity * (item.sqmPerBox || 1)).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} m²`;
}

export function formatDateTime(dateStr?: string | null): string {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
}

export function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

export function formatDecimalNumber(value?: string | number | null): string {
  if (value == null || value === '') return '-';
  const num = Number(value);
  if (isNaN(num)) return String(value);
  return num.toLocaleString('vi-VN', { maximumFractionDigits: 3 });
}


