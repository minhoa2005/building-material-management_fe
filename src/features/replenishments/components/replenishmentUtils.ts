import { formatViQty, isSavedCarton } from '@shared/lib/unitQuantity';
import type { UnitName } from '@shared/lib/useUnitName';
import { exactOrZero } from '@shared/lib/exactDecimal';
import {
  baseToUnitQty,
  isWholeUnit,
  normalizeQuantity,
  quantityBreakdown,
  roundsAreaUnit,
} from '@shared/lib';
import type { ReplenishmentItem, ReplenishmentOrder } from '@shared/types/replenishments/replenishment-legacy.types';
import type {
  ReplenishmentWorkflowStatus,
  ReplenishmentApprovalDecision,
  ReplenishmentTriggerType,
  ReplenishmentOptionUnit,
  ReplenishmentOptionProduct,
  DraftLine,
  SavedLineConversion,
} from '@shared/types/replenishments/replenishment.types';

export {
  baseToUnitQty,
  isWholeUnit,
  normalizeQuantity,
  quantityBreakdown,
  roundsAreaUnit,
};

export const replenishmentStatusLabels: Record<string, string> = {
  draft: 'Bản nháp',
  pending: 'Chờ duyệt',
  approved: 'Đã duyệt',
  rejected: 'Từ chối',
  po_created: 'Đã tạo đơn mua',
  DRAFT: 'Bản nháp',
  SUBMITTED: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  CLOSED: 'Đã đóng',
  REJECTED: 'Từ chối',
  CANCELLED: 'Đã hủy',
};

export const workflowStatusMeta: Record<
  ReplenishmentWorkflowStatus,
  { label: string; color: string; bgClass: string; textClass: string; borderClass: string }
> = {
  CANCELLED: { label: 'Đã hủy', color: 'default', bgClass: 'bg-bg-neutral', textClass: 'text-text-secondary', borderClass: 'border-border-divider' },
  CLOSED: { label: 'Đã đóng', color: 'default', bgClass: 'bg-bg-neutral', textClass: 'text-text-secondary', borderClass: 'border-border-divider' },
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
  SALES_SHORTAGE: { label: 'Thiếu hàng theo yêu cầu của khách', tagColor: 'cyan' },
  STOCK_THRESHOLD: { label: 'Bổ sung theo ngưỡng tồn', tagColor: 'default' },
  STOCKTAKE_LOW_STOCK: { label: 'Dưới định mức kiểm kê', tagColor: 'purple' },
  MANUAL_OTHER: { label: 'Nhu cầu phát sinh khác', tagColor: 'geekblue' },
};

export function eligiblePurchaseLines(order: ReplenishmentOrder): ReplenishmentItem[] {
  if (order.status !== 'approved' && order.status !== 'po_created') return [];
  return order.items.filter((item) => !item.purchaseOrderId && (item.approvedQty || 0) > 0);
}

export function formatQuantity(item: ReplenishmentItem, quantity: number): string {
  return `${quantity.toLocaleString('vi-VN')} ${item.unit}, ${(quantity * (item.sqmPerBox || 1)).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} m²`;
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
  return formatViQty(value);
}


export function replenishmentDateInput(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const instant = new Date(value);
  return Number.isNaN(instant.getTime()) ? '' : new Date(instant.getTime() + 7 * 3600000).toISOString().slice(0, 10);
}

/**
 * A saved line keeps its stored factor until product, lot or unit changes (same rule as the BE),
 * so the form must not recompute it from the current catalogue.
 */
function savedDraftConversion(line?: {
  productId?: string;
  enteredUnit?: string;
  lotId?: string;
  savedConversion?: SavedLineConversion;
}): SavedLineConversion | undefined {
  const saved = line?.savedConversion;
  return saved &&
    saved.productId === line.productId &&
    saved.enteredUnit === line.enteredUnit &&
    (saved.lotId || '') === (line.lotId || '')
    ? saved
    : undefined;
}

/**
 * Breakdown of a quantity in base pieces, whole cartons + loose pieces, and other product units.
 * `lot` fixes the carton size; an empty lot object skips carton units rather than guessing.
 */
