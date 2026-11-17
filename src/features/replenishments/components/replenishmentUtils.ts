import type { ReplenishmentItem, ReplenishmentOrder } from '@features/replenishments/types';
import type {
  ReplenishmentWorkflowStatus,
  ReplenishmentApprovalDecision,
  ReplenishmentTriggerType,
  ReplenishmentOptionUnit,
} from '@features/replenishments/replenishmentTypes';

export const replenishmentStatusLabels: Record<string, string> = {
  draft: 'Bản nháp',
  pending: 'Chờ duyệt',
  approved: 'Đã duyệt',
  rejected: 'Từ chối',
  po_created: 'Đã tạo đơn mua',
  DRAFT: 'Bản nháp',
  SUBMITTED: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
  REVISION_REQUIRED: 'Yêu cầu sửa',
  CANCELLED: 'Đã hủy',
};

export const workflowStatusMeta: Record<
  ReplenishmentWorkflowStatus,
  { label: string; color: string; bgClass: string; textClass: string; borderClass: string }
> = {
  CANCELLED: { label: 'Đã hủy', color: 'default', bgClass: 'bg-bg-neutral', textClass: 'text-text-secondary', borderClass: 'border-border-divider' },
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
  SALES_SHORTAGE: { label: 'Thiếu hàng đơn bán', tagColor: 'cyan' },
  STOCK_THRESHOLD: { label: 'Bổ sung theo ngưỡng tồn', tagColor: 'default' },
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


export function replenishmentDateInput(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const instant = new Date(value);
  return Number.isNaN(instant.getTime()) ? '' : new Date(instant.getTime() + 7 * 3600000).toISOString().slice(0, 10);
}

export interface QuantityConversionPreview {
  text: string;
  enteredQtyFormatted: string;
  enteredUnitLabel: string;
  baseUnitLabel: string;
  factorFormatted: string;
  rawBaseFormatted: string;
  roundedBaseFormatted: string;
  actualEnteredFormatted: string | null;
  roundedUp: boolean;
}

export interface LineConversionRounding {
  rawBase: number;
  roundedBase: number;
  rawBaseFormatted: string;
  roundedBaseFormatted: string;
  roundedUp: boolean;
}

/**
 * Structured preview of an entered quantity in every other unit of the product,
 * including whether area-to-piece rounding up occurred.
 */
export function quantityConversionPreview(
  enteredQty: string | undefined,
  enteredUnit: string | undefined,
  units: ReplenishmentOptionUnit[] = [],
  lot?: { piecesPerCarton?: number | null },
  wholeBaseUnits = true,
): QuantityConversionPreview | null {
  const qty = Number(enteredQty);
  const factor = (u: ReplenishmentOptionUnit) =>
    u.isCarton && lot ? Number(lot.piecesPerCarton) : Number(u.basePerUnit);
  const entered = units.find((u) => u.code === enteredUnit);
  if (!entered || !(qty > 0)) return null;
  const enteredFactor = factor(entered);
  if (!(enteredFactor > 0) || !Number.isFinite(qty * enteredFactor)) return null;

  const rawBase = qty * enteredFactor;
  const rawRounded6 = Number(rawBase.toFixed(6));
  const shouldRoundUp = entered.areaMm2 != null && wholeBaseUnits;
  // Area units round up to whole pieces, as the BE does (toBaseQuantity).
  const base = shouldRoundUp ? Math.ceil(rawRounded6) : rawBase;
  if (!(base > 0) || !Number.isFinite(base)) return null;

  const parts = units
    .filter((u) => u.code !== enteredUnit && factor(u) > 0)
    .map((u) => `${(base / factor(u)).toLocaleString('vi-VN', { maximumFractionDigits: 3 })} ${u.name || u.code}`);
  if (!parts.length) return null;

  const roundedUp = shouldRoundUp && base > rawRounded6;
  const baseUnit = units.find((u) => Number(u.basePerUnit) === 1 && !u.isCarton);

  return {
    text: parts.join(' · '),
    enteredQtyFormatted: qty.toLocaleString('vi-VN', { maximumFractionDigits: 6 }),
    enteredUnitLabel: entered.name || entered.code,
    baseUnitLabel: baseUnit?.name || baseUnit?.code || 'đơn vị cơ bản',
    factorFormatted: enteredFactor.toLocaleString('vi-VN', { maximumFractionDigits: 6 }),
    rawBaseFormatted: rawRounded6.toLocaleString('vi-VN', { maximumFractionDigits: 3 }),
    roundedBaseFormatted: base.toLocaleString('vi-VN', { maximumFractionDigits: 3 }),
    actualEnteredFormatted: roundedUp
      ? (base / enteredFactor).toLocaleString('vi-VN', { maximumFractionDigits: 2 })
      : null,
    roundedUp,
  };
}

/**
 * "28 Viên · 2,5 Thùng": the entered quantity expressed in every other unit of the product.
 * `lot` is the chosen lot: it fixes the carton size, as on the BE (resolveConversion).
 * A carton unit is skipped when a lot is chosen but its pieces per carton are unknown.
 */
export function quantityConversions(
  enteredQty: string | undefined,
  enteredUnit: string | undefined,
  units: ReplenishmentOptionUnit[] = [],
  lot?: { piecesPerCarton?: number | null },
  wholeBaseUnits = true,
): string | null {
  return quantityConversionPreview(enteredQty, enteredUnit, units, lot, wholeBaseUnits)?.text ?? null;
}

/** Computes raw vs rounded-up base quantity for a document line with a fixed conversion snapshot. */
export function lineConversionRounding(
  enteredQty: string | number | undefined | null,
  conversionSnapshot: string | number | undefined | null,
  roundUpToWhole: boolean,
): LineConversionRounding | null {
  const qty = Number(enteredQty);
  const conv = Number(conversionSnapshot ?? 1);
  if (!(qty > 0) || !(conv > 0) || !Number.isFinite(qty * conv)) return null;

  const rawBase = qty * conv;
  const rawRounded6 = Number(rawBase.toFixed(6));
  const roundedBase = roundUpToWhole ? Math.ceil(rawRounded6) : rawBase;
  const roundedUp = roundUpToWhole && roundedBase > rawRounded6;

  return {
    rawBase: rawRounded6,
    roundedBase,
    rawBaseFormatted: rawRounded6.toLocaleString('vi-VN', { maximumFractionDigits: 3 }),
    roundedBaseFormatted: roundedBase.toLocaleString('vi-VN', { maximumFractionDigits: 3 }),
    roundedUp,
  };
}

/** Area unit on a whole-piece product: the BE rounds the base quantity up to whole pieces. */
export function roundsUpToWhole(line: { enteredUom?: { areaMm2?: string | null } | null; product: { wholeBaseUnits?: boolean } }): boolean {
  return line.enteredUom?.areaMm2 != null && line.product.wholeBaseUnits !== false;
}

/** `roundUpToWhole`: area unit on a whole-piece product — round to 6 places, then up to whole pieces (BE toBaseQuantity). */
export function approvedBaseQuantity(quantity: string, factor: string, roundUpToWhole = false): string {
  const parse = (value: string) => {
    if (!/^\d+(?:\.\d+)?$/.test(value)) throw new Error('Lượng duyệt không hợp lệ.');
    const [whole, fraction = ''] = value.split('.');
    return { units: BigInt(whole + fraction), scale: fraction.length };
  };
  const left = parse(quantity), right = parse(factor);
  let units = left.units * right.units, scale = left.scale + right.scale;
  if (roundUpToWhole) {
    if (scale > 6) { const drop = 10n ** BigInt(scale - 6); units = (units + drop / 2n) / drop; scale = 6; }
    if (scale > 0) { const unit = 10n ** BigInt(scale); units = (units + unit - 1n) / unit; scale = 0; }
  }
  while (scale > 0 && units % 10n === 0n) { units /= 10n; scale--; }
  if (scale > 6) throw new Error('Lượng duyệt theo đơn vị cơ bản vượt 6 số lẻ; hãy điều chỉnh lượng nhập.');
  const digits = units.toString().padStart(scale + 1, '0');
  return scale ? digits.slice(0, -scale) + '.' + digits.slice(-scale) : digits;
}