export function quantityConversions(
  enteredQty: string | undefined,
  enteredUnit: string | undefined,
  units: ReplenishmentOptionUnit[] = [],
  lot?: { piecesPerCarton?: number | null },
  wholeBaseUnits = true,
): string | null {
  const unit = units.find((u) => u.code === enteredUnit);
  if (!unit || !enteredQty?.trim()) return null;
  const effectiveFactor =
    unit.isCarton && lot
      ? lot.piecesPerCarton
        ? String(lot.piecesPerCarton)
        : ''
      : unit.basePerUnit;
  if (!effectiveFactor) return null;
  const isBase = !unit.isCarton && unit.areaMm2 == null && exactOrZero(unit.basePerUnit).eq(1);
  const norm = normalizeQuantity(
    enteredQty,
    { ...unit, basePerUnit: effectiveFactor, isBase },
    wholeBaseUnits,
  );
  if (norm.error || !(exactOrZero(norm.qtyBase).gt(0))) return null;
  const perCarton = lot ? (lot.piecesPerCarton ?? null) : undefined;
  return quantityBreakdown(norm.qtyBase, units, perCarton);
}

/** Area unit on a whole-piece product: the BE rounds the base quantity up to whole pieces. */
export function roundsUpToWhole(line: { enteredUom?: { areaMm2?: string | null; code?: string | null; basePerUnit?: string | number | null } | null; baseUom?: { code?: string | null } | null; product: { wholeBaseUnits?: boolean } }): boolean {
  const isBase = Boolean(line.enteredUom?.code && line.baseUom?.code && line.enteredUom.code === line.baseUom.code);
  return roundsAreaUnit(
    line.enteredUom ? { ...line.enteredUom, isBase } : null,
    line.product.wholeBaseUnits,
  );
}


export const savedFactor = (line?: Parameters<typeof savedDraftConversion>[0]) =>
  savedDraftConversion(line)?.factor;

type DraftQuantityProduct = Partial<Pick<ReplenishmentOptionProduct, 'units' | 'baseUnit' | 'wholeBaseUnits'>>;

function draftQuantityUnit(
  line: DraftLine,
  product?: DraftQuantityProduct,
) {
  const unit = product?.units?.find((item) => item.code === line.enteredUnit);
  const saved = savedDraftConversion(line);
  const baseUnit = saved?.baseUnit ?? product?.baseUnit;
  const isCarton = saved
    ? saved.isCarton ?? isSavedCarton(line.enteredUnit, baseUnit, saved.factor, saved.packagingSnapshot, unit?.isCarton)
    : Boolean(unit?.isCarton);
  const isBase = baseUnit ? line.enteredUnit === baseUnit : !unit && !isCarton;
  const basePerUnit = saved?.factor ?? (isCarton ? line.selectedLotPiecesPerCarton : undefined) ?? unit?.basePerUnit;
  return { ...unit, code: line.enteredUnit, baseUnit, basePerUnit, isBase, isCarton,
    areaMm2: saved?.areaMm2 ?? unit?.areaMm2 };
}

export function normalizedDraftQuantity(
  line: DraftLine,
  product?: DraftQuantityProduct,
) {
  const unit = draftQuantityUnit(line, product);
  const { isBase, basePerUnit } = unit;
  if (product && line.enteredUnit && !isBase && basePerUnit == null) {
    return { enteredQty: line.enteredQty, qtyBase: '0', error: 'Thiếu hệ số quy đổi.' };
  }
  return normalizeQuantity(
    line.enteredQty,
    { ...unit, basePerUnit: basePerUnit ?? '1' },
    product?.wholeBaseUnits,
  );
}

export function draftQuantityBreakdown(
  line: DraftLine,
  qtyBase: string,
  product: DraftQuantityProduct | undefined,
  unitName: UnitName,
) {
  const saved = savedDraftConversion(line);
  const unit = draftQuantityUnit(line, product);
  if (!saved) return quantityBreakdown(qtyBase, product?.units, line.lotId ? line.selectedLotPiecesPerCarton ?? null : undefined);
  const cartonCode = unit.isCarton ? unit.code : saved.packagingSnapshot?.packageUnit;
  const cartonSize = unit.isCarton ? saved.factor : saved.packagingSnapshot?.baseUnitsPerPackage;
  const units = [
    { code: unit.baseUnit, name: unitName(unit.baseUnit), isBase: true },
    ...(cartonCode ? [{ code: cartonCode, name: unitName(cartonCode), isCarton: true }] : []),
  ];
  return quantityBreakdown(qtyBase, units, cartonCode ? cartonSize ?? null : null);
}
